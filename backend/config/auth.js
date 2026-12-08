const jwt = require('jsonwebtoken');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) {
    const error = new Error('JWT_SECRET must be configured with at least 32 bytes.');
    error.status = 500;
    throw error;
  }

  return secret;
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '1d';
}

function validateJwtConfig() {
  const secret = getJwtSecret();
  const expiresIn = getJwtExpiresIn();
  let claims;

  try {
    claims = jwt.decode(jwt.sign(
      { sub: 'configuration-check' },
      secret,
      { algorithm: 'HS256', expiresIn }
    ));
  } catch (error) {
    const configError = new Error('JWT_EXPIRES_IN must be a valid positive JWT duration.');
    configError.status = 500;
    throw configError;
  }

  if (!claims || typeof claims.iat !== 'number' || typeof claims.exp !== 'number' || claims.exp <= claims.iat) {
    const error = new Error('JWT_EXPIRES_IN must be a valid positive JWT duration.');
    error.status = 500;
    throw error;
  }
}

module.exports = {
  getJwtSecret,
  getJwtExpiresIn,
  validateJwtConfig,
};
