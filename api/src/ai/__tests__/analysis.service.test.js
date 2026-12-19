const mockParse = jest.fn();
jest.mock('../client', () => ({
  getClient: () => ({
    responses: { parse: mockParse },
  }),
  isAiConfigured: () => true,
}));

const mockRetrieve = jest.fn();
jest.mock('../guide/retrieve', () => ({ retrieveGuidelines: (...a) => mockRetrieve(...a) }));

const config = require('../../utils/config');
const { analyzeResume } = require('../analysis.service');
const { SYSTEM_PROMPT } = require('../analysis.prompt');

const job = { title: 'Dev', company: 'Acme' };
const resumeText = 'Led a team of 5 engineers and cut latency by 40%';

const modelAnswer = {
  matchScore: 72,
  summary: 'Good fit',
  matchedKeywords: ['React'],
  missingKeywords: ['Kubernetes'],
  strengths: ['Leadership'],
  gaps: ['No cloud'],
  rewrites: [
    {
      section: 'Experience',
      original: 'Led a team of 5 engineers',
      rewritten: 'Led 5 engineers',
      reason: 'tighter',
      guidelineId: '',
    },
  ],
  suggestedAdditions: ['Have you used Kubernetes?'],
};

beforeEach(() => {
  mockParse.mockReset();
  mockRetrieve.mockReset().mockResolvedValue([]);
});

describe('analyzeResume', () => {
  it('asks the model with the safe settings and returns a verified result', async () => {
    mockParse.mockResolvedValue({
      output: [],
      output_parsed: modelAnswer,
      model: 'gpt-test-2026',
      usage: { input_tokens: 1200, output_tokens: 300 },
    });

    const out = await analyzeResume({ resumeText, job, userId: 'user-123' });

    const request = mockParse.mock.calls[0][0];
    expect(request.model).toBe(config.OPENAI_MODEL);
    expect(request.instructions).toBe(SYSTEM_PROMPT);
    expect(request.input).toContain('<resume>');
    expect(request.input).toContain(resumeText);
    expect(request.text.format.type).toBe('json_schema');
    expect(request.text.format.strict).toBe(true);
    // Resume text must not be stored by the provider.
    expect(request.store).toBe(false);
    // The raw user id is never sent, only a stable hash of it.
    expect(request.safety_identifier).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(request)).not.toContain('user-123');

    expect(out.result.matchScore).toBe(72);
    expect(out.result.rewrites[0].verified).toBe(true);
    expect(out.result.warnings).toEqual([]);
    expect(out.model).toBe('gpt-test-2026');
    expect(out.usage).toEqual({ inputTokens: 1200, outputTokens: 300 });
  });

  it('flags a rewrite that invents a quote', async () => {
    mockParse.mockResolvedValue({
      output: [],
      output_parsed: {
        ...modelAnswer,
        rewrites: [
          { ...modelAnswer.rewrites[0], original: 'Ran the whole company', rewritten: 'Ran the company' },
        ],
      },
    });

    const out = await analyzeResume({ resumeText, job, userId: 'u' });
    expect(out.result.rewrites[0].verified).toBe(false);
    expect(out.result.warnings).toEqual([
      '1 suggested rewrite quotes text we could not find in your resume.',
    ]);
  });

  it('turns a refusal into a 422', async () => {
    mockParse.mockResolvedValue({
      output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }],
      output_parsed: null,
    });

    await expect(analyzeResume({ resumeText, job, userId: 'u' })).rejects.toMatchObject({
      status: 422,
    });
  });

  it('turns an unparseable answer into a 502', async () => {
    mockParse.mockResolvedValue({ output: [], output_parsed: null });

    await expect(analyzeResume({ resumeText, job, userId: 'u' })).rejects.toMatchObject({
      status: 502,
    });
  });

  it('copes with a response that has no usage', async () => {
    mockParse.mockResolvedValue({ output: [], output_parsed: modelAnswer });
    const out = await analyzeResume({ resumeText, job, userId: 'u' });
    expect(out.usage).toEqual({ inputTokens: 0, outputTokens: 0 });
  });
});

describe('analyzeResume with the resume guide', () => {
  const guidelines = [
    { id: 'bullets#quantify', title: 'Bullets: Quantify', content: 'Use numbers that are true.', score: 0.6 },
    { id: 'ats#keywords', title: 'ATS: Keywords', content: 'Mirror the posting.', score: 0.4 },
  ];

  it('puts the retrieved advice in the prompt and says what it was based on', async () => {
    mockRetrieve.mockResolvedValue(guidelines);
    mockParse.mockResolvedValue({
      output: [],
      output_parsed: {
        ...modelAnswer,
        rewrites: [{ ...modelAnswer.rewrites[0], guidelineId: 'bullets#quantify' }],
      },
    });

    const out = await analyzeResume({ resumeText, job, userId: 'u' });

    expect(mockRetrieve).toHaveBeenCalledWith({ job, resumeText });
    const { input } = mockParse.mock.calls[0][0];
    expect(input).toContain('<guidelines>');
    expect(input).toContain('[bullets#quantify] Bullets: Quantify');
    expect(input).toContain('Mirror the posting.');
    expect(out.result.rewrites[0].guidelineId).toBe('bullets#quantify');
    expect(out.result.guidelines).toEqual([
      { id: 'bullets#quantify', title: 'Bullets: Quantify' },
      { id: 'ats#keywords', title: 'ATS: Keywords' },
    ]);
  });

  it('drops a citation of advice the model was never given', async () => {
    mockRetrieve.mockResolvedValue(guidelines);
    mockParse.mockResolvedValue({
      output: [],
      output_parsed: {
        ...modelAnswer,
        rewrites: [{ ...modelAnswer.rewrites[0], guidelineId: 'made-up#id' }],
      },
    });

    const out = await analyzeResume({ resumeText, job, userId: 'u' });
    expect(out.result.rewrites[0].guidelineId).toBe('');
  });

  it('still works, with no guidelines block, when none were found', async () => {
    mockParse.mockResolvedValue({ output: [], output_parsed: modelAnswer });

    const out = await analyzeResume({ resumeText, job, userId: 'u' });

    expect(mockParse.mock.calls[0][0].input).not.toContain('<guidelines>');
    expect(out.result.guidelines).toEqual([]);
  });
});

