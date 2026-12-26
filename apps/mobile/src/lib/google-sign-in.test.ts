import { GoogleOneTapSignIn } from 'react-native-nitro-google-signin';
import { requestIdToken } from './google-sign-in';

jest.mock('react-native-nitro-google-signin', () => ({
  GoogleOneTapSignIn: {
    configure: jest.fn(),
    checkPlayServices: jest.fn(),
    presentExplicitSignIn: jest.fn(),
    signOut: jest.fn(),
  },
  isSuccessResponse: (response: { type: string }) =>
    response.type === 'success',
  isCancelledResponse: (response: { type: string }) =>
    response.type === 'cancelled',
  isErrorWithCode: (error: object) => 'code' in error,
}));
const google = jest.mocked(GoogleOneTapSignIn);
const success = { type: 'success', data: { idToken: 'id-token' } } as Awaited<
  ReturnType<typeof google.presentExplicitSignIn>
>;

beforeEach(() => {
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = 'web-client';
});

it("asks for a token for the API's client, then makes the library forget it", async () => {
  google.presentExplicitSignIn.mockResolvedValue(success);
  expect(await requestIdToken()).toBe('id-token');
  // A nonce here would be used for every request.
  expect(google.configure).toHaveBeenCalledWith({ webClientId: 'web-client' });
  expect(google.signOut).toHaveBeenCalled();
});

it('still signs in if the library cannot forget the token', async () => {
  google.presentExplicitSignIn.mockResolvedValue(success);
  google.signOut.mockRejectedValueOnce(new Error('Sign out failed'));
  expect(await requestIdToken()).toBe('id-token');
});

it.each([
  ['cancelled', 'was cancelled'],
  ['noSavedCredentialFound', 'no Google account'],
] as const)('explains a response of %s', async (type, message) => {
  google.presentExplicitSignIn.mockResolvedValue({ type, data: null });
  await expect(requestIdToken()).rejects.toThrow(message);
});

it("logs the library's error code, which explains mistakes in the settings", async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation();
  const error = Object.assign(new Error('Check SHA-1'), {
    code: 'DEVELOPER_ERROR',
  });
  google.presentExplicitSignIn.mockRejectedValue(error);
  await expect(requestIdToken()).rejects.toBe(error);
  expect(warn).toHaveBeenCalledWith(
    'Google sign-in failed: DEVELOPER_ERROR: Check SHA-1',
  );
});
