import { initializeApp, getApps, App } from 'firebase-admin/app';
import { cert } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { getAuth, Auth } from 'firebase-admin/auth';

// Vérifier si l'application admin est déjà initialisée
let adminApp: App;
let adminDb: Firestore;
let adminAuth: Auth;

try {
  adminApp = getApps()[0] || initializeApp({
    credential: cert({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\\\n/g, '\n'),
    } as any),
    databaseURL: `https://${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.firebaseio.com`
  });
  
  adminDb = getFirestore(adminApp);
  adminAuth = getAuth(adminApp);
  
  console.log('Firebase Admin initialisé avec succès');
} catch (error) {
  console.error('Erreur lors de l\'initialisation de Firebase Admin:', error);
  // Créer des objets vides pour éviter les erreurs
  adminApp = {} as App;
  adminDb = {} as Firestore;
  adminAuth = {} as Auth;
}

export { adminDb, adminAuth };

export function initializeFirebaseAdmin(): App {
  return adminApp;
}
