import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  query, 
  where, 
  getDocs, 
  getDoc,
  addDoc, 
  updateDoc, 
  doc, 
  deleteDoc,
  serverTimestamp,
  Timestamp,
  DocumentData,
  QueryDocumentSnapshot,
  DocumentSnapshot
} from 'firebase/firestore';

// Types
import { Prestation } from '@/types';

export type FicheClient = {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  dateNaissance: string;
  note: string;
  userId: string;
  prestations: Prestation[];
  createdAt: string;
  updatedAt: string;
};

type BonCadeau = {
  id: string;
  code: string;
  type: 'valeur' | 'prestation';
  montant: number;
  prestation: string;
  clientNom: string;
  clientPrenom: string;
  dateEmission: string; // Format: ISO string
  dateExpiration: string; // Format: YYYY-MM-DD
  utilise: boolean;
  dateUtilisation: string | null; // Format: ISO string ou null si non utilisé
  prestationUtilisee: {
    id: string;
    date: string; // Format: YYYY-MM-DD
    nom: string;
    prix: number;
  } | null;
  notes: string;
  userId: string;
  montantRestant?: number;
  createdAt: string;
  updatedAt: string;
};

// Configuration Firebase
const firebaseConfig = {
  apiKey: "AIzaSyCw-MzBmDuB9hQvjSozTZiXx2bFDKESPzI",
  authDomain: "avec-amour.firebaseapp.com",
  projectId: "avec-amour",
  storageBucket: "avec-amour.firebasestorage.app",
  messagingSenderId: "613487340589",
  appId: "1:613487340589:web:1b0239801c8e212e249ca4",
  measurementId: "G-MB6W9T0Q40"
};

// Initialiser Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);

// Provider Google Auth
const googleProvider = new GoogleAuthProvider();

// Noms des collections
const fichesClientesCollection = 'fichesClientes';
const bonsCadeauxCollection = 'bonsCadeaux';

// Fonctions utilitaires
const convertTimestamp = (timestamp: any): string => {
  if (!timestamp) return '';
  if (timestamp instanceof Timestamp) {
    return timestamp.toDate().toISOString();
  }
  return timestamp;
};

// Exporter les instances et fonctions utilitaires
export { 
  app, 
  auth, 
  db,
  googleProvider,
  collection, 
  query, 
  where, 
  getDocs, 
  getDoc, 
  addDoc, 
  updateDoc, 
  doc, 
  deleteDoc, 
  serverTimestamp, 
  Timestamp,
  convertTimestamp
};

// Export des fonctions métier

/**
 * Récupère toutes les fiches clientes d'un utilisateur
 * @param userId - ID de l'utilisateur
 * @returns Liste des fiches clientes
 */
const getFichesClientesByUser = async (userId: string): Promise<FicheClient[]> => {
  try {
    const q = query(
      collection(db, fichesClientesCollection),
      where('userId', '==', userId)
    );
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        nom: data.nom || '',
        prenom: data.prenom || '',
        telephone: data.telephone || '',
        dateNaissance: data.dateNaissance || '',
        note: data.note || '', // Inclure le champ note
        prestations: Array.isArray(data.prestations) 
          ? data.prestations.map(p => ({
              id: p.id || Date.now().toString(),
              date: p.date || new Date().toISOString().split('T')[0],
              nom: p.nom || '',
              prix: typeof p.prix === 'number' ? p.prix : 0,
              moyenPaiement: p.moyenPaiement || 'espèce',
              bonCadeauId: p.bonCadeauId,
              montantBonCadeauUtilise: typeof p.montantBonCadeauUtilise === 'number' ? p.montantBonCadeauUtilise : undefined,
              deuxiemeMoyenPaiement: p.deuxiemeMoyenPaiement,
              montantDeuxiemePaiement: typeof p.montantDeuxiemePaiement === 'number' ? p.montantDeuxiemePaiement : undefined
            }))
          : [],
        userId: data.userId || userId,
        createdAt: convertTimestamp(data.createdAt),
        updatedAt: convertTimestamp(data.updatedAt)
      };
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des fiches clientes:", error);
    throw error;
  }
};

interface FicheClientData {
  nom: string;
  prenom: string;
  telephone: string;
  dateNaissance: string;
  note?: string;
  prestations?: Array<{
    id: string;
    date: string;
    nom: string;
    prix: number;
    moyenPaiement: 'espèce' | 'wero' | 'chèque' | 'boncadeau';
    bonCadeauId?: string;
    montantBonCadeauUtilise?: number;
    deuxiemeMoyenPaiement?: 'espèce' | 'wero' | 'chèque';
    montantDeuxiemePaiement?: number;
  }>;
  userId?: string;
  createdAt?: string | Timestamp;
  updatedAt?: string | Timestamp;
}

/**
 * Ajoute une nouvelle fiche cliente
 * @param userId - ID de l'utilisateur
 * @param ficheData - Données de la fiche cliente
 * @returns La fiche cliente créée avec son ID
 */
const addFicheClient = async (userId: string, ficheData: FicheClientData): Promise<FicheClient> => {
  try {
    const timestamp = serverTimestamp();
    const ficheToSave = {
      nom: ficheData.nom || '',
      prenom: ficheData.prenom || '',
      telephone: ficheData.telephone || '',
      dateNaissance: ficheData.dateNaissance || '',
      note: ficheData.note || '',
      userId: userId,
      prestations: ficheData.prestations || [],
      createdAt: timestamp,
      updatedAt: timestamp
    };
    
    const docRef = await addDoc(collection(db, fichesClientesCollection), ficheToSave);
    const newFiche: FicheClient = {
      id: docRef.id,
      nom: ficheData.nom,
      prenom: ficheData.prenom,
      telephone: ficheData.telephone,
      dateNaissance: ficheData.dateNaissance,
      note: ficheData.note || '',
      userId: userId,
      prestations: ficheData.prestations || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    return newFiche;
  } catch (error) {
    console.error("Erreur lors de l'ajout de la fiche cliente:", error);
    throw error;
  }
};

// Récupère un bon cadeau par son ID
const getBonCadeau = async (id: string): Promise<BonCadeau | null> => {
  try {
    const docRef = doc(db, 'bonsCadeaux', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as BonCadeau;
    } else {
      return null;
    }
  } catch (error) {
    console.error('Erreur lors de la récupération du bon cadeau:', error);
    throw error;
  }
};

// Récupère tous les bons cadeaux d'un utilisateur
const getBonsCadeauxByUser = async (userId: string): Promise<BonCadeau[]> => {
  try {
    const q = query(
      collection(db, 'bonsCadeaux'),
      where('userId', '==', userId)
    );
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as BonCadeau[];
  } catch (error) {
    console.error('Erreur lors de la récupération des bons cadeaux:', error);
    throw error;
  }
};

// Ajoute un nouveau bon cadeau
const addBonCadeau = async (bonCadeau: Omit<BonCadeau, 'id' | 'createdAt' | 'updatedAt'>): Promise<BonCadeau> => {
  try {
    const now = new Date().toISOString();
    const docRef = await addDoc(collection(db, 'bonsCadeaux'), {
      ...bonCadeau,
      createdAt: now,
      updatedAt: now,
    });
    
    return { id: docRef.id, ...bonCadeau, createdAt: now, updatedAt: now } as BonCadeau;
  } catch (error) {
    console.error('Erreur lors de l\'ajout du bon cadeau:', error);
    throw error;
  }
};

// Met à jour un bon cadeau existant
const updateBonCadeau = async (id: string, updates: Partial<BonCadeau>): Promise<void> => {
  try {
    const docRef = doc(db, 'bonsCadeaux', id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour du bon cadeau:', error);
    throw error;
  }
};

// Supprime un bon cadeau
const deleteBonCadeau = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'bonsCadeaux', id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Erreur lors de la suppression du bon cadeau:', error);
    throw error;
  }
};

// Récupère une fiche cliente par son ID
const getFicheClient = async (id: string): Promise<FicheClient | null> => {
  try {
    const docRef = doc(db, 'fichesClientes', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as FicheClient;
    } else {
      return null;
    }
  } catch (error) {
    console.error('Erreur lors de la récupération de la fiche cliente:', error);
    throw error;
  }
};

// Met à jour une fiche cliente existante
const updateFicheClient = async (id: string, updates: Partial<FicheClient>): Promise<void> => {
  try {
    const docRef = doc(db, 'fichesClientes', id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la fiche cliente:', error);
    throw error;
  }
};

// Supprime une fiche cliente
const deleteFicheClient = async (id: string): Promise<void> => {
  try {
    const docRef = doc(db, 'fichesClientes', id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Erreur lors de la suppression de la fiche cliente:', error);
    throw error;
  }
};

// Exporter le type FicheClient sous le nom FicheClientType pour la rétrocompatibilité
export type { FicheClient as FicheClientType };

// Exporter les méthodes de l'API
export const api = {
  // Méthodes de bons cadeaux
  getBonsCadeauxByUser,
  addBonCadeau,
  updateBonCadeau,
  getBonCadeau,
  deleteBonCadeau,
  
  // Méthodes de fiches clientes
  getFichesClientesByUser,
  addFicheClient,
  updateFicheClient,
  getFicheClient,
  deleteFicheClient,
  
  // Utilitaires
  db,
  auth,
  googleProvider,
  Timestamp
};
