const request = require('supertest');
const app = require('../../app');
const Application = require('../application.model');
const { registerAndLogin, bearer } = require('../../../tests/helpers');

const application = { company: 'Acme', position: 'Frontend Developer' };

const create = (token, body = application) =>
  request(app).post('/v1/applications').set(bearer(token)).send(body);

describe('Applications API', () => {
  it('requires a token on every route', async () => {
    const id = '6b24b314118724a227e56fb0';
    const calls = [
      request(app).post('/v1/applications').send(application),
      request(app).get('/v1/applications'),
      request(app).get(`/v1/applications/${id}`),
      request(app).patch(`/v1/applications/${id}`).send({ notes: 'x' }),
      request(app).delete(`/v1/applications/${id}`),
    ];
    for (const call of calls) {
      expect((await call).status).toBe(401);
    }
  });

  it('creates an application with sensible defaults', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await create(token);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject(application);
    expect(res.body.data.status).toBe('applied');
    expect(res.body.data.appliedAt).toBeDefined();
  });

  it('accepts a status, a date and notes, and validates them', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');

    const ok = await create(token, {
      ...application,
      status: 'interviewing',
      appliedAt: '2026-12-01',
      notes: 'Phone screen on Friday',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data.status).toBe('interviewing');
    expect(ok.body.data.appliedAt).toMatch(/^2026-12-01/);

    expect((await create(token, { company: 'Acme' })).status).toBe(400);
    expect((await create(token, { ...application, status: 'ghosted' })).status).toBe(400);
    expect((await create(token, { ...application, appliedAt: 'not a date' })).status).toBe(400);
  });

  it('links an application to one of my saved jobs only', async () => {
    const alice = await registerAndLogin('Alice', 'alice@example.com');
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    const aliceJob = await request(app)
      .post('/v1/jobs')
      .set(bearer(alice))
      .send({ title: 'Dev', company: 'Acme' });
    const jobId = aliceJob.body.data._id;

    const linked = await create(alice, { ...application, jobId });
    expect(linked.status).toBe(201);
    expect(linked.body.data.job).toBe(jobId);

    // Bob cannot link Alice's job, and a bad id is rejected.
    expect((await create(bob, { ...application, jobId })).status).toBe(404);
    expect((await create(alice, { ...application, jobId: 'nope' })).status).toBe(400);
  });

  it('keeps applications but unlinks them when the saved job is deleted', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const jobId = (
      await request(app)
        .post('/v1/jobs')
        .set(bearer(token))
        .send({ title: 'Dev', company: 'Acme' })
    ).body.data._id;
    const { _id } = (await create(token, { ...application, jobId })).body.data;

    await request(app).delete(`/v1/jobs/${jobId}`).set(bearer(token));

    const after = await request(app)
      .get(`/v1/applications/${_id}`)
      .set(bearer(token));
    expect(after.status).toBe(200);
    expect(after.body.data.job).toBeUndefined();
    expect(await Application.countDocuments({ _id })).toBe(1);
  });

  it('lists only my applications, filters by status and keyword, and paginates', async () => {
    const alice = await registerAndLogin('Alice', 'alice@example.com');
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    await create(alice, { company: 'Acme', position: 'Dev', status: 'applied' });
    await create(alice, { company: 'Globex', position: 'Designer', status: 'offer' });
    await create(alice, { company: 'Initech', position: 'Dev', status: 'rejected' });
    await create(bob, { company: 'BobCo', position: 'Dev' });

    const list = (query) =>
      request(app).get('/v1/applications').query(query).set(bearer(alice));

    expect((await list({})).body.data.totalItems).toBe(3);
    expect((await list({ status: 'offer' })).body.data.applications[0].company).toBe('Globex');
    expect((await list({ keyword: 'dev' })).body.data.totalItems).toBe(2);
    expect((await list({ keyword: 'globex', status: 'offer' })).body.data.totalItems).toBe(1);
    expect((await list({ keyword: '.*' })).body.data.totalItems).toBe(0);

    const page = await list({ page: 2, limit: 2 });
    expect(page.body.data.applications).toHaveLength(1);
    expect(page.body.data.totalItems).toBe(3);

    expect((await list({ status: 'ghosted' })).status).toBe(400);
    expect((await list({ limit: 1000 })).status).toBe(400);
  });

  it('gets, updates and deletes my own application', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const { _id } = (await create(token)).body.data;

    const got = await request(app).get(`/v1/applications/${_id}`).set(bearer(token));
    expect(got.status).toBe(200);

    const updated = await request(app)
      .patch(`/v1/applications/${_id}`)
      .set(bearer(token))
      .send({ status: 'offer', notes: 'Accepted verbally' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe('offer');
    expect(updated.body.data.company).toBe(application.company);

    const bad = await request(app)
      .patch(`/v1/applications/${_id}`)
      .set(bearer(token))
      .send({ status: 'ghosted' });
    expect(bad.status).toBe(400);

    const del = await request(app).delete(`/v1/applications/${_id}`).set(bearer(token));
    expect(del.status).toBe(200);
    const after = await request(app).get(`/v1/applications/${_id}`).set(bearer(token));
    expect(after.status).toBe(404);
  });

  it("never exposes or changes another user's application", async () => {
    const alice = await registerAndLogin('Alice', 'alice@example.com');
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    const { _id } = (await create(alice)).body.data;

    const get = await request(app).get(`/v1/applications/${_id}`).set(bearer(bob));
    const patch = await request(app)
      .patch(`/v1/applications/${_id}`)
      .set(bearer(bob))
      .send({ status: 'rejected' });
    const del = await request(app).delete(`/v1/applications/${_id}`).set(bearer(bob));
    expect([get.status, patch.status, del.status]).toEqual([404, 404, 404]);

    const still = await request(app).get(`/v1/applications/${_id}`).set(bearer(alice));
    expect(still.body.data.status).toBe('applied');
  });

  it('returns 400 for a malformed id', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await request(app).get('/v1/applications/not-an-id').set(bearer(token));
    expect(res.status).toBe(400);
  });
});
