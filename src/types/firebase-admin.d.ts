// Déclarations de types pour firebase-admin
declare module 'firebase-admin' {
  export * from 'firebase-admin/app';
  export * from 'firebase-admin/auth';
  export * from 'firebase-admin/firestore';
}

declare module 'firebase-admin/app' {
  import { App as FirebaseApp } from 'firebase/app';
  
  export interface App {
    // Ajoutez ici les méthodes et propriétés spécifiques à firebase-admin/app
  }
  
  export function initializeApp(options?: any, name?: string): App;
  export function getApp(name?: string): App;
  export function getApps(): App[];
  export function deleteApp(app: App): Promise<void>;
}

declare module 'firebase-admin/auth' {
  export interface UserRecord {
    uid: string;
    email?: string;
    emailVerified: boolean;
    displayName?: string;
    photoURL?: string;
    disabled: boolean;
    metadata: {
      creationTime?: string;
      lastSignInTime?: string;
    };
    providerData: Array<{
      uid: string;
      displayName?: string;
      email?: string;
      photoURL?: string;
      providerId: string;
    }>;
  }

  export interface Auth {
    getUser(uid: string): Promise<UserRecord>;
    getUserByEmail(email: string): Promise<UserRecord>;
    createUser(properties: any): Promise<UserRecord>;
    updateUser(uid: string, properties: any): Promise<UserRecord>;
    deleteUser(uid: string): Promise<void>;
    verifyIdToken(idToken: string, checkRevoked?: boolean): Promise<{
      uid: string;
      [key: string]: any;
    }>;
  }

  export function getAuth(app?: any): Auth;
}

declare module 'firebase-admin/firestore' {
  import { Firestore as FirebaseFirestore } from 'firebase/firestore';
  
  export interface Firestore extends FirebaseFirestore {
    // Ajoutez ici les méthodes et propriétés spécifiques à firebase-admin/firestore
  }
  
  export function getFirestore(app?: any): Firestore;
}
