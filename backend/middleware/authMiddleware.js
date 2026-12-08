const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { USER_ROLES } = User;
const { getJwtSecret } = require('../config/auth');

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function authenticateToken(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return next(createHttpError(401, 'Authentication is required.'));
  }

  let payload;
  try {
    payload = jwt.verify(match[1], getJwtSecret(), { algorithms: ['HS256'] });
  } catch (error) {
    if (error.status === 500) {
      return next(error);
    }
    return next(createHttpError(401, 'Invalid or expired authentication token.'));
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    typeof payload.sub !== 'string' ||
    !mongoose.Types.ObjectId.isValid(payload.sub)
  ) {
    return next(createHttpError(401, 'Invalid or expired authentication token.'));
  }

  try {
    const user = await User.findById(payload.sub);

    if (!user || user.isActive !== true) {
      return next(createHttpError(401, 'Invalid or expired authentication token.'));
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function authorizeRoles(...allowedRoles) {
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => !USER_ROLES.includes(role))
  ) {
    throw new TypeError('authorizeRoles requires one or more supported user roles.');
  }

  return (req, res, next) => {
    if (!req.user) {
      return next(createHttpError(401, 'Authentication is required.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(createHttpError(403, 'You do not have permission to perform this action.'));
    }

    next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
};
