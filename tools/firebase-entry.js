/* The parts of Firebase this site uses, behind a few plain functions. Built into vendor/firebase.js, see README. */
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, browserPopupRedirectResolver, connectAuthEmulator, onAuthStateChanged, GoogleAuthProvider, EmailAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, signOut, reauthenticateWithPopup, reauthenticateWithCredential, deleteUser, reload } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, collection, doc, setDoc, deleteDoc, onSnapshot, getDocsFromServer, writeBatch } from 'firebase/firestore';

window.FIRE = function start(config, emulator) {
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  if (emulator) connectAuthEmulator(auth, emulator, { disableWarnings: true });
  const db = initializeFirestore(app, { localCache: memoryLocalCache(), ignoreUndefinedProperties: true });
  const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
  const plain = u => u && { id: u.uid, email: u.email || '', name: u.displayName || '', checked: u.emailVerified, ways: u.providerData.map(p => p.providerId) };
  const col = id => collection(db, 'users', id, 'saved');
  return {
    onUser: f => onAuthStateChanged(auth, u => f(plain(u))),
    google: () => signInWithPopup(auth, google()).then(r => plain(r.user)),
    signUp: async (email, word) => { const r = await createUserWithEmailAndPassword(auth, email, word); sendEmailVerification(r.user).catch(() => {}); return plain(r.user); },
    signIn: (email, word) => signInWithEmailAndPassword(auth, email, word).then(r => plain(r.user)),
    reset: email => sendPasswordResetEmail(auth, email),
    verify: () => sendEmailVerification(auth.currentUser),
    again: async () => { await reload(auth.currentUser); return plain(auth.currentUser); },
    signOut: () => signOut(auth),
    /* a note signed by Firebase that says who is logged in. Our own server asks for it, see reader.js */
    pass: () => auth.currentUser.getIdToken(),
    /* asks who it is once more, which Firebase wants before an account may be deleted */
    prove: word => (word == null ? reauthenticateWithPopup(auth.currentUser, google()) : reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, word))),
    wipe: async () => {
      const all = (await getDocsFromServer(col(auth.currentUser.uid))).docs;
      for (let i = 0; i < all.length; i += 400) { const b = writeBatch(db); all.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
    },
    erase: () => deleteUser(auth.currentUser),
    /* the saved recipes of one user, in the form app.js expects */
    store: id => ({
      doc: k => ({ set: o => setDoc(doc(col(id), k), o), delete: () => deleteDoc(doc(col(id), k)) }),
      onSnapshot: (f, no) => onSnapshot(col(id), { includeMetadataChanges: true }, f, no),
    }),
  };
};
