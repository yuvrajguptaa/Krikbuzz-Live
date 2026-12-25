import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let supportsTransactions = false;

export async function connectDatabase(uri = env.MONGO_URI) {
  mongoose.set('strictQuery', true);
  mongoose.set('sanitizeFilter', false);

  await mongoose.connect(uri, {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });

  // Detect whether MongoDB topology supports multi-document transactions (replica set / mongos)
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  logger.info(
    {
      dbName: mongoose.connection.name,
      supportsTransactions,
    },
    'Connected to MongoDB'
  );

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}

export function canUseTransactions() {
  return supportsTransactions;
}

/**
 * Executes fn inside a MongoDB transaction when connected to a replica set / mongos,
 * otherwise runs fn directly relying on atomic single-document operations & unique indexes.
 */
export async function withTransaction(fn) {
  if (!supportsTransactions) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
