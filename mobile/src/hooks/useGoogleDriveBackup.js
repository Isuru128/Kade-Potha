import { useCallback, useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { useAuth } from '../context/AuthContext';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || '';
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || '';

const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

const isGoogleDriveConfigured = Boolean(
  WEB_CLIENT_ID || ANDROID_CLIENT_ID || IOS_CLIENT_ID
);

export const useGoogleDriveBackup = ({ onSuccess, onError } = {}) => {
  const { user, connectGoogleDrive } = useAuth();
  const [loading, setLoading] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID || undefined,
    androidClientId: ANDROID_CLIENT_ID || undefined,
    iosClientId: IOS_CLIENT_ID || undefined,
    scopes: ['openid', 'profile', 'email', DRIVE_FILE_SCOPE],
    extraParams: {
      prompt: 'consent',
      ...(user?.email ? { login_hint: user.email } : {}),
    },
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
        onError?.('Google Drive permission was not completed. Please try again.');
        return;
      }

      if (response.type === 'success') {
        const accessToken =
          response.authentication?.accessToken || response.params?.access_token;
        const code = response.params?.code;

        if (!accessToken && !code) {
          setLoading(false);
          onError?.('Could not connect Google Drive backup. Please try again.');
          return;
        }

        try {
          setLoading(true);
          const result = await connectGoogleDrive({
            ...(accessToken ? { accessToken } : {}),
            ...(code ? { code, redirectUri: request?.redirectUri } : {}),
          });
          onSuccess?.(result);
        } catch (err) {
          onError?.(err.message || 'Could not connect Google Drive backup. Please try again.');
        } finally {
          setLoading(false);
        }
      }
    };

    handleResponse();
  }, [response, request?.redirectUri, connectGoogleDrive, onSuccess, onError]);

  const requestDrivePermission = useCallback(async () => {
    if (!isGoogleDriveConfigured) {
      onError?.(
        'Google Drive backup is not available right now. Please try again later.'
      );
      return;
    }

    if (!request) {
      onError?.('Google Drive backup is getting ready. Please tap again in a moment.');
      return;
    }

    try {
      setLoading(true);
      await promptAsync();
    } catch {
      setLoading(false);
      onError?.('Could not open Google Drive sign-in. Please check your internet and try again.');
    }
  }, [promptAsync, request, onError]);

  return {
    requestDrivePermission,
    loading,
    disabled: loading || (isGoogleDriveConfigured && !request),
  };
};
