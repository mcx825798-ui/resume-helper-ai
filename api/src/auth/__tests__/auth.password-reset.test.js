const express = require('express');
const request = require('supertest');
const app = require('../../app');
const config = require('../../utils/config');
const rateLimit = require('../../middleware/global/rateLimit');

const email = 'reset.me@example.com';
const oldPassword = 'oldpassword1';

const registerUser = () =>
  request(app)
    .post('/v1/auth/register')
    .send({ fullName: 'Reset Me', email, password: oldPassword });

describe('password reset flow', () => {
  it('resets the password end to end', async () => {
    await registerUser();

    const forgot = await request(app)
      .post('/v1/auth/forgot-password')
      .send({ email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.code).toMatch(/^\d{6}$/);

    const verify = await request(app)
      .post('/v1/auth/verify-code')
      .send({ email, code: forgot.body.data.code });
    expect(verify.status).toBe(200);

    const reset = await request(app).post('/v1/auth/reset-password').send({
      email,
      resetToken: verify.body.data.resetToken,
      newPassword: 'newpassword2',
    });
    expect(reset.status).toBe(200);

    const login = await request(app)
      .post('/v1/auth/login')
      .send({ email, password: 'newpassword2' });
    expect(login.status).toBe(200);
  });

  it('gives the same message for known and unknown emails', async () => {
    await registerUser();
    const known = await request(app)
      .post('/v1/auth/forgot-password')
      .send({ email });
    const unknown = await request(app)
      .post('/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });

    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);
    expect(unknown.body.data).toBeUndefined();
  });

  it('never returns the code outside dev and test', async () => {
    await registerUser();
    const original = config.NODE_ENV;
    config.NODE_ENV = 'production';
    try {
      const res = await request(app)
        .post('/v1/auth/forgot-password')
        .send({ email });
      expect(res.status).toBe(200);
      expect(res.body.data).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toMatch(/\d{6}/);
    } finally {
      config.NODE_ENV = original;
    }
  });

  it('answers 400, not 500, when verifying a code for an unknown email', async () => {
    const res = await request(app)
      .post('/v1/auth/verify-code')
      .send({ email: 'nobody@example.com', code: '123456' });
    expect(res.status).toBe(400);
  });

  it('rejects a wrong code and a code that was never requested', async () => {
    await registerUser();
    const neverRequested = await request(app)
      .post('/v1/auth/verify-code')
      .send({ email, code: '000000' });
    expect(neverRequested.status).toBe(400);

    await request(app).post('/v1/auth/forgot-password').send({ email });
    const wrong = await request(app)
      .post('/v1/auth/verify-code')
      .send({ email, code: '999999' });
    expect(wrong.status).toBe(400);
  });
});

describe('global rate limit', () => {
  // Load a private copy of the limiter (and its config) so requests made by
  // other tests don't count towards its quota.
  const loadLimiter = (nodeEnv) => {
    let limiter;
    jest.isolateModules(() => {
      require('../../utils/config').NODE_ENV = nodeEnv;
      limiter = require('../../middleware/global/rateLimit');
    });
    return limiter;
  };

  const pingApp = (limiter) => {
    const pingApp = express();
    pingApp.use(limiter);
    pingApp.get('/ping', (req, res) => res.json({ ok: true }));
    return pingApp;
  };

  it('allows 100 requests a minute outside dev and test, then returns 429', async () => {
    const limited = pingApp(loadLimiter('production'));

    for (let i = 0; i < 100; i++) {
      const res = await request(limited).get('/ping');
      expect(res.status).toBe(200);
    }
    const blocked = await request(limited).get('/ping');
    expect(blocked.status).toBe(429);
  });

  it('is skipped in test', async () => {
    const limited = pingApp(loadLimiter('test'));
    for (let i = 0; i < 105; i++) {
      const res = await request(limited).get('/ping');
      expect(res.status).toBe(200);
    }
  });
});
