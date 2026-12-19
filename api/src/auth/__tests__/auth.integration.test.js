const request = require('supertest');
const app = require('../../app');

describe('Auth integration test', () => {
  describe('POST /v1/auth/register', () => {
    it('should register a new user successfully', async () => {
      const fullName = 'test';
      const email = 'test@example.com';
      // POST /v1/auth/register body:{}
      const res = await request(app).post('/v1/auth/register').send({
        fullName,
        email,
        password: 'password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.fullName).toBe(fullName);
      expect(res.body.data.user.email).toBe(email);
      // A user with no avatar must not get a bogus CloudFront URL.
      expect(res.body.data.user.avatar).toBeUndefined();
    });

    it('should return 409 when email already exists', async () => {
      const fullName = 'test';
      const email = 'test@example.com';
      const body = {
        fullName,
        email,
        password: 'password123!',
      };
      // POST /v1/auth/register body:{}
      await request(app).post('/v1/auth/register').send(body);
      const res = await request(app).post('/v1/auth/register').send(body);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });
  });

  it.each([
    {
      desc: 'missing fullname',
      body: { email: 'test@test.com', password: 'password123!' },
    },
    {
      desc: 'missing email',
      body: { fullname: 'test@test.com', password: 'password123!' },
    },
    {
      desc: 'password too weak',
      body: {
        fullname: 'test@test.com',
        email: 'test@test.com',
        password: '12345',
      },
    },
  ])('should return 400 when $desc', async ({ body }) => {
    const res = await request(app).post('/v1/auth/register').send(body);

    expect(res.status).toBe(400);
  });

  // describe("POST /v1/auth/login", ()=>{

  // })
});
