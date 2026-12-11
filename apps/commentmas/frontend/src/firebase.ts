import {initializeApp} from 'firebase/app';
import {browserLocalPersistence,getAuth,setPersistence} from 'firebase/auth';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseEnabled = import.meta.env.VITE_LOCAL_MODE!=='true'&&Boolean(config.apiKey && config.projectId && config.appId && config.authDomain);
export const auth = firebaseEnabled ? getAuth(initializeApp(config)) : null;
export const firebaseProjectId=config.projectId;
let starting: Promise<void> | null = null;
export function startSession() {
  if (!auth) return Promise.resolve();
  const instance = auth;
  if (!starting) starting = setPersistence(instance,browserLocalPersistence).then(()=>instance.authStateReady()).catch(error => {starting = null; throw error;});
  return starting;
}
