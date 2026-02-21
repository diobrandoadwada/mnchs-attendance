import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDLDpesx5LkNq-vYcKXJeQSjjfaI89uQno",
  authDomain: "mnchs-attendance.firebaseapp.com",
  projectId: "mnchs-attendance",
  storageBucket: "mnchs-attendance.firebasestorage.app",
  messagingSenderId: "1081451360483",
  appId: "1:1081451360483:web:ce3a01e887276adfc295d6"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);