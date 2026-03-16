import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: 'AIzaSyBTd3CxoGYvjJCKkTyDqf1IBk8mZbUCox8',
    authDomain: 'kapogian-farm-oracle.firebaseapp.com',
    projectId: 'kapogian-farm-oracle',
    storageBucket: 'kapogian-farm-oracle.firebasestorage.app',
    messagingSenderId: '446095553375',
    appId: '1:446095553375:web:7ea87ca25336ff9f72fcea',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app);
