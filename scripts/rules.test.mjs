// Security rules tests, against the Firestore and Storage emulators.
// Run with: pnpm test:rules (starts the emulators, runs this, stops them).
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT = 'demo-recurr-rules';
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
});
after(() => env?.cleanup());

const userDoc = (uid, as = uid) => doc(env.authenticatedContext(as).firestore(), 'users', uid);
const seed = (data) =>
  env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users', 'alice'), data));

describe('users/{uid}: Premium', () => {
  beforeEach(() => env.clearFirestore());

  it('lets a new user create their document as free, never as Premium', async () => {
    await assertSucceeds(setDoc(userDoc('alice'), { isPremium: false, settings: {} }));
    await env.clearFirestore();
    await assertFails(setDoc(userDoc('alice'), { isPremium: true }));
    await assertFails(setDoc(userDoc('alice'), { premiumPurchase: { orderId: 'x' } }));
    await assertFails(setDoc(userDoc('alice'), { premiumUpdatedAt: serverTimestamp() }));
  });

  it('lets a user change their settings and profile', async () => {
    await seed({ isPremium: false, settings: { currency: 'USD' } });
    await assertSucceeds(updateDoc(userDoc('alice'), { 'settings.currency': 'EUR' }));
    await assertSucceeds(updateDoc(userDoc('alice'), { displayName: 'Alice' }));
  });

  it('never lets a user switch Premium on or forge a purchase', async () => {
    await seed({ isPremium: false, settings: {} });
    await assertFails(updateDoc(userDoc('alice'), { isPremium: true }));
    await assertFails(
      updateDoc(userDoc('alice'), { isPremium: true, premiumUpdatedAt: serverTimestamp() })
    );
    await assertFails(updateDoc(userDoc('alice'), { premiumPurchase: { orderId: 'x' } }));
    await assertFails(updateDoc(userDoc('alice'), { premiumUpdatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(userDoc('alice'), { isPremium: false, premiumUpdatedAt: serverTimestamp() })
    );
    // Nor by replacing the whole document.
    await assertFails(setDoc(userDoc('alice'), { isPremium: true, settings: {} }));
  });

  it('keeps a Premium user Premium while they change settings, and lets them switch it off', async () => {
    await seed({ isPremium: true, premiumPurchase: { orderId: 'x' }, settings: {} });
    await assertSucceeds(updateDoc(userDoc('alice'), { 'settings.currency': 'EUR' }));
    await assertFails(updateDoc(userDoc('alice'), { premiumPurchase: { orderId: 'y' } }));
    await assertSucceeds(
      updateDoc(userDoc('alice'), { isPremium: false, premiumUpdatedAt: serverTimestamp() })
    );
  });

  it('keeps other users out, and the document can’t be deleted by the app', async () => {
    await seed({ isPremium: false });
    await assertFails(getDoc(userDoc('alice', 'bob')));
    await assertFails(updateDoc(userDoc('alice', 'bob'), { displayName: 'x' }));
    await assertFails(deleteDoc(userDoc('alice')));
    await assertSucceeds(getDoc(userDoc('alice')));
  });

  it('still lets a user manage their subcollections', async () => {
    const sub = doc(env.authenticatedContext('alice').firestore(), 'users/alice/attachments/a');
    await assertSucceeds(setDoc(sub, { subscriptionId: 's1' }));
    await assertFails(
      getDoc(doc(env.authenticatedContext('bob').firestore(), 'users/alice/attachments/a'))
    );
  });
});

describe('storage: users/{uid}/attachments', () => {
  const file = (as, path) => env.authenticatedContext(as).storage().ref(path);
  const bytes = (n) => new Uint8Array(n);
  const PATH = 'users/alice/attachments/a.jpg';

  const setPremium = (uid, isPremium) =>
    env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'users', uid), { isPremium })
    );

  // The emulator's files aren't reliably cleared between tests, so each test
  // that keeps a file uses its own name.
  beforeEach(async () => {
    await env.clearStorage();
    await env.clearFirestore();
    await setPremium('alice', true);
  });

  it('lets a user upload a JPEG or PDF to their own folder, and read and delete it', async () => {
    await assertSucceeds(file('alice', PATH).put(bytes(10), { contentType: 'image/jpeg' }));
    await assertSucceeds(
      file('alice', 'users/alice/attachments/b.pdf').put(bytes(10), {
        contentType: 'application/pdf',
      })
    );
    await assertSucceeds(file('alice', PATH).getMetadata());
    await assertSucceeds(file('alice', PATH).delete());
  });

  it('refuses other users', async () => {
    await assertFails(file('bob', PATH).put(bytes(10), { contentType: 'image/jpeg' }));
  });

  it('refuses other file types', async () => {
    await assertFails(file('alice', PATH).put(bytes(10), { contentType: 'text/html' }));
  });

  it('refuses files over 10 MB', async () => {
    await assertFails(
      file('alice', PATH).put(bytes(10 * 1024 * 1024 + 1), { contentType: 'image/jpeg' })
    );
  });

  it('refuses overwriting a file, and others reading or deleting it', async () => {
    const path = 'users/alice/attachments/once.jpg';
    await assertSucceeds(file('alice', path).put(bytes(10), { contentType: 'image/jpeg' }));
    await assertFails(file('alice', path).put(bytes(20), { contentType: 'image/jpeg' }));
    await assertFails(file('bob', path).getMetadata());
    await assertFails(file('bob', path).delete());
  });

  it('needs Premium to add files, but not to read or delete them', async () => {
    const kept = 'users/alice/attachments/kept.jpg';
    await assertSucceeds(file('alice', kept).put(bytes(10), { contentType: 'image/jpeg' }));
    await setPremium('carol', false);
    await assertFails(
      file('carol', 'users/carol/attachments/c.jpg').put(bytes(10), { contentType: 'image/jpeg' })
    );
    // No user document at all.
    await assertFails(
      file('dave', 'users/dave/attachments/d.jpg').put(bytes(10), { contentType: 'image/jpeg' })
    );
    // Premium ends: no new files, but the ones kept are still theirs.
    await setPremium('alice', false);
    await assertFails(
      file('alice', 'users/alice/attachments/new.jpg').put(bytes(10), { contentType: 'image/jpeg' })
    );
    await assertSucceeds(file('alice', kept).getMetadata());
    await assertSucceeds(file('alice', kept).delete());
  });

  it('keeps everything outside the attachments folder closed', async () => {
    await assertFails(
      file('alice', 'users/alice/other.jpg').put(bytes(10), { contentType: 'image/jpeg' })
    );
  });
});
