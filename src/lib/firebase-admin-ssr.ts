// Using require to avoid TypeScript module resolution issues
const admin = require('firebase-admin');

// Type for client document
type ClientDoc = {
  id: string;
  // Add other client properties as needed
};

// Initialize Firebase Admin
let db: any = null;

// Function to safely get client IDs from Firestore
export async function getClientIds(): Promise<{id: string}[]> {
  try {
    // Initialize Firebase Admin if not already initialized
    if (admin.apps.length === 0) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '{}');
      
      if (!serviceAccount.project_id) {
        console.warn('Firebase service account not properly configured');
        return [];
      }
      
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: serviceAccount.project_id,
          clientEmail: serviceAccount.client_email,
          privateKey: serviceAccount.private_key.replace(/\\\\n/g, '\\n')
        })
      });
    }
    
    if (!db) {
      db = admin.firestore();
    }
    
    const clientsSnapshot = await db.collection('clients').get();
    
    if (clientsSnapshot.empty) {
      console.log('No client documents found');
      return [];
    }
    
    return clientsSnapshot.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error('Error in getClientIds:', error);
    return [];
  }
}
