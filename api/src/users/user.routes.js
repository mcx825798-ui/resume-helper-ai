const { Router } = require('express');
const authGuard = require('../middleware/authGuard.middleware');
const userController = require('./user.controller');
const { validate, validateQuery } = require('../middleware/validation.middleware');
const {
  listUsersQuerySchema,
  updateMeSchema,
  updateMyPasswordSchema,
  updateAvatarSchema,
} = require('./user.validation');
const { registerSchema } = require('../auth/auth.validation');
const { roleGuard } = require('../middleware/roleGuard.middleware');

const userRouter = Router();

userRouter.use(authGuard);

userRouter.get(
  '/',
  roleGuard('admin'),
  validateQuery(listUsersQuerySchema),
  userController.listUsers,
);
userRouter.post(
  '/',
  roleGuard('admin'),
  validate(registerSchema),
  userController.createUser,
);
userRouter.get('/me', userController.getMe);
userRouter.patch('/me', validate(updateMeSchema), userController.updateMe);
userRouter.post(
  '/me/avatar',
  validate(updateAvatarSchema),
  userController.updateAvatar,
);
userRouter.patch(
  '/me/password',
  validate(updateMyPasswordSchema),
  userController.updateMyPassword,
);
userRouter.get('/:id', roleGuard('admin'), userController.getUserById);
userRouter.delete('/:id', roleGuard('admin'), userController.deleteUser);
userRouter.patch(
  '/:id/restore',
  roleGuard('admin'),
  userController.restoreUser,
);

module.exports = userRouter;
