const request = require('supertest');
const app = require('../../app');
const { registerAndLogin, bearer } = require('../../../tests/helpers');

const job = {
  title: 'Frontend Developer',
  company: 'Acme',
  location: 'Sydney',
  url: 'https://acme.example.com/jobs/1',
  description: 'Build things with React.',
};

const createJob = (token, body = job) =>
  request(app).post('/v1/jobs').set(bearer(token)).send(body);

describe('Jobs API', () => {
  it('requires a token on every route', async () => {
    const id = '6b24b314118724a227e56fb0';
    const calls = [
      request(app).post('/v1/jobs').send(job),
      request(app).get('/v1/jobs'),
      request(app).get(`/v1/jobs/${id}`),
      request(app).patch(`/v1/jobs/${id}`).send({ title: 'x' }),
      request(app).delete(`/v1/jobs/${id}`),
    ];
    for (const call of calls) {
      expect((await call).status).toBe(401);
    }
  });

  it('creates a job owned by the caller', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await createJob(token);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject(job);
    expect(res.body.data._id).toBeDefined();
    expect(res.body.data.user).toBeDefined();
  });

  it('validates the body', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');

    expect((await createJob(token, { company: 'Acme' })).status).toBe(400);
    expect((await createJob(token, { title: 'x' })).status).toBe(400);
    expect(
      (await createJob(token, { ...job, url: 'not a url' })).status,
    ).toBe(400);
  });

  it('lists only my jobs, newest first, with pagination', async () => {
    const alice = await registerAndLogin('Alice', 'alice@example.com');
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    await createJob(alice, { ...job, title: 'First' });
    await createJob(alice, { ...job, title: 'Second' });
    await createJob(alice, { ...job, title: 'Third' });
    await createJob(bob, { ...job, title: 'Bobs job' });

    const page1 = await request(app)
      .get('/v1/jobs?page=1&limit=2')
      .set(bearer(alice));
    expect(page1.status).toBe(200);
    expect(page1.body.data.totalItems).toBe(3);
    expect(page1.body.data.jobs.map((j) => j.title)).toEqual(['Third', 'Second']);

    const page2 = await request(app)
      .get('/v1/jobs?page=2&limit=2')
      .set(bearer(alice));
    expect(page2.body.data.jobs.map((j) => j.title)).toEqual(['First']);
  });

  it('searches title, company and location, treating the keyword as plain text', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    await createJob(token, { title: 'React Engineer', company: 'Acme' });
    await createJob(token, { title: 'Designer', company: 'Globex', location: 'Perth' });

    const get = (keyword) =>
      request(app).get('/v1/jobs').query({ keyword }).set(bearer(token));

    expect((await get('react')).body.data.totalItems).toBe(1);
    expect((await get('globex')).body.data.totalItems).toBe(1);
    expect((await get('perth')).body.data.totalItems).toBe(1);
    // A regex metacharacter must not blow up or match everything.
    const weird = await get('.*');
    expect(weird.status).toBe(200);
    expect(weird.body.data.totalItems).toBe(0);
  });

  it('rejects an invalid page size', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await request(app).get('/v1/jobs?limit=1000').set(bearer(token));
    expect(res.status).toBe(400);
  });

  it('gets, updates and deletes my own job', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const { _id } = (await createJob(token)).body.data;

    const got = await request(app).get(`/v1/jobs/${_id}`).set(bearer(token));
    expect(got.status).toBe(200);
    expect(got.body.data.title).toBe(job.title);

    const updated = await request(app)
      .patch(`/v1/jobs/${_id}`)
      .set(bearer(token))
      .send({ title: 'Senior Frontend Developer', url: '' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.title).toBe('Senior Frontend Developer');
    expect(updated.body.data.url).toBe('');
    expect(updated.body.data.company).toBe(job.company);

    const bad = await request(app)
      .patch(`/v1/jobs/${_id}`)
      .set(bearer(token))
      .send({ title: '' });
    expect(bad.status).toBe(400);

    const del = await request(app).delete(`/v1/jobs/${_id}`).set(bearer(token));
    expect(del.status).toBe(200);
    const after = await request(app).get(`/v1/jobs/${_id}`).set(bearer(token));
    expect(after.status).toBe(404);
  });

  it("never exposes or changes another user's job", async () => {
    const alice = await registerAndLogin('Alice', 'alice@example.com');
    const bob = await registerAndLogin('Bob', 'bob@example.com');
    const { _id } = (await createJob(alice)).body.data;

    const get = await request(app).get(`/v1/jobs/${_id}`).set(bearer(bob));
    const patch = await request(app)
      .patch(`/v1/jobs/${_id}`)
      .set(bearer(bob))
      .send({ title: 'Hacked' });
    const del = await request(app).delete(`/v1/jobs/${_id}`).set(bearer(bob));
    expect([get.status, patch.status, del.status]).toEqual([404, 404, 404]);

    const still = await request(app).get(`/v1/jobs/${_id}`).set(bearer(alice));
    expect(still.body.data.title).toBe(job.title);
  });

  it('returns 400 for a malformed id', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await request(app).get('/v1/jobs/not-an-id').set(bearer(token));
    expect(res.status).toBe(400);
  });
});
