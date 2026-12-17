import { useCallback, useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { useAuth } from '../context/AuthContext';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || '';
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || '';

const isGoogleAuthConfigured = Boolean(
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
        onError?.('Google Sign-In could not be completed. Please try again.');
        return;
      }

      if (response.type === 'success') {
        const idToken = response.authentication?.idToken || response.params?.id_token;
        const accessToken =
          response.authentication?.accessToken || response.params?.access_token;

        if (!idToken && !accessToken) {
          setLoading(false);
          onError?.('Could not complete Google Sign-In. Please try again.');
          return;
        }

        try {
          setLoading(true);
          const result = await googleSignIn({ idToken, accessToken });
          onSuccess?.(result);
        } catch (err) {
          onError?.(err.message || 'Could not sign in with Google. Please try again.');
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
        'Google Sign-In is not available right now. Please sign in with your email or phone number.'
      );
      return;
    }

    if (!request) {
      onError?.('Google Sign-In is getting ready. Please tap again in a moment.');
      return;
    }

    try {
      setLoading(true);
      await promptAsync();
    } catch {
      setLoading(false);
      onError?.('Could not open Google Sign-In. Please check your internet and try again.');
    }
  }, [promptAsync, request, onError]);

  return {
    signInWithGoogle,
    loading,
    disabled: loading || (isGoogleAuthConfigured && !request),
  };
};
