jest.mock('../../utils/jwt');
const { verifyAccessToken } = require('../../utils/jwt');
const authGuard = require('../authGuard.middleware');

// {
//   signAccessToken = jest.fn()
//   verifyAccessToken = jest.fn()
// }

describe('authGuard middleware', () => {
  let req, res, next;

  beforeEach(() => {
    req = { headers: {} };
    res = {};
    next = jest.fn();
    jest.clearAllMocks();
  });

  it('should set req.user and call next when token is valid', () => {
    const payload = { id: 123 };
    const token = 'valid-token';
    req.headers.authorization = `Bearer ${token}`;
    verifyAccessToken.mockReturnValue(payload);

    authGuard(req, res, next);

    expect(verifyAccessToken).toHaveBeenCalledWith(token);
    expect(req.user).toEqual(payload);
    expect(next).toHaveBeenCalled();
  });
});
