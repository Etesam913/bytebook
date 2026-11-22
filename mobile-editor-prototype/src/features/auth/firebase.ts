import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp } from 'firebase/app';
import { getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';

// The desktop's Identity Platform web credentials; public identifiers, not secrets.
const app = initializeApp({
  apiKey: 'AIzaSyByc7_lcJ6B4OxpywcfAToNW1B7d6TZ0II',
  authDomain: 'inner-radius-446219-f7.firebaseapp.com',
  projectId: 'inner-radius-446219-f7',
});

// AsyncStorage keeps the user signed in across launches.
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

// Same named database as DATABASE_ID in internal/cloudsync/remote.go.
export const db = initializeFirestore(app, {}, 'bytebook');
