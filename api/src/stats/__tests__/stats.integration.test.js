const request = require('supertest');
const app = require('../../app');
const Analysis = require('../../analyses/analysis.model');
const Resume = require('../../resumes/resume.model');
const User = require('../../users/user.model');
const { registerAndLogin, bearer } = require('../../../tests/helpers');

const stats = (token) => request(app).get('/v1/stats').set(bearer(token));

describe('GET /v1/stats', () => {
  it('requires a token', async () => {
    expect((await request(app).get('/v1/stats')).status).toBe(401);
  });

  it('returns zeros for a new user, with every status present', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await stats(token);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      jobs: 0,
      resumes: 0,
      applications: {
        total: 0,
        byStatus: { applied: 0, interviewing: 0, offer: 0, rejected: 0, withdrawn: 0 },
      },
      analyses: { total: 0, averageScore: null },
    });
  });

  it("counts only the caller's own data", async () => {
    const alice = await registerAndLogin('Alice', 'alice@example.com');
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    const make = (path, token, body) => request(app).post(path).set(bearer(token)).send(body);

    await make('/v1/jobs', alice, { title: 'Dev', company: 'Acme' });
    await make('/v1/jobs', alice, { title: 'Designer', company: 'Globex' });
    await make('/v1/applications', alice, { company: 'Acme', position: 'Dev', status: 'interviewing' });
    await make('/v1/applications', alice, { company: 'Globex', position: 'Designer' });
    await make('/v1/applications', alice, { company: 'Initech', position: 'PM', status: 'interviewing' });
    await make('/v1/jobs', bob, { title: 'Secret', company: 'BobCo' });
    await make('/v1/applications', bob, { company: 'BobCo', position: 'Dev', status: 'offer' });

    const res = await stats(alice);
    expect(res.body.data.jobs).toBe(2);
    expect(res.body.data.applications).toEqual({
      total: 3,
      byStatus: { applied: 1, interviewing: 2, offer: 0, rejected: 0, withdrawn: 0 },
    });
  });

  it('averages only completed analyses, rounded', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const user = await User.findOne({ email: 'alice@example.com' });
    const resume = await Resume.create({ user: user._id, fileKey: 'k', fileName: 'cv.pdf', fileSize: 1 });
    const base = { user: user._id, resume: resume._id, resumeName: 'cv.pdf', jobTitle: 'Dev', jobCompany: 'Acme' };

    await Analysis.create({ ...base, status: 'completed', matchScore: 70 });
    await Analysis.create({ ...base, status: 'completed', matchScore: 85 });
    await Analysis.create({ ...base, status: 'failed' });
    await Analysis.create({ ...base, status: 'pending' });

    const res = await stats(token);
    expect(res.body.data.resumes).toBe(1);
    expect(res.body.data.analyses).toEqual({ total: 4, averageScore: 78 });
  });
});
