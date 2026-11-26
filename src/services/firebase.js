import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCF4WANTHGFrwrfl35vti5wJvzFfWA1sAY",
  authDomain: "trazo-matafuegos.firebaseapp.com",
  projectId: "trazo-matafuegos",
  storageBucket: "trazo-matafuegos.firebasestorage.app",
  messagingSenderId: "909345151706",
  appId: "1:909345151706:web:246f0af8437622cc01a3e3"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Instancia secundaria para crear usuarios desde MasterPanel sin cerrar tu sesión de superadmin
const secondaryApp = getApps().some(a => a.name === "Secondary")
  ? getApp("Secondary")
  : initializeApp(firebaseConfig, "Secondary");

export const db = getFirestore(app);
export const auth = getAuth(app);
export const secondaryAuth = getAuth(secondaryApp);
export const googleProvider = new GoogleAuthProvider();
export const storage = getStorage(app);