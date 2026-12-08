import { act, renderHook } from '@testing-library/react-native';
import React from 'react';

import { AuthProvider, useAuth } from '../AuthProvider';

jest.mock('@/src/lib/firebase', () => ({
  isFirebaseConfigured: () => true,
  firestore: {},
  getFirebaseAuth: () => ({}),
}));
let mockSignedIn: (u: object | null) => Promise<void> = async () => {};
jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: { credential: jest.fn() },
  onAuthStateChanged: (_auth: unknown, cb: (u: object | null) => Promise<void>) => {
    mockSignedIn = cb;
    return () => {};
  },
}));
let mockListenerFailed: (e: Error) => void = () => {};
let mockSnapshot: (snap: object) => void = () => {};
jest.mock('firebase/firestore', () => ({
  doc: () => ({}),
  getDoc: async () => ({ exists: () => true }),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  serverTimestamp: jest.fn(),
  onSnapshot: (_ref: unknown, next: (s: object) => void, error: (e: Error) => void) => {
    mockSnapshot = next;
    mockListenerFailed = error;
    return () => {};
  },
}));
// Ships ESM Jest doesn't transform: the same thing, plainly.
jest.mock('@nkzw/create-context-hook', () => {
  const R = jest.requireActual<typeof React>('react');
  return function createContextHook<T>(useValue: () => T) {
    const Context = R.createContext<T | undefined>(undefined);
    const Provider = ({ children }: { children: React.ReactNode }) => (
      <Context.Provider value={useValue()}>{children}</Context.Provider>
    );
    return [Provider, () => R.useContext(Context) as T];
  };
});
jest.mock('@/src/lib/firestore', () => ({ getFirestoreErrorMessage: String }));
jest.mock('react-native-google-auth', () => ({ GoogleAuth: { configure: jest.fn() } }));

const signIn = async () => {
  const hook = await renderHook(() => useAuth(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    ),
  });
  await act(() => mockSignedIn({ uid: 'u1', providerData: [] }));
  return hook.result;
};

let log: jest.SpyInstance;
beforeEach(() => {
  log = jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => log.mockRestore());

it('says the account couldn’t be loaded when its listener fails before loading it', async () => {
  const auth = await signIn();
  expect(auth.current.accountLoadFailed).toBe(false);
  await act(async () => mockListenerFailed(new Error('permission-denied')));
  expect(auth.current.accountLoadFailed).toBe(true);
  expect(auth.current.accountLoaded).toBe(false);
  expect(auth.current.isReady).toBe(true);
});

it('keeps a loaded account loaded when its listener fails later', async () => {
  const auth = await signIn();
  await act(async () => mockSnapshot({ exists: () => false }));
  expect(auth.current.accountLoaded).toBe(true);
  await act(async () => mockListenerFailed(new Error('unavailable')));
  expect(auth.current.accountLoadFailed).toBe(false);
  expect(auth.current.accountLoaded).toBe(true);
});
