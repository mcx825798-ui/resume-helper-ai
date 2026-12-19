const mockAnalyze = jest.fn();
const mockGetBuffer = jest.fn();
const mockExtract = jest.fn();
jest.mock('../../ai/analysis.service', () => ({ analyzeResume: (...a) => mockAnalyze(...a) }));
jest.mock('../../ai/pdf', () => ({ extractPdfText: (...a) => mockExtract(...a) }));
jest.mock('../../utils/s3', () => ({
  ...jest.requireActual('../../utils/s3'),
  getObjectBuffer: (...a) => mockGetBuffer(...a),
  deleteObject: jest.fn().mockResolvedValue({}),
}));

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../app');
const config = require('../../utils/config');
const Analysis = require('../analysis.model');
const Resume = require('../../resumes/resume.model');
const { registerAndLogin, bearer } = require('../../../tests/helpers');

const RESULT = {
  matchScore: 78,
  summary: 'Good fit',
  matchedKeywords: ['React'],
  missingKeywords: ['Kubernetes'],
  strengths: ['Leadership'],
  gaps: ['No cloud'],
  rewrites: [],
  suggestedAdditions: [],
  warnings: [],
};

const userIdOf = async (email) =>
  (await require('../../users/user.model').findOne({ email }))._id;

const makeResume = async (email, name = 'cv.pdf') =>
  Resume.create({ user: await userIdOf(email), fileKey: `resume/x/${name}-${Math.random()}`, fileName: name, fileSize: 100 });

const makeJob = async (token, body = { title: 'Frontend Developer', company: 'Acme', description: 'React' }) =>
  (await request(app).post('/v1/jobs').set(bearer(token)).send(body)).body.data;

const start = (token, resumeId, jobId) =>
  request(app).post('/v1/analyses').set(bearer(token)).send({ resumeId, jobId });

// The analysis runs after the response, so poll until it settles.
const settle = async (token, id) => {
  for (let i = 0; i < 100; i++) {
    const res = await request(app).get(`/v1/analyses/${id}`).set(bearer(token));
    if (res.body.data.status !== 'pending') {
      return res.body.data;
    }
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('analysis never settled');
};

let alice;
let resume;
let job;

beforeEach(async () => {
  mockAnalyze.mockReset();
  mockGetBuffer.mockReset().mockResolvedValue(Buffer.from('%PDF'));
  mockExtract.mockReset().mockResolvedValue('Led a team of 5 engineers. Cut latency by 40%.');
  mockAnalyze.mockResolvedValue({ result: RESULT, model: 'gpt-test', usage: { inputTokens: 100, outputTokens: 50 } });
  config.OPENAI_API_KEY = 'test-key';
  config.AI_DAILY_LIMIT = 20;

  alice = await registerAndLogin('Alice', 'alice@example.com');
  resume = await makeResume('alice@example.com');
  job = await makeJob(alice);
});

afterAll(() => {
  config.OPENAI_API_KEY = undefined;
});

describe('POST /v1/analyses', () => {
  it('requires a token', async () => {
    expect((await request(app).post('/v1/analyses').send({})).status).toBe(401);
    expect((await request(app).get('/v1/analyses')).status).toBe(401);
  });

  it('answers 503 when no AI key is configured', async () => {
    config.OPENAI_API_KEY = undefined;
    const res = await start(alice, resume._id, job._id);
    expect(res.status).toBe(503);
    expect(await Analysis.countDocuments()).toBe(0);
  });

  it('validates the body and the ids', async () => {
    const empty = await request(app).post('/v1/analyses').set(bearer(alice)).send({});
    expect(empty.status).toBe(400);
    expect((await start(alice, 'nope', job._id)).status).toBe(400);
    expect((await start(alice, resume._id, 'nope')).status).toBe(400);
  });

  it('answers 404 for a resume or job that is not yours', async () => {
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    const bobResume = await makeResume('bob@example.com');
    const bobJob = await makeJob(bob);

    expect((await start(alice, bobResume._id, job._id)).status).toBe(404);
    expect((await start(alice, resume._id, bobJob._id)).status).toBe(404);
    expect(mockAnalyze).not.toHaveBeenCalled();
  });

  it('starts an analysis, finishes it in the background and stores the result', async () => {
    const res = await start(alice, resume._id, job._id);

    expect(res.status).toBe(202);
    expect(res.body.data.status).toBe('pending');
    expect(res.body.data.jobTitle).toBe('Frontend Developer');
    expect(res.body.data.resumeName).toBe('cv.pdf');

    const done = await settle(alice, res.body.data._id);
    expect(done.status).toBe('completed');
    expect(done.matchScore).toBe(78);
    expect(done.result.summary).toBe('Good fit');
    expect(done.model).toBe('gpt-test');
    expect(done.usage).toEqual({ inputTokens: 100, outputTokens: 50 });

    const call = mockAnalyze.mock.calls[0][0];
    expect(call.resumeText).toContain('Led a team of 5 engineers');
    expect(call.job).toMatchObject({ title: 'Frontend Developer', company: 'Acme' });
  });

  it('reads the PDF once and reuses the text, without exposing it', async () => {
    const first = await start(alice, resume._id, job._id);
    await settle(alice, first.body.data._id);
    const second = await start(alice, resume._id, job._id);
    await settle(alice, second.body.data._id);

    expect(mockGetBuffer).toHaveBeenCalledTimes(1);
    expect(mockExtract).toHaveBeenCalledTimes(1);

    const list = await request(app).get('/v1/resumes').set(bearer(alice));
    expect(list.body.data[0].text).toBeUndefined();
    const detail = await request(app).get(`/v1/analyses/${first.body.data._id}`).set(bearer(alice));
    expect(JSON.stringify(detail.body)).not.toContain('Led a team of 5');
  });

  it('records a friendly failure and never leaks internal errors', async () => {
    mockAnalyze.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.5:443 key=sk-secret'));
    const res = await start(alice, resume._id, job._id);
    const done = await settle(alice, res.body.data._id);

    expect(done.status).toBe('failed');
    expect(done.error).toBe('The analysis failed. Please try again.');
    expect(JSON.stringify(done)).not.toMatch(/ECONNREFUSED|sk-secret/);
  });

  it('shows our own client-side errors, such as an unreadable PDF', async () => {
    const BadRequest = require('../../exceptions/badRequest.exception');
    mockExtract.mockRejectedValue(new BadRequest('No readable text found in this PDF.'));
    const res = await start(alice, resume._id, job._id);
    const done = await settle(alice, res.body.data._id);

    expect(done.status).toBe('failed');
    expect(done.error).toBe('No readable text found in this PDF.');
    expect(mockAnalyze).not.toHaveBeenCalled();
  });

  it('allows only one running analysis at a time', async () => {
    let finish;
    mockAnalyze.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ result: RESULT, model: 'm', usage: {} });
      }),
    );

    const first = await start(alice, resume._id, job._id);
    expect(first.status).toBe(202);
    const second = await start(alice, resume._id, job._id);
    expect(second.status).toBe(409);

    finish();
    await settle(alice, first.body.data._id);
    expect((await start(alice, resume._id, job._id)).status).toBe(202);
  });

  it('enforces the daily limit', async () => {
    config.AI_DAILY_LIMIT = 2;
    for (let i = 0; i < 2; i++) {
      const res = await start(alice, resume._id, job._id);
      await settle(alice, res.body.data._id);
    }
    const third = await start(alice, resume._id, job._id);
    expect(third.status).toBe(429);
    expect(third.body.error.message).toMatch(/Daily limit of 2/);

    // The limit is per user.
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    const bobResume = await makeResume('bob@example.com');
    const bobJob = await makeJob(bob);
    expect((await start(bob, bobResume._id, bobJob._id)).status).toBe(202);
  });
});

describe('reading, listing and deleting', () => {
  it('lists only my analyses without their results, newest first', async () => {
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    const bobResume = await makeResume('bob@example.com');
    const bobJob = await makeJob(bob);
    await settle(bob, (await start(bob, bobResume._id, bobJob._id)).body.data._id);

    const a1 = await start(alice, resume._id, job._id);
    await settle(alice, a1.body.data._id);
    const a2 = await start(alice, resume._id, job._id);
    await settle(alice, a2.body.data._id);

    const list = await request(app).get('/v1/analyses?limit=5').set(bearer(alice));
    expect(list.status).toBe(200);
    expect(list.body.data.totalItems).toBe(2);
    expect(list.body.data.analyses.map((a) => a._id)).toEqual([a2.body.data._id, a1.body.data._id]);
    expect(list.body.data.analyses[0].result).toBeUndefined();
    expect(list.body.data.analyses[0].matchScore).toBe(78);

    expect((await request(app).get('/v1/analyses?limit=1000').set(bearer(alice))).status).toBe(400);
  });

  it("never exposes or deletes another user's analysis", async () => {
    const id = (await start(alice, resume._id, job._id)).body.data._id;
    await settle(alice, id);
    const bob = await registerAndLogin('Bob', 'bob@example.com');

    expect((await request(app).get(`/v1/analyses/${id}`).set(bearer(bob))).status).toBe(404);
    expect((await request(app).delete(`/v1/analyses/${id}`).set(bearer(bob))).status).toBe(404);
    expect((await request(app).get('/v1/analyses/not-an-id').set(bearer(alice))).status).toBe(400);
    expect(await Analysis.countDocuments({ _id: id })).toBe(1);
  });

  it('deletes my own analysis', async () => {
    const id = (await start(alice, resume._id, job._id)).body.data._id;
    await settle(alice, id);

    expect((await request(app).delete(`/v1/analyses/${id}`).set(bearer(alice))).status).toBe(200);
    expect((await request(app).get(`/v1/analyses/${id}`).set(bearer(alice))).status).toBe(404);
  });

  it('keeps the analysis, with the job name, after the saved job is deleted', async () => {
    const id = (await start(alice, resume._id, job._id)).body.data._id;
    await settle(alice, id);
    await request(app).delete(`/v1/jobs/${job._id}`).set(bearer(alice));

    const res = await request(app).get(`/v1/analyses/${id}`).set(bearer(alice));
    expect(res.status).toBe(200);
    expect(res.body.data.jobTitle).toBe('Frontend Developer');
  });

  it('marks an analysis that never finished as failed', async () => {
    const id = (await start(alice, resume._id, job._id)).body.data._id;
    await settle(alice, id);
    // createdAt is immutable in Mongoose, so go to the raw collection.
    await Analysis.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $set: { status: 'pending', createdAt: new Date(Date.now() - 10 * 60 * 1000) } },
    );

    const res = await request(app).get(`/v1/analyses/${id}`).set(bearer(alice));
    expect(res.body.data.status).toBe('failed');
    expect(res.body.data.error).toMatch(/timed out/);
  });

  it('deletes its analyses when the resume is deleted', async () => {
    const id = (await start(alice, resume._id, job._id)).body.data._id;
    await settle(alice, id);

    const del = await request(app).delete(`/v1/resumes/${resume._id}`).set(bearer(alice));
    expect(del.status).toBe(200);
    expect(await Analysis.countDocuments({ _id: id })).toBe(0);
  });
});
