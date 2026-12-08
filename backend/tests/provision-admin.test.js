const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const bcrypt = require('bcryptjs');
const {
  provisionInitialAdmin,
  promptForCredentials,
} = require('../scripts/provisionInitialAdmin');

function createDependencies({
  existingAdmin = null,
  credentials = {
    name: '  Anita Rao ',
    email: ' ANITA@EXAMPLE.COM ',
    password: 'correct-horse-battery',
  },
  connect = async () => {},
  disconnect = async () => {},
} = {}) {
  const state = {
    createdUsers: [],
    messages: [],
    errors: [],
    prompted: false,
    findQueries: [],
    selectFields: [],
  };

  const UserModel = {
    findOne(query) {
      state.findQueries.push(query);
      return {
        select: async (fields) => {
          state.selectFields.push(fields);
          return existingAdmin;
        },
      };
    },
    async create(user) {
      state.createdUsers.push(user);
      return user;
    },
  };

  const dependencies = {
    connect,
    disconnect,
    UserModel,
    bcryptImpl: bcrypt,
    prompt: async () => {
      state.prompted = true;
      return credentials;
    },
    output: (message) => state.messages.push(message),
    errorOutput: (message) => state.errors.push(message),
  };

  return { dependencies, state };
}

describe('Initial Admin provisioning', () => {
  it('refuses to create another Admin and still disconnects', async () => {
    const { dependencies, state } = createDependencies({
      existingAdmin: { _id: 'existing-admin-id' },
    });

    const outcome = await provisionInitialAdmin(dependencies);

    assert.equal(outcome, 'already-exists');
    assert.deepEqual(state.findQueries, [{ role: 'Admin' }]);
    assert.deepEqual(state.selectFields, ['_id']);
    assert.equal(state.prompted, false);
    assert.equal(state.createdUsers.length, 0);
    assert.deepEqual(state.messages, ['An Admin already exists. No account was created.']);
    assert.deepEqual(state.errors, []);
  });

  it('hashes with 12 rounds, creates an active Admin, and prints no credentials or hash', async (t) => {
    const { dependencies, state } = createDependencies();
    let hashRounds;
    t.mock.method(bcrypt, 'hash', async (password, rounds) => {
      hashRounds = rounds;
      return bcrypt.hashSync(password, rounds);
    });

    const outcome = await provisionInitialAdmin(dependencies);
    const createdUser = state.createdUsers[0];
    const output = [...state.messages, ...state.errors].join('\n');

    assert.equal(outcome, 'created');
    assert.equal(hashRounds, 12);
    assert.equal(createdUser.name, 'Anita Rao');
    assert.equal(createdUser.email, 'anita@example.com');
    assert.equal(createdUser.role, 'Admin');
    assert.equal(createdUser.isActive, true);
    assert.equal(await bcrypt.compare('correct-horse-battery', createdUser.passwordHash), true);
    assert.equal(output.includes('correct-horse-battery'), false);
    assert.equal(output.includes(createdUser.passwordHash), false);
    assert.equal(output.includes('anita@example.com'), false);
    assert.deepEqual(state.messages, ['Initial Admin account created successfully.']);
  });

  it('rejects invalid required fields, email, and passwords over 72 UTF-8 bytes and disconnects', async () => {
    const invalidCredentials = [
      { name: '', email: 'admin@example.com', password: 'valid-password' },
      { name: 'Admin User', email: '', password: 'valid-password' },
      { name: 'Admin User', email: 'not-an-email', password: 'valid-password' },
      { name: 'Admin User', email: 'admin@example.com' },
      { name: 'Admin User', email: 'admin@example.com', password: 'é'.repeat(37) },
    ];

    for (const credentials of invalidCredentials) {
      let disconnectCalls = 0;
      const { dependencies, state } = createDependencies({
        credentials,
        disconnect: async () => { disconnectCalls += 1; },
      });

      const outcome = await provisionInitialAdmin(dependencies);

      assert.equal(outcome, 'failed');
      assert.equal(state.createdUsers.length, 0);
      assert.equal(state.errors.length, 1);
      assert.equal(disconnectCalls, 1);
    }
  });

  it('disconnects after a connection error without printing its details', async () => {
    let disconnectCalls = 0;
    const { dependencies, state } = createDependencies({
      connect: async () => {
        throw new Error('database URI contains private credentials');
      },
      disconnect: async () => { disconnectCalls += 1; },
    });

    const outcome = await provisionInitialAdmin(dependencies);

    assert.equal(outcome, 'failed');
    assert.equal(disconnectCalls, 1);
    assert.deepEqual(state.errors, [
      'Initial Admin provisioning failed. Check database connectivity and try again.',
    ]);
    assert.equal(state.errors.join('\n').includes('private credentials'), false);
  });

  it('masks the password prompt and refuses non-interactive input', async () => {
    const answers = ['Admin User', 'admin@example.com', 'correct-horse-battery'];
    const questions = [];
    let closed = false;
    let interfaceOptions;
    const fakeReadline = new EventEmitter();
    fakeReadline.question = (question, options, callback) => {
      if (typeof options === 'function') {
        callback = options;
        options = undefined;
      }
      questions.push({ question, options });
      callback(answers.shift());
    };
    fakeReadline.close = () => { closed = true; };

    const credentials = await promptForCredentials({
      input: { isTTY: true },
      output: { isTTY: true },
      createInterface: (options) => {
        interfaceOptions = options;
        return fakeReadline;
      },
    });

    assert.equal(credentials.password, 'correct-horse-battery');
    assert.deepEqual(interfaceOptions, {
      input: { isTTY: true },
      output: { isTTY: true },
      terminal: true,
    });
    assert.deepEqual(questions[2], {
      question: 'Password: ',
      options: { hideEchoBack: true, mask: '*' },
    });
    assert.equal(closed, true);
    await assert.rejects(
      promptForCredentials({
        input: { isTTY: false },
        output: { isTTY: true },
        createInterface: () => {
          throw new Error('Readline must not be created without a TTY.');
        },
      }),
      /requires an interactive terminal/
    );
  });

  it('rejects interrupted terminal input so the caller can clean up', async () => {
    const answers = ['Admin User', 'admin@example.com'];
    const terminal = new EventEmitter();
    let closed = false;
    terminal.question = (question, options, callback) => {
      if (typeof options === 'function') {
        callback = options;
      }

      if (question === 'Password: ') {
        process.nextTick(() => terminal.emit('SIGINT'));
      } else {
        callback(answers.shift());
      }
    };
    terminal.close = () => { closed = true; };

    await assert.rejects(
      promptForCredentials({
        input: { isTTY: true },
        output: { isTTY: true },
        createInterface: () => terminal,
      }),
      /input was interrupted/
    );
    assert.equal(closed, true);
  });

  it('rejects closed terminal input so the caller can clean up', async () => {
    const answers = ['Admin User', 'admin@example.com'];
    const terminal = new EventEmitter();
    let closed = false;
    terminal.question = (question, options, callback) => {
      if (typeof options === 'function') {
        callback = options;
      }

      if (question === 'Password: ') {
        process.nextTick(() => terminal.emit('close'));
      } else {
        callback(answers.shift());
      }
    };
    terminal.close = () => { closed = true; };

    await assert.rejects(
      promptForCredentials({
        input: { isTTY: true },
        output: { isTTY: true },
        createInterface: () => terminal,
      }),
      /input was closed/
    );
    assert.equal(closed, true);
  });
});
