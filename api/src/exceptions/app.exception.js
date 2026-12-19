class AppException extends Error {
  // code INTERNAL_ERROR, AUTH_ERROR, LOGIN_ERROR
  constructor(
    statusCode = 500,
    message = 'Internal server error',
    context = {},
  ) {
    super(message);
    this.name = this.constructor.name;
    this.status = statusCode;
    this.message = message;
    this.context = context;
  }
}

module.exports = AppException;
