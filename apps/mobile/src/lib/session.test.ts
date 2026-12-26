import type * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store', () => ({
  getItem: jest.fn(() => null),
  setItem: jest.fn(),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

/** The saved token is read when the module loads, so load it again each time. */
function startApp(prepare: (store: jest.Mocked<typeof SecureStore>) => void) {
  jest.resetModules();
  const store =
    jest.requireMock<jest.Mocked<typeof SecureStore>>('expo-secure-store');
  prepare(store);
  return {
    store,
    session: jest.requireActual<typeof import('./session')>('./session'),
  };
}

it('stays signed in after a restart', () => {
  const { session } = startApp((store) =>
    store.getItem.mockReturnValue('saved'),
  );
  expect(session.getSessionToken()).toBe('saved');
});

it('starts signed out if the saved token cannot be read', () => {
  const { session } = startApp((store) =>
    store.getItem.mockImplementation(() => {
      throw new Error('Could not decrypt');
    }),
  );
  expect(session.getSessionToken()).toBeNull();
});

it('saves the token, and removes it when the session ends', () => {
  const { store, session } = startApp((store) =>
    store.getItem.mockReturnValue(null),
  );
  session.startSession('new');
  expect(session.getSessionToken()).toBe('new');
  expect(store.setItem).toHaveBeenCalledWith('session-token', 'new');

  session.endSession();
  expect(session.getSessionToken()).toBeNull();
  expect(store.deleteItemAsync).toHaveBeenCalledWith('session-token');
});

it('stays signed out if the token cannot be saved', () => {
  const { session } = startApp((store) =>
    store.setItem.mockImplementationOnce(() => {
      throw new Error('Storage is full');
    }),
  );
  expect(() => session.startSession('new')).toThrow('Storage is full');
  expect(session.getSessionToken()).toBeNull();
});
