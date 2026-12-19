// roleGuard 必须在 authGuard 后面使用

const ForbiddenException = require('../exceptions/forbidden.exception copy');

// user, admin
// admin
// user
const roleGuard =
  (...allowedAccountTypes) =>
  (req, res, next) => {
    if (!req.user || !allowedAccountTypes.includes(req.user.accountType)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    next();
  };

module.exports = {
  roleGuard,
};
