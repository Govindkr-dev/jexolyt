/* ============================================================
   firebase-bridge.js
   This file's only job is to load the Firebase SDK (ES module)
   and the existing project config from /js/firebase-config.js,
   then expose everything CodeChat needs on window.firebase.

   app2.js stays a normal (non-module) script so every existing
   onclick="..." handler in chat.html keeps working unchanged —
   it just calls firebase.xxx() through this bridge instead of
   using the old localStorage demo data.
   ============================================================ */

import { auth, db } from '../js/firebase-config.js';

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  deleteUser,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  getDocs,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

window.firebase = {
  auth,
  db,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  deleteUser,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  getDocs,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
};

window.dispatchEvent(new Event('firebase-ready'));
