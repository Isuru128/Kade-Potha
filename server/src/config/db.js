import mongoose from 'mongoose';
import env from './env.js';

export const connectDB = async () => {
  if (!env.mongoUri) {
    throw new Error('MONGO_URI is not defined in environment variables');
  }

  const conn = await mongoose.connect(env.mongoUri);
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('MongoDB disconnected.');
  }
};

export const isDBConnected = () => mongoose.connection.readyState === 1;
