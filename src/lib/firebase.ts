import { initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, initializeFirestore, type Firestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, type Functions } from "firebase/functions";
import { firebaseConfig, FUNCTIONS_REGION } from "./firebaseConfig";

/** True once real config values have been pasted into firebaseConfig.ts. */
export const firebaseReady = !firebaseConfig.apiKey.startsWith("PASTE");

// Local testing against the Firebase emulators: add ?emulator=1 to the page address once.
const useEmulator = (() => {
  try {
    if (new URLSearchParams(location.search).get("emulator") === "1") sessionStorage.setItem("aspen-emulator", "1");
    return sessionStorage.getItem("aspen-emulator") === "1";
  } catch {
    return false;
  }
})();

let app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;
let _fns: Functions | null = null;

function boot() {
  if (app) return;
  const cfg = firebaseReady || !useEmulator ? firebaseConfig : { ...firebaseConfig, apiKey: "demo-key", projectId: "demo-aspen" };
  app = initializeApp(cfg);
  _auth = getAuth(app);
  // Optional fields are often undefined in our objects; Firestore should just skip them.
  _db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  _fns = getFunctions(app, FUNCTIONS_REGION);
  if (useEmulator) {
    connectAuthEmulator(_auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(_db, "127.0.0.1", 8080);
    connectFunctionsEmulator(_fns, "127.0.0.1", 5001);
  }
}

export const canUseFirebase = firebaseReady || useEmulator;
export function auth() { boot(); return _auth!; }
export function db() { boot(); return _db!; }
export function fns() { boot(); return _fns!; }
