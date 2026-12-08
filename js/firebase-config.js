import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

export const OWNER_EMAILS = [
  "govindsh.dev@gmail.com"
];

const firebaseConfig = {
  apiKey: "AIzaSyAJDHC-4bmmXnXAj9ZCRDHR3zoqMRNqAcc",
  authDomain: "govindkr-dev.firebaseapp.com",
  projectId: "govindkr-dev",
  storageBucket: "govindkr-dev.firebasestorage.app",
  messagingSenderId: "1066975255994",
  appId: "1:1066975255994:web:91f442faf6aff7ac839183"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
