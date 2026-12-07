const mongoose = require('mongoose');
require('dotenv').config();

/**
 * Connect to MongoDB using the MONGODB_URI environment variable.
 * @param {string} [uri] Optional connection URI override (primarily for testing).
 * @returns {Promise<mongoose.Connection>} Active Mongoose connection.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri || !uri.trim()) {
    throw new Error('MONGODB_URI environment variable is required to connect to MongoDB.');
  }

  const conn = await mongoose.connect(uri);
  return conn.connection;
}

/**
 * Gracefully close the active Mongoose MongoDB connection.
 * @returns {Promise<void>}
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};
