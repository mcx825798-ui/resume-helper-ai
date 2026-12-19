const AppException = require('./app.exception');

class ServiceUnavailableException extends AppException {
  constructor(message = 'Service unavailable', context = {}) {
    super(503, message, context);
  }
}

module.exports = ServiceUnavailableException;
