const request = require('supertest');
const app = require('../src/app');

const PASSWORD = 'password123!';

// Register a user and return their access token.
const registerAndLogin = async (fullName, email) => {
  await request(app)
    .post('/v1/auth/register')
    .send({ fullName, email, password: PASSWORD });
  const res = await request(app)
    .post('/v1/auth/login')
    .send({ email, password: PASSWORD });
  return res.body.data.accessToken;
};

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { registerAndLogin, bearer, PASSWORD };
