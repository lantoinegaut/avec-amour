import { NextResponse } from 'next/server';
import { collection, query, where, getDocs, getFirestore } from 'firebase/firestore';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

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
const db = getFirestore(app);
const auth = getAuth(app);

// Fonction utilitaire pour vérifier le token d'authentification
async function verifyToken(authHeader: string | null): Promise<string> {
  console.log('En-tête d\'autorisation reçu:', authHeader);
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.error('Token manquant ou mal formaté');
    throw new Error('Token d\'authentification manquant ou invalide');
  }
  
  const idToken = authHeader.split('Bearer ')[1];
  
  try {
    console.log('Vérification du token avec Firebase Auth...');
    // Vérifier le token avec Firebase Auth REST API
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
      }
    );
    
    const data = await response.json();
    console.log('Réponse de Firebase Auth:', { status: response.status, data });
    
    if (!response.ok) {
      console.error('Erreur de l\'API Firebase Auth:', data);
      throw new Error(`Erreur Firebase Auth: ${data.error?.message || 'Erreur inconnue'}`);
    }
    
    if (!data.users || data.users.length === 0) {
      console.error('Aucun utilisateur trouvé pour ce token');
      throw new Error('Token invalide ou expiré');
    }
    
    const userId = data.users[0].localId;
    console.log('Token vérifié avec succès pour l\'utilisateur:', userId);
    return userId;
  } catch (error) {
    console.error('Erreur lors de la vérification du token:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
    throw new Error(`Échec de la vérification du token: ${errorMessage}`);
  }
}

// Désactive le cache pour cette route
export const dynamic = 'force-dynamic';

// Désactive le cache côté client
export const fetchCache = 'force-no-store';

// Désactive le rendu statique
export const revalidate = 0;

/**
 * Récupère les bons cadeaux d'un utilisateur
 * @param request Requête HTTP
 * @returns Liste des bons cadeaux de l'utilisateur
 */
export async function GET(request: Request) {
  try {
    console.log('=== Début de la requête GET /api/bons-cadeau ===');
    
    // Vérifier l'authentification
    const authHeader = request.headers.get('authorization');
    console.log('En-têtes de la requête:', Object.fromEntries(request.headers.entries()));
    
    try {
      console.log('Vérification du token...');
      const userId = await verifyToken(authHeader);
      console.log('Utilisateur authentifié avec ID:', userId);
      
      const { searchParams } = new URL(request.url);
      const requestedUserId = searchParams.get('userId');
      console.log('Paramètres de requête:', { requestedUserId });

      // Vérifier que l'utilisateur demande bien ses propres données
      if (requestedUserId && requestedUserId !== userId) {
        const errorMsg = `Tentative d'accès non autorisé: ${userId} a tenté d'accéder aux données de ${requestedUserId}`;
        console.warn(errorMsg);
        return NextResponse.json(
          { 
            error: 'Accès non autorisé aux données utilisateur',
            details: errorMsg
          },
          { status: 403 }
        );
      }

      // Utiliser le userId du token pour la requête
      const collectionName = 'bonsCadeaux'; // Même nom que dans le reste de l'application
      console.log(`Recherche des bons cadeaux dans la collection: ${collectionName}`);
      
      const q = query(
        collection(db, collectionName),
        where('userId', '==', userId)
      );

      console.log(`Récupération des bons cadeaux pour l'utilisateur: ${userId}`);
      const querySnapshot = await getDocs(q);
      
      const bonsCadeaux = querySnapshot.docs.map(doc => {
        const data = doc.data();
        console.log(`Bon cadeau trouvé - ID: ${doc.id}, Données:`, data);
        return {
          id: doc.id,
          ...data
        };
      });

      console.log(`Nombre de bons cadeaux trouvés: ${bonsCadeaux.length}`);
      
      // Retourner les données en JSON
      return NextResponse.json(bonsCadeaux, {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Content-Type': 'application/json',
          'X-Debug-User-Id': userId
        }
      });
    } catch (authError) {
      const errorMsg = authError instanceof Error ? authError.message : 'Erreur inconnue d\'authentification';
      console.error('❌ Erreur d\'authentification:', errorMsg);
      return NextResponse.json(
        { 
          error: 'Échec de l\'authentification',
          details: errorMsg,
          timestamp: new Date().toISOString()
        },
        { 
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Erreur inconnue';
    console.error('❌ Erreur lors de la récupération des bons cadeaux:', errorMsg, error);
    return NextResponse.json(
      { 
        error: 'Erreur lors de la récupération des bons cadeaux',
        details: errorMsg,
        timestamp: new Date().toISOString()
      },
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  } finally {
    console.log('=== Fin de la requête GET /api/bons-cadeau ===\n');
  }
}
