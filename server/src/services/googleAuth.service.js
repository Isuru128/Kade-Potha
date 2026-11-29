import { OAuth2Client } from 'google-auth-library';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const getOAuthClient = () => {
  const { webClientId, clientSecret, clientIds } = env.google;
  if (clientIds.length === 0) {
    throw new ApiError(500, 'Google OAuth client IDs are not configured on the server');
  }
  return new OAuth2Client(webClientId || clientIds[0], clientSecret || undefined);
};

const verifyGoogleIdToken = async (idToken) => {
  const client = getOAuthClient();

  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.google.clientIds,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      throw new ApiError(401, 'Invalid Google ID token payload');
    }

    if (payload.email_verified === false) {
      throw new ApiError(401, 'Google account email is not verified');
    }

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name || payload.email.split('@')[0],
      avatar: payload.picture || '',
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, 'Failed to verify Google ID token');
  }
};

const verifyGoogleAccessToken = async (accessToken) => {
  const client = getOAuthClient();

  try {
    const tokenInfo = await client.getTokenInfo(accessToken);
    if (tokenInfo.aud && !env.google.clientIds.includes(tokenInfo.aud)) {
      throw new ApiError(401, 'Google access token audience mismatch');
    }

    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      throw new ApiError(401, 'Failed to fetch Google user profile');
    }

    const profile = await response.json();
    if (!profile.sub || !profile.email) {
      throw new ApiError(401, 'Incomplete Google profile data');
    }

    if (profile.email_verified === false) {
      throw new ApiError(401, 'Google account email is not verified');
    }

    return {
      googleId: profile.sub,
      email: profile.email.toLowerCase(),
      name: profile.name || profile.email.split('@')[0],
      avatar: profile.picture || '',
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, 'Failed to verify Google access token');
  }
};

export const verifyGoogleCredentials = async ({ idToken, accessToken }) => {
  if (idToken) {
    return verifyGoogleIdToken(idToken);
  }
  if (accessToken) {
    return verifyGoogleAccessToken(accessToken);
  }
  throw new ApiError(400, 'Google idToken or accessToken is required');
};
