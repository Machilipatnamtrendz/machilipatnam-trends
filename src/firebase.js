import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB_9pzRwyk-Gn2dilKaGIY4eUkeke6RVoY",
  authDomain: "machilipatnam-trends.firebaseapp.com",
  projectId: "machilipatnam-trends",
  storageBucket: "machilipatnam-trends.firebasestorage.app",
  messagingSenderId: "980798312356",
  appId: "1:980798312356:web:bdc0c9e49d889b57ec7b31"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
