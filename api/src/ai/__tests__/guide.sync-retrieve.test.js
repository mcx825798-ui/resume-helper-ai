const mockEmbed = jest.fn();
jest.mock('../guide/embeddings', () => ({ embedTexts: (...a) => mockEmbed(...a) }));

const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../../utils/config');
const GuideChunk = require('../guide/guide.model');
const { syncGuide } = require('../guide/sync');
const {
  retrieveGuidelines,
  clearIndexCache,
  cosine,
  buildQuery,
  TOP_K,
} = require('../guide/retrieve');
const { fakeEmbed } = require('../../../tests/embed');

const writeGuide = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
  for (const [name, body] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), `---\ntitle: ${name}\n---\n\n${body}\n`);
  }
  return dir;
};

const FILES = {
  'bullets.md': '## Quantify results\n\nUse numbers that show results such as revenue growth and time saved.\n\n## Action verbs\n\nStart every bullet with a strong action verb.',
  'engineering.md': '## Name the stack\n\nList the programming languages, frameworks and cloud tools used in each software engineering role.',
};

beforeEach(() => {
  clearIndexCache();
  mockEmbed.mockReset().mockImplementation(async (texts) => texts.map(fakeEmbed));
});

describe('syncGuide', () => {
  it('embeds every chunk the first time', async () => {
    const summary = await syncGuide({ dir: writeGuide(FILES) });

    expect(summary).toEqual({ total: 3, embedded: 3, unchanged: 0, removed: 0 });
    expect(await GuideChunk.countDocuments()).toBe(3);
    const chunk = await GuideChunk.findOne({ chunkId: 'engineering#name-the-stack' });
    expect(chunk.embedding.length).toBeGreaterThan(0);
    expect(chunk.embeddingModel).toBe(config.OPENAI_EMBEDDING_MODEL);
  });

  it('does not embed again when nothing changed', async () => {
    const dir = writeGuide(FILES);
    await syncGuide({ dir });
    mockEmbed.mockClear();

    const summary = await syncGuide({ dir });
    expect(summary).toEqual({ total: 3, embedded: 0, unchanged: 3, removed: 0 });
    expect(mockEmbed).not.toHaveBeenCalled();
  });

  it('re-embeds only the chunk whose text changed', async () => {
    const dir = writeGuide(FILES);
    await syncGuide({ dir });
    mockEmbed.mockClear();

    fs.writeFileSync(
      path.join(dir, 'bullets.md'),
      '---\ntitle: bullets.md\n---\n\n## Quantify results\n\nA new wording about measurable results.\n\n## Action verbs\n\nStart every bullet with a strong action verb.\n',
    );
    const summary = await syncGuide({ dir });

    expect(summary).toMatchObject({ embedded: 1, unchanged: 2, removed: 0 });
    expect(mockEmbed.mock.calls[0][0]).toHaveLength(1);
    const chunk = await GuideChunk.findOne({ chunkId: 'bullets#quantify-results' });
    expect(chunk.content).toMatch(/new wording/);
  });

  it('removes chunks whose advice was deleted', async () => {
    const dir = writeGuide(FILES);
    await syncGuide({ dir });
    fs.unlinkSync(path.join(dir, 'engineering.md'));

    const summary = await syncGuide({ dir });
    expect(summary).toMatchObject({ total: 2, removed: 1 });
    expect(await GuideChunk.exists({ chunkId: 'engineering#name-the-stack' })).toBeNull();
  });

  it('re-embeds everything when the embedding model changes', async () => {
    const dir = writeGuide(FILES);
    await syncGuide({ dir });
    const original = config.OPENAI_EMBEDDING_MODEL;
    config.OPENAI_EMBEDDING_MODEL = 'another-model';
    try {
      const summary = await syncGuide({ dir });
      expect(summary.embedded).toBe(3);
    } finally {
      config.OPENAI_EMBEDDING_MODEL = original;
    }
  });
});

describe('retrieveGuidelines', () => {
  const job = {
    title: 'Software Engineer',
    company: 'Acme',
    description: 'Build cloud software using programming languages and frameworks.',
  };

  beforeEach(async () => {
    await syncGuide({ dir: writeGuide(FILES) });
    mockEmbed.mockClear();
  });

  it('puts the advice that fits the job first and returns its text', async () => {
    const result = await retrieveGuidelines({ job, resumeText: 'Software engineer, five years' });

    expect(result[0].id).toBe('engineering#name-the-stack');
    expect(result[0].content).toMatch(/programming languages/);
    expect(result[0].score).toBeGreaterThan(0);
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].score).toBeGreaterThanOrEqual(result[i].score);
    }
  });

  it('returns nothing when the query matches none of the advice', async () => {
    // A vector with no signal in common with any chunk scores zero everywhere.
    mockEmbed.mockResolvedValue([new Array(128).fill(0)]);

    expect(await retrieveGuidelines({ job, resumeText: 'x' })).toEqual([]);
  });

  it('never returns more than the limit', async () => {
    const many = {};
    for (let i = 0; i < 12; i++) {
      many[`f${i}.md`] = `## Tip ${i}\n\nSoftware engineering tip number ${i} about programming languages and frameworks.`;
    }
    await GuideChunk.deleteMany({});
    clearIndexCache();
    await syncGuide({ dir: writeGuide(many) });

    const result = await retrieveGuidelines({ job, resumeText: 'x' });
    expect(result.length).toBeLessThanOrEqual(TOP_K);
    expect(result.length).toBeGreaterThan(0);
  });

  it('embeds only the query and reads the guide from memory on later calls', async () => {
    const find = jest.spyOn(GuideChunk, 'find');
    await retrieveGuidelines({ job, resumeText: 'a' });
    await retrieveGuidelines({ job, resumeText: 'b' });

    expect(find).toHaveBeenCalledTimes(1);
    expect(mockEmbed).toHaveBeenCalledTimes(2);
    expect(mockEmbed.mock.calls[0][0]).toHaveLength(1);
    find.mockRestore();
  });

  it('returns nothing, without calling the model, when no guide has been synced', async () => {
    await GuideChunk.deleteMany({});
    clearIndexCache();
    mockEmbed.mockClear();

    expect(await retrieveGuidelines({ job, resumeText: 'x' })).toEqual([]);
    expect(mockEmbed).not.toHaveBeenCalled();
  });

  it('ignores chunks made with a different embedding model', async () => {
    const original = config.OPENAI_EMBEDDING_MODEL;
    config.OPENAI_EMBEDDING_MODEL = 'another-model';
    clearIndexCache();
    try {
      expect(await retrieveGuidelines({ job, resumeText: 'x' })).toEqual([]);
    } finally {
      config.OPENAI_EMBEDDING_MODEL = original;
    }
  });

  it('returns nothing instead of failing when the embedding call fails', async () => {
    mockEmbed.mockRejectedValue(new Error('network down'));
    await expect(retrieveGuidelines({ job, resumeText: 'x' })).resolves.toEqual([]);
  });
});

describe('cosine and buildQuery', () => {
  it('scores identical, unrelated and empty vectors', () => {
    expect(cosine([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosine([0, 0], [1, 1])).toBe(0);
  });

  it('builds a query from the job and the top of the resume, within a limit', () => {
    const query = buildQuery({
      job: { title: 'Dev', company: 'Acme', description: 'x'.repeat(5000) },
      resumeText: 'Candidate summary ' + 'y'.repeat(5000),
    });
    expect(query).toMatch(/^Job: Dev at Acme/);
    expect(query.length).toBeLessThanOrEqual(2500);

    const short = buildQuery({ job: { title: 'Dev', company: 'Acme' }, resumeText: 'Hello resume' });
    expect(short).toContain('Candidate: Hello resume');
  });
});
