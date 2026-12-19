const morgan = require('morgan');
const logger = require('../../utils/logger');
const config = require('../../utils/config');

module.exports = morgan(config.NODE_ENV !== 'dev' ? 'combined' : 'dev', {
  stream: { write: (msg) => logger.info(msg.trim()) },
});
