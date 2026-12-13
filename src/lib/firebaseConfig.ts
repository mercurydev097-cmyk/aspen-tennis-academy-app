/**
 * Firebase web config for the Aspen project.
 * Paste the values from Firebase console > Project settings > Your apps > Config.
 * These values are not secret: they identify the project, and Firestore security rules protect the data.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyC3f6CL87AV8ZswuzMB6AY3bEgayEwb_iI",
  authDomain: "aspen-tennis-academy.firebaseapp.com",
  projectId: "aspen-tennis-academy",
  storageBucket: "aspen-tennis-academy.firebasestorage.app",
  messagingSenderId: "1031626570318",
  appId: "1:1031626570318:web:258cf27463139f490e611f",
  measurementId: "G-1H17G3GGPT",
};

/** Cloud Functions region. Must match functions/src/index.ts. */
export const FUNCTIONS_REGION = "us-central1";
