const readline = require('node:readline');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { connectDB, disconnectDB } = require('../config/db');

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const BCRYPT_ROUNDS = 12;

class InputValidationError extends Error {}

function validateCredentials(credentials) {
  if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) {
    throw new InputValidationError('Name, email, and password are required.');
  }

  const name = typeof credentials.name === 'string' ? credentials.name.trim() : '';
  const email = typeof credentials.email === 'string'
    ? credentials.email.trim().toLowerCase()
    : '';
  const { password } = credentials;

  if (name.length < 2 || name.length > 100) {
    throw new InputValidationError('Name must be between 2 and 100 characters.');
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new InputValidationError('A valid email address is required.');
  }

  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new InputValidationError('Password must be at least 8 characters.');
  }

  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    throw new InputValidationError('Password must not exceed 72 UTF-8 bytes.');
  }

  return { name, email, password };
}

async function promptForCredentials({
  input = process.stdin,
  output = process.stdout,
  createInterface = readline.createInterface,
} = {}) {
  if (input.isTTY !== true || output.isTTY !== true) {
    throw new Error('Initial Admin provisioning requires an interactive terminal.');
  }

  const terminal = createInterface({ input, output, terminal: true });
  const ask = (question, options) => new Promise((resolve, reject) => {
    const cleanup = () => {
      terminal.removeListener('SIGINT', onInterrupt);
      terminal.removeListener('close', onClose);
    };
    const onInterrupt = () => {
      cleanup();
      reject(new Error('Interactive input was interrupted.'));
    };
    const onClose = () => {
      cleanup();
      reject(new Error('Interactive input was closed.'));
    };
    const onAnswer = (answer) => {
      cleanup();
      resolve(answer);
    };

    terminal.once('SIGINT', onInterrupt);
    terminal.once('close', onClose);
    if (options) {
      terminal.question(question, options, onAnswer);
    } else {
      terminal.question(question, onAnswer);
    }
  });

  try {
    return {
      name: await ask('Name: '),
      email: await ask('Email: '),
      password: await ask('Password: ', { hideEchoBack: true, mask: '*' }),
    };
  } finally {
    terminal.close();
  }
}

async function provisionInitialAdmin({
  connect = connectDB,
  disconnect = disconnectDB,
  UserModel = User,
  bcryptImpl = bcrypt,
  prompt = promptForCredentials,
  output = console.log,
  errorOutput = console.error,
} = {}) {
  let outcome = 'failed';

  try {
    await connect();
    const existingAdmin = await UserModel.findOne({ role: 'Admin' }).select('_id');

    if (existingAdmin) {
      outcome = 'already-exists';
    } else {
      const { name, email, password } = validateCredentials(await prompt());
      const passwordHash = await bcryptImpl.hash(password, BCRYPT_ROUNDS);

      await UserModel.create({
        name,
        email,
        passwordHash,
        role: 'Admin',
        isActive: true,
      });
      outcome = 'created';
    }
  } catch (error) {
    errorOutput(
      error instanceof InputValidationError
        ? error.message
        : 'Initial Admin provisioning failed. Check database connectivity and try again.'
    );
  } finally {
    try {
      await disconnect();
    } catch (error) {
      outcome = 'failed';
      errorOutput('Could not disconnect from MongoDB. Inspect the database before retrying.');
    }
  }

  if (outcome === 'created') {
    output('Initial Admin account created successfully.');
  } else if (outcome === 'already-exists') {
    output('An Admin already exists. No account was created.');
  }

  return outcome;
}

if (require.main === module) {
  provisionInitialAdmin().then((outcome) => {
    if (outcome !== 'created') {
      process.exitCode = 1;
    }
  }).catch(() => {
    console.error('Initial Admin provisioning failed.');
    process.exitCode = 1;
  });
}

module.exports = {
  provisionInitialAdmin,
  promptForCredentials,
  validateCredentials,
};
