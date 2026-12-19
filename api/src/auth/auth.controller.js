const ConflictException = require('../exceptions/conflict.exception');
const UnauthorizedException = require('../exceptions/unauthorized.exception');
const User = require('../users/user.model');
const { signAccessToken } = require('../utils/jwt');
const config = require('../utils/config');
const logger = require('../utils/logger');
const { hashPassword, comparePassword } = require('../utils/password');
const ValidationException = require('../exceptions/validation.exception');
const crypto = require('crypto');
const BadRequestException = require('../exceptions/badRequest.exception');

const register = async (req, res) => {
  const { fullName, email, password } = req.body;
  const existingUser = await User.findOne({ email }).exec();
  if (existingUser) {
    throw new ConflictException('Email already registered');
  }
  const hashedPassword = await hashPassword(password);
  const user = await User.create({
    fullName,
    email,
    password: hashedPassword,
    passwordHistory: [hashedPassword],
  });

  logger.info('User registered', { userId: user._id });

  const accessToken = signAccessToken({ userId: user._id });

  res.json({
    success: true,
    data: {
      user,
      // accessToken, refreshToken -> cookie
      accessToken,
    },
  });
};

const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).exec();

  if (!user) {
    throw new UnauthorizedException(
      'Invalid email or password. Please try again.',
    );
  }
  if (user.deletedAt) {
    throw new UnauthorizedException(
      'Account has been deleted, please contact support team!',
    );
  }

  const isMatch = await comparePassword(password, user.password);
  if (!isMatch) {
    throw new UnauthorizedException(
      'Invalid email or password. Please try again.',
    );
  }

  const accessToken = signAccessToken({
    id: user._id,
    accountType: user.accountType,
  });
  res.json({
    success: true,
    data: {
      user,
      accessToken,
    },
  });
};

const forgotPassword = async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email }).exec();

  // Same message whether or not the email exists, so callers cannot probe
  // which emails are registered.
  const response = {
    success: true,
    message: 'If the email exists, a verification code has been sent',
  };

  if (!user) {
    return res.json(response);
  }

  const code = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
  // redis
  user.resetCode = code;
  user.resetCodeExpiry = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();

  // TODO: send the code by email. Until an email service is wired up, the code
  // is only returned in dev and test so the flow can be exercised locally.
  // It must never be returned in any other environment.
  logger.info('Password reset code issued', { userId: user._id });
  if (config.NODE_ENV === 'dev' || config.NODE_ENV === 'test') {
    response.data = { code };
  }

  res.json(response);
};

const verifyCode = async (req, res) => {
  const { email, code } = req.body;
  const user = await User.findOne({ email }).exec();
  // dayjs
  if (
    !user ||
    !user.resetCode ||
    user.resetCode !== code ||
    user.resetCodeExpiry < new Date()
  ) {
    throw new ValidationException('Invalid or expired code');
  }
  user.resetCode = undefined;
  user.resetCodeExpiry = undefined;

  const resetToken = crypto.randomBytes(32).toString('hex');
  user.resetToken = resetToken;
  user.resetTokenExpiry = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();

  res.json({
    success: true,
    data: {
      resetToken,
    },
  });
};

const resetPassword = async (req, res) => {
  const { resetToken, newPassword, email } = req.body;
  const user = await User.findOne({ email }).exec();
  if (
    !user ||
    user.resetToken !== resetToken ||
    user.resetTokenExpiry < new Date()
  ) {
    throw new ValidationException('Invalid or expired token');
    // BadRequest
  }
  for (const oldHash of user.passwordHistory) {
    const isSame = await comparePassword(newPassword, oldHash);
    if (isSame) {
      throw new BadRequestException(
        'New password must not be the same as the recent passwords',
      );
    }
  }

  const hashedPassword = await hashPassword(newPassword);
  user.password = hashedPassword;
  user.resetToken = undefined;
  user.resetTokenExpiry = undefined;
  user.passwordHistory.push(hashedPassword);
  if (user.passwordHistory.length > 5) {
    user.passwordHistory = user.passwordHistory.splice(-5);
  }
  await user.save();
  logger.info('Password reset successful', { userId: user._id });
  res.json({
    success: true,
    message: 'Password reset successfully',
  });
};

module.exports = {
  login,
  register,
  forgotPassword,
  verifyCode,
  resetPassword,
};

// forgot password
// verify token
// reset password

//FE, sign up
// 1.username password, email
// 2.validate code -> 6 digit code
// 3. account verified

// 1.username, password, email, (send code), validation code
// 2. account created and verified
