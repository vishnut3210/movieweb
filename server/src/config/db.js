const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;
let activeMode = 'disconnected';

async function connectDB({ overrideUri } = {}) {
  mongoose.set('strictQuery', true);

  const uri = overrideUri || env.mongoUri;
  if (overrideUri) {
    await mongoose.connect(overrideUri);
    activeMode = 'custom';
    return activeMode;
  }

  if (env.useMemoryDb) {
    return startMemoryDB();
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    activeMode = 'mongodb';
    console.log(`[db] Connected to MongoDB: ${mongoose.connection.name}`);
    return activeMode;
  } catch (err) {
    throw new Error(
      `Failed to connect to MongoDB (${uri}). Set a valid MONGODB_URI in server/.env, or set USE_MEMORY_DB=true for local development. Original error: ${err.message}`
    );
  }
}

async function startMemoryDB() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  if (!memoryServer) {
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'imovies' },
    });
  }
  const uri = memoryServer.getUri('imovies');
  await mongoose.connect(uri);
  activeMode = 'memory';
  console.log('[db] Running in-memory MongoDB (dev mode). Data resets on restart.');
  return activeMode;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  activeMode = 'disconnected';
}

function getDbMode() {
  return activeMode;
}

module.exports = { connectDB, disconnectDB, getDbMode };
