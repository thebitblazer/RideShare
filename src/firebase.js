import { initializeApp } from "firebase/app";
import {
  initializeAuth, connectAuthEmulator, GoogleAuthProvider, browserLocalPersistence,
  indexedDBLocalPersistence, browserPopupRedirectResolver,
  signInWithPopup, signOut, onAuthStateChanged
} from "firebase/auth";
import {
  getFirestore, connectFirestoreEmulator, collection, doc, getDocFromServer,
  onSnapshot, runTransaction, Timestamp
} from "firebase/firestore";
import { transition } from "./rides";

const local = process.env.NODE_ENV === "development" && process.env.REACT_APP_EMULATORS === "true";
const config = local ? {
  projectId: "demo-rideshare", apiKey: "demo-key", authDomain: "demo-rideshare.firebaseapp.com", appId: "demo"
} : {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID
};

let auth, db;
export function observeUser(callback, fail) {
  if (![config.apiKey, config.authDomain, config.projectId, config.appId].every(Boolean)) {
    fail(new Error("Add Firebase web settings to .env.local and restart the app."));
    return;
  }
  if (!auth) {
    const app = initializeApp(config);
    // Configure persistence before restoring the session so a click can open Google immediately.
    auth = initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver
    });
    db = getFirestore(app);
    if (local) {
      connectAuthEmulator(auth, "http://127.0.0.1:9099");
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }
  }
  return onAuthStateChanged(auth, callback, fail);
}

export function login() {
  return signInWithPopup(auth, new GoogleAuthProvider());
}
export const logout = () => signOut(auth);
const rides = () => collection(db, "scheduledRides");
const contact = id => doc(db, "contacts", id);

export function watchRides(update, fail) {
  return onSnapshot(rides(), { includeMetadataChanges: true }, snap => {
    const list = snap.docs.flatMap(d => {
      const data = d.data();
      if (!(data.departure instanceof Timestamp) ||
          ![data.from, data.to, data.name, data.driver].every(value => typeof value === "string" && value.trim()) ||
          !Array.isArray(data.joined) || !Array.isArray(data.left) ||
          !Number.isInteger(data.capacity) || !Number.isInteger(data.price) ||
          typeof data.cancelled !== "boolean") return [];
      return [{ ...data, id: d.id, departure: data.departure.toMillis() }];
    });
    update(list,
      snap.metadata.fromCache, snap.metadata.hasPendingWrites);
  }, fail);
}

export async function publish({ phone, departure, ...fields }, user) {
  const ref = doc(rides());
  return runTransaction(db, async tx => {
    if ((await tx.get(ref)).exists()) throw new Error("Ride already exists.");
    tx.set(ref, { ...fields,
      departure: Timestamp.fromMillis(departure),
      driver: user.uid,
      name: user.displayName,
      joined: [],
      left: [],
      cancelled: false });
    tx.set(contact(ref.id), { phone });
  });
}

export function changeRide(id, action, uid) {
  const ref = doc(rides(), id);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("This ride was deleted.");
    const data = snap.data();
    const patch = transition({ ...data, departure: data.departure.toMillis() }, action, uid);
    if (action === "delete") {
      const phone = await tx.get(contact(id));
      if (phone.exists()) tx.delete(contact(id));
      tx.delete(ref);
    } else tx.update(ref, patch);
  });
}
export async function getPhone(id) {
  const phone = (await getDocFromServer(contact(id))).data()?.phone;
  if (!phone) throw new Error("The driver’s number is unavailable.");
  return phone;
}
