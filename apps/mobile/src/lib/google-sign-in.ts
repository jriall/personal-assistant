import { UserError } from '@personal-assistant/shared';
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isErrorWithCode,
  isSuccessResponse,
} from 'react-native-nitro-google-signin';

// The only file that may import this library, so that it is easy to replace.

/**
 * Shows Android's Google account picker, which does not need a browser. Returns
 * an ID token for the API, which accepts each one only once.
 */
export async function requestIdToken(): Promise<string> {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
  if (!webClientId) throw new Error('EXPO_PUBLIC_GOOGLE_CLIENT_ID is not set');
  try {
    // Without a nonce here, the library makes a new random one for each request.
    GoogleOneTapSignIn.configure({ webClientId });
    await GoogleOneTapSignIn.checkPlayServices();
    // Unlike the library's other methods, this always shows the picker and
    // allows an account to be added.
    const response = await GoogleOneTapSignIn.presentExplicitSignIn();
    if (isSuccessResponse(response)) {
      await forgetAccount();
      return response.data.idToken;
    }
    if (isCancelledResponse(response)) {
      throw new UserError('Google sign-in was cancelled. Please try again.');
    }
    throw new UserError('There is no Google account on this phone.');
  } catch (error) {
    // Usually a mistake in the Google Cloud settings. Contains no tokens.
    if (isErrorWithCode(error)) {
      console.warn(`Google sign-in failed: ${error.code}: ${error.message}`);
    }
    throw error;
  }
}

/** The library saves the ID token, which is not needed after signing in. */
async function forgetAccount() {
  try {
    await GoogleOneTapSignIn.signOut();
  } catch {
    // Signing in still worked, and the saved token is encrypted and short-lived.
  }
}
