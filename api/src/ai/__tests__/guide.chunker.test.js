const fs = require('fs');
const os = require('os');
const path = require('path');
const { chunkFile, loadGuide, slugify, KNOWLEDGE_DIR } = require('../guide/chunker');

const file = `---
title: Writing bullets
---

Intro text before any heading is ignored.

## Lead with an action

Start with a verb.

Then show the result.

## Use numbers only when true

Do not invent figures.
`;

describe('chunkFile', () => {
  it('makes one chunk per heading, with a stable id and a full title', () => {
    const chunks = chunkFile(file, 'bullets.md');

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({
      id: 'bullets#lead-with-an-action',
      source: 'bullets',
      order: 0,
      title: 'Writing bullets: Lead with an action',
      content: 'Start with a verb.\n\nThen show the result.',
    });
    expect(chunks[1].id).toBe('bullets#use-numbers-only-when-true');
    expect(chunks[1].order).toBe(1);
  });

  it('needs front matter with a title', () => {
    expect(() => chunkFile('## Heading\n\ntext', 'a.md')).toThrow(/front matter/);
    expect(() => chunkFile('---\nauthor: x\n---\n## H\n\ntext', 'a.md')).toThrow(/no title/);
  });

  it('copes with Windows line endings', () => {
    const chunks = chunkFile(file.replace(/\n/g, '\r\n'), 'bullets.md');
    expect(chunks).toHaveLength(2);
    expect(chunks[0].content).toBe('Start with a verb.\n\nThen show the result.');
  });
});

describe('slugify', () => {
  it('makes readable ids from headings', () => {
    expect(slugify("Mirror the job posting's wording, truthfully")).toBe(
      'mirror-the-job-posting-s-wording-truthfully',
    );
    expect(slugify('  --Hello,  World!--  ')).toBe('hello-world');
  });
});

describe('loadGuide', () => {
  it('rejects two chunks with the same id', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
    fs.writeFileSync(path.join(dir, 'a.md'), '---\ntitle: A\n---\n## Same\n\none\n\n## Same\n\ntwo\n');
    expect(() => loadGuide(dir)).toThrow(/Duplicate guide chunk id/);
  });

  it('ignores files that are not markdown', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
    fs.writeFileSync(path.join(dir, 'a.md'), '---\ntitle: A\n---\n## One\n\ntext\n');
    fs.writeFileSync(path.join(dir, 'notes.txt'), 'not part of the guide');
    expect(loadGuide(dir)).toHaveLength(1);
  });
});

// The guide itself is content that ships with the app, so check it like code.
describe('the shipped resume guide', () => {
  const chunks = loadGuide(KNOWLEDGE_DIR);

  it('has enough advice to be useful', () => {
    expect(chunks.length).toBeGreaterThanOrEqual(40);
    expect(new Set(chunks.map((c) => c.source)).size).toBeGreaterThanOrEqual(8);
  });

  it('keeps every chunk a self-contained tip of a sensible size', () => {
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeGreaterThanOrEqual(80);
      expect(chunk.content.length).toBeLessThanOrEqual(1500);
      expect(chunk.title).toMatch(/: \S/);
    }
  });

  it('has unique ids that are safe to put in a prompt and cite', () => {
    const ids = chunks.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9-]+#[a-z0-9-]+$/);
    }
  });

  it('has no unfinished placeholders or markup that could confuse the prompt', () => {
    for (const chunk of chunks) {
      expect(chunk.content).not.toMatch(/TODO|FIXME|lorem ipsum|XXX/i);
      expect(chunk.content).not.toMatch(/<\/?(resume|job|guidelines)/i);
    }
  });
});
