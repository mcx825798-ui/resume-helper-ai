const config = require('../../utils/config');
const rateLimit = require('express-rate-limit');

// 100 requests per minute per IP. Skipped in dev and test.
module.exports = rateLimit({
  windowMs: 1 * 60 * 1000,
  limit: 100,
  skip: () => config.NODE_ENV === 'dev' || config.NODE_ENV === 'test',
});
