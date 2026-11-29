import { useCallback, useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { useAuth } from '../context/AuthContext';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || '';
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || '';

export const isGoogleAuthConfigured = Boolean(
  WEB_CLIENT_ID || ANDROID_CLIENT_ID || IOS_CLIENT_ID
);

export const useGoogleSignIn = ({ onSuccess, onError } = {}) => {
  const { googleSignIn } = useAuth();
  const [loading, setLoading] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID || undefined,
    androidClientId: ANDROID_CLIENT_ID || undefined,
    iosClientId: IOS_CLIENT_ID || undefined,
    scopes: ['openid', 'profile', 'email'],
  });

  useEffect(() => {
    const handleResponse = async () => {
      if (!response) return;

      if (response.type === 'cancel' || response.type === 'dismiss') {
        setLoading(false);
        return;
      }

      if (response.type === 'error') {
        setLoading(false);
        onError?.(response.error?.message || 'Google Sign-In failed.');
        return;
      }

      if (response.type === 'success') {
        const idToken = response.authentication?.idToken || response.params?.id_token;
        const accessToken =
          response.authentication?.accessToken || response.params?.access_token;

        if (!idToken && !accessToken) {
          setLoading(false);
          onError?.('Google did not return an authentication token.');
          return;
        }

        try {
          setLoading(true);
          const result = await googleSignIn({ idToken, accessToken });
          onSuccess?.(result);
        } catch (err) {
          onError?.(err.message || 'Google authentication failed.');
        } finally {
          setLoading(false);
        }
      }
    };

    handleResponse();
  }, [response, googleSignIn, onSuccess, onError]);

  const signInWithGoogle = useCallback(async () => {
    if (!isGoogleAuthConfigured) {
      onError?.(
        'Google Sign-In is not configured yet. Add EXPO_PUBLIC_GOOGLE_*_CLIENT_ID keys in mobile/.env.'
      );
      return;
    }

    if (!request) {
      onError?.('Google Sign-In is still initializing. Please try again.');
      return;
    }

    try {
      setLoading(true);
      await promptAsync();
    } catch (err) {
      setLoading(false);
      onError?.(err.message || 'Could not open Google Sign-In.');
    }
  }, [promptAsync, request, onError]);

  return {
    signInWithGoogle,
    loading,
    disabled: loading || (isGoogleAuthConfigured && !request),
  };
};
