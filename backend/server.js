const { connectDB, disconnectDB } = require('./config/db');
const { validateJwtConfig } = require('./config/auth');
const app = require('./app');

const port = process.env.PORT || 5000;

async function startServer() {
  validateJwtConfig();
  await connectDB();

  const server = app.listen(port);

  try {
    await new Promise((resolve, reject) => {
      const onListening = () => {
        server.removeListener('error', onError);
        resolve();
      };
      const onError = (error) => {
        server.removeListener('listening', onListening);
        reject(error);
      };

      server.once('listening', onListening);
      server.once('error', onError);
    });
  } catch (error) {
    await disconnectDB();
    throw error;
  }

  console.log(`MarketPulse API listening on port ${port}`);

  let isShuttingDown = false;
  const shutdown = (signal) => {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;
    console.log(`Received ${signal}; shutting down.`);

    server.close(async (error) => {
      if (error) {
        console.error('Failed to close the HTTP server:', error.message);
        process.exitCode = 1;
      }

      try {
        await disconnectDB();
        console.log('MongoDB connection closed.');
      } catch (disconnectError) {
        console.error('Failed to close the MongoDB connection:', disconnectError.message);
        process.exitCode = 1;
      }
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

startServer().catch(async (error) => {
  console.error('Failed to start MarketPulse API:', error.message);

  try {
    await disconnectDB();
  } catch (disconnectError) {
    console.error('Failed to close the MongoDB connection:', disconnectError.message);
  }

  process.exitCode = 1;
});
