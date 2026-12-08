const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { USER_ROLES } = User;
const { getJwtSecret, getJwtExpiresIn } = require('../config/auth');

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const BCRYPT_ROUNDS = 12;
const DUMMY_PASSWORD_HASH = '$2b$12$1IWX6tVWc3KnH5Y4/nA2POabfeXCq67AQyOkfc0pkMkw8VCrFZq0u';

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getPublicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function isValidEmail(email) {
  return typeof email === 'string' &&
    email.length <= 254 &&
    EMAIL_PATTERN.test(email);
}

function isValidPassword(password) {
  return typeof password === 'string' &&
    password.length >= MIN_PASSWORD_LENGTH &&
    Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES;
}

function createAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id) },
    getJwtSecret(),
    { algorithm: 'HS256', expiresIn: getJwtExpiresIn() }
  );
}

async function login(req, res, next) {
  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!isValidEmail(normalizedEmail) || !isValidPassword(password)) {
    return next(createHttpError(400, 'A valid email and password are required.'));
  }

  try {
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    const passwordHash = user && user.isActive === true && user.passwordHash
      ? user.passwordHash
      : DUMMY_PASSWORD_HASH;
    const passwordMatches = await bcrypt.compare(password, passwordHash);

    if (
      !user ||
      user.isActive !== true ||
      !user.passwordHash ||
      !passwordMatches
    ) {
      return next(createHttpError(401, 'Invalid email or password.'));
    }

    res.status(200).json({
      status: 'success',
      data: {
        accessToken: createAccessToken(user),
        user: getPublicUser(user),
      },
    });
  } catch (error) {
    next(error);
  }
}

async function register(req, res, next) {
  const body = req.body;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next(createHttpError(400, 'A user object is required.'));
  }

  const allowedFields = new Set(['name', 'email', 'password', 'role']);
  if (Object.keys(body).some((field) => !allowedFields.has(field))) {
    return next(createHttpError(400, 'Only name, email, password, and role are accepted.'));
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const { password, role } = body;

  if (name.length < 2 || name.length > 100) {
    return next(createHttpError(400, 'Name must be between 2 and 100 characters.'));
  }

  if (!isValidEmail(email)) {
    return next(createHttpError(400, 'A valid email address is required.'));
  }

  if (!isValidPassword(password)) {
    return next(createHttpError(400, 'Password must be at least 8 characters and no more than 72 bytes.'));
  }

  if (!USER_ROLES.includes(role)) {
    return next(createHttpError(400, 'A supported user role is required.'));
  }

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({ name, email, passwordHash, role });

    res.status(201).json({
      status: 'success',
      message: 'User registered successfully.',
      data: { user: getPublicUser(user) },
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(createHttpError(409, 'An account with this email already exists.'));
    }

    if (error.name === 'ValidationError') {
      error.status = 400;
    }

    next(error);
  }
}

function getCurrentUser(req, res) {
  res.status(200).json({
    status: 'success',
    data: { user: getPublicUser(req.user) },
  });
}

module.exports = {
  login,
  register,
  getCurrentUser,
};
