import dotenv from 'dotenv';

dotenv.config();

const googleWebClientId = process.env.GOOGLE_WEB_CLIENT_ID?.trim() || '';
const googleAndroidClientId = process.env.GOOGLE_ANDROID_CLIENT_ID?.trim() || '';
const googleIosClientId = process.env.GOOGLE_IOS_CLIENT_ID?.trim() || '';
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || '';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  mongoUri: process.env.MONGO_URI?.trim() || '',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  google: {
    webClientId: googleWebClientId,
    androidClientId: googleAndroidClientId,
    iosClientId: googleIosClientId,
    clientSecret: googleClientSecret,
    clientIds: [googleWebClientId, googleAndroidClientId, googleIosClientId].filter(Boolean),
  },
};

export default env;
