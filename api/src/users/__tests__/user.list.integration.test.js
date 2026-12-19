const request = require('supertest');
const app = require('../../app');
const User = require('../user.model');

const PASSWORD = 'password123!';

const registerAndLogin = async (fullName, email) => {
  await request(app)
    .post('/v1/auth/register')
    .send({ fullName, email, password: PASSWORD });
  const res = await request(app)
    .post('/v1/auth/login')
    .send({ email, password: PASSWORD });
  return res.body.data.accessToken;
};

const loginAsAdmin = async () => {
  await registerAndLogin('Admin', 'admin@example.com');
  await User.updateOne({ email: 'admin@example.com' }, { accountType: 'admin' });
  // accountType is carried in the token, so log in again after promotion.
  const res = await request(app)
    .post('/v1/auth/login')
    .send({ email: 'admin@example.com', password: PASSWORD });
  return res.body.data.accessToken;
};

describe('GET /v1/users (admin list)', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/v1/users');
    expect(res.status).toBe(401);
  });

  it('returns 403 for a normal user', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await request(app)
      .get('/v1/users')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('lists users with pagination and hides secrets', async () => {
    await registerAndLogin('Alice', 'alice@example.com');
    await registerAndLogin('Bob', 'bob@example.com');
    const token = await loginAsAdmin();

    const res = await request(app)
      .get('/v1/users?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.totalItems).toBe(3);
    expect(res.body.data.users).toHaveLength(2);
    expect(res.body.data.limit).toBe(2);
    for (const user of res.body.data.users) {
      expect(user.password).toBeUndefined();
      expect(user.passwordHistory).toBeUndefined();
      expect(user.resetToken).toBeUndefined();
    }
  });

  it('filters by keyword on name or email and skips deleted users', async () => {
    await registerAndLogin('Alice Smith', 'alice@example.com');
    await registerAndLogin('Bob Jones', 'bob@example.com');
    await User.updateOne({ email: 'bob@example.com' }, { deletedAt: new Date() });
    const token = await loginAsAdmin();

    const byName = await request(app)
      .get('/v1/users?keyword=smith')
      .set('Authorization', `Bearer ${token}`);
    expect(byName.body.data.totalItems).toBe(1);
    expect(byName.body.data.users[0].email).toBe('alice@example.com');

    const deleted = await request(app)
      .get('/v1/users?keyword=bob')
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.body.data.totalItems).toBe(0);
  });

  it('rejects an invalid page size', async () => {
    const token = await loginAsAdmin();
    const res = await request(app)
      .get('/v1/users?limit=1000')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

describe('POST /v1/users (admin create)', () => {
  const body = {
    fullName: 'New Person',
    email: 'new.person@example.com',
    password: PASSWORD,
  };

  it('returns 401 without a token and 403 for a normal user', async () => {
    const anon = await request(app).post('/v1/users').send(body);
    expect(anon.status).toBe(401);

    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await request(app)
      .post('/v1/users')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
    expect(res.status).toBe(403);
  });

  it('lets an admin create a user who can then log in', async () => {
    const token = await loginAsAdmin();
    const res = await request(app)
      .post('/v1/users')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe(body.email);
    expect(res.body.data.user.accountType).toBe('user');
    expect(res.body.data.user.password).toBeUndefined();

    const login = await request(app)
      .post('/v1/auth/login')
      .send({ email: body.email, password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it('returns 409 for a duplicate email and 400 for a weak password', async () => {
    const token = await loginAsAdmin();
    const first = await request(app)
      .post('/v1/users')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/v1/users')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
    expect(dup.status).toBe(409);

    const weak = await request(app)
      .post('/v1/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...body, email: 'other@example.com', password: 'short' });
    expect(weak.status).toBe(400);
  });
});

describe('GET /v1/users/:id (admin detail)', () => {
  it('returns 401 without a token and 403 for a normal user', async () => {
    const anon = await request(app).get('/v1/users/6b24b314118724a227e56fb0');
    expect(anon.status).toBe(401);

    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await request(app)
      .get('/v1/users/6b24b314118724a227e56fb0')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('returns one user without secrets', async () => {
    await registerAndLogin('Alice', 'alice@example.com');
    const alice = await User.findOne({ email: 'alice@example.com' });
    const token = await loginAsAdmin();

    const res = await request(app)
      .get(`/v1/users/${alice._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('alice@example.com');
    expect(res.body.data.fullName).toBe('Alice');
    expect(res.body.data.password).toBeUndefined();
    expect(res.body.data.passwordHistory).toBeUndefined();
  });

  it('returns 404 for a missing or deleted user and 400 for a bad id', async () => {
    await registerAndLogin('Bob', 'bob@example.com');
    const bob = await User.findOne({ email: 'bob@example.com' });
    await User.updateOne({ _id: bob._id }, { deletedAt: new Date() });
    const token = await loginAsAdmin();
    const auth = { Authorization: `Bearer ${token}` };

    const deleted = await request(app).get(`/v1/users/${bob._id}`).set(auth);
    expect(deleted.status).toBe(404);

    const missing = await request(app)
      .get('/v1/users/6b24b314118724a227e56fb0')
      .set(auth);
    expect(missing.status).toBe(404);

    const bad = await request(app).get('/v1/users/not-an-id').set(auth);
    expect(bad.status).toBe(400);
  });

  it('does not shadow /users/me', async () => {
    const token = await registerAndLogin('Alice', 'alice@example.com');
    const res = await request(app)
      .get('/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('alice@example.com');
  });
});
