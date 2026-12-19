const { roleGuard } = require('../roleGuard.middleware');

describe('roleGuard middleware', () => {
  let res;
  let next;
  beforeEach(() => {
    res = {};
    next = jest.fn();
  });
  it('should throw ForbiddenException when user is not defined', () => {
    const req = {};

    expect(() => roleGuard()(req, res, next)).toThrow(
      'Insufficient permissions',
    );

    expect(next).not.toHaveBeenCalled();
  });

  it('should throw ForbiddenException when user role is not allowed', () => {
    const req = { user: { accountType: 'user' } };

    expect(() => roleGuard('admin')(req, res, next)).toThrow(
      'Insufficient permissions',
    );

    expect(next).not.toHaveBeenCalled();
  });

  it('should call next when user role is in allowed list', () => {
    const req = { user: { accountType: 'user' } };

    roleGuard('user')(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it('should call next when we have multiple roles in the allowed list', () => {
    const req = { user: { accountType: 'user' } };

    roleGuard('user', 'admin')(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
