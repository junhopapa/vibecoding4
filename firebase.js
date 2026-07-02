import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js';
import { getAnalytics } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-analytics.js';
import { getDatabase } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCe5pjllMJgAy6LP6WA5-WdLd-gvYM-nCs',
  authDomain: 'vibecoding4-28f53.firebaseapp.com',
  projectId: 'vibecoding4-28f53',
  storageBucket: 'vibecoding4-28f53.firebasestorage.app',
  messagingSenderId: '1093626787040',
  appId: '1:1093626787040:web:7b7b26c028d68a74c1cc85',
  measurementId: 'G-LNEGGE66NY',
  databaseURL: 'https://vibecoding4-28f53-default-rtdb.firebaseio.com/',
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = getDatabase(app);

export { app, analytics, db };
