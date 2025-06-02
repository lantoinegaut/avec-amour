'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Prestation, FicheClient } from '@/types';
import { getFirestore, doc, updateDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { api } from '@/lib/firebase';
import PrestationManager from '@/components/PrestationManager';
import Link from 'next/link';
import { getApp } from 'firebase/app';

// Type pour l'authentification
interface AuthContextType {
  user: {
    uid: string;
    displayName: string | null;
    email: string | null;
  } | null;
  signinWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

// Initialiser Firestore
const db = getFirestore(getApp());

// Fonction pour récupérer une fiche client par son ID
const getFicheClientById = async (id: string): Promise<FicheClient | null> => {
  try {
    const docRef = doc(db, 'fichesClientes', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      console.log('Données brutes de Firestore:', JSON.stringify(data, null, 2));
      
      // Mapper les prestations avec tous les champs nécessaires
      const prestations = Array.isArray(data?.prestations) 
        ? data.prestations.map((p: any) => ({
            id: p?.id || Date.now().toString(),
            date: p?.date || new Date().toISOString().split('T')[0],
            nom: p?.nom || '',
            prix: typeof p?.prix === 'number' ? p.prix : 0,
            moyenPaiement: p?.moyenPaiement || 'espèce',
            bonCadeauId: p?.bonCadeauId,
            montantBonCadeauUtilise: typeof p?.montantBonCadeauUtilise === 'number' ? p.montantBonCadeauUtilise : undefined,
            deuxiemeMoyenPaiement: p?.deuxiemeMoyenPaiement,
            montantDeuxiemePaiement: typeof p?.montantDeuxiemePaiement === 'number' ? p.montantDeuxiemePaiement : undefined
          }))
        : [];
      
      // Fonction utilitaire pour gérer les dates Firestore
      const getDateValue = (dateValue: any): string => {
        if (!dateValue) return new Date().toISOString();
        try {
          // Si c'est un timestamp Firestore
          if (dateValue.toDate && typeof dateValue.toDate === 'function') {
            return dateValue.toDate().toISOString();
          }
          // Si c'est déjà une chaîne de date valide
          if (typeof dateValue === 'string' && !isNaN(Date.parse(dateValue))) {
            return new Date(dateValue).toISOString();
          }
          // Si c'est un objet Date
          if (dateValue instanceof Date) {
            return dateValue.toISOString();
          }
          // Pour tout autre cas, retourner la date actuelle
          return new Date().toISOString();
        } catch (error) {
          console.error('Erreur lors du traitement de la date:', dateValue, error);
          return new Date().toISOString();
        }
      };
      
      const clientData = {
        id: docSnap.id,
        nom: data?.nom || '',
        prenom: data?.prenom || '',
        telephone: data?.telephone || '',
        dateNaissance: data?.dateNaissance || '',
        note: data?.note || '',
        userId: data?.userId || '',
        prestations,
        createdAt: getDateValue(data?.createdAt),
        updatedAt: getDateValue(data?.updatedAt || data?.createdAt)
      };
      
      console.log('Données du client après traitement:', JSON.stringify(clientData, null, 2));
      return clientData as FicheClient;
    }
    console.log('Aucun document trouvé avec l\'ID:', id);
    return null;
  } catch (error) {
    console.error("Erreur lors de la récupération de la fiche client:", error);
    throw error;
  }
};

// ClientDetail component that handles the client details
function ClientDetail({ params }: { params: { id: string } }) {
  const { id } = params;
  
  return <ClientDetailContent id={id} />;
}

function ClientDetailContent({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useAuth() as AuthContextType;
  const [client, setClient] = useState<FicheClient | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isUpdatingPrestations, setIsUpdatingPrestations] = useState<boolean>(false);
  const [showPrestationManager, setShowPrestationManager] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [editingPrestation, setEditingPrestation] = useState<Prestation | null>(null);

  const closePrestationManager = useCallback(() => {
    if (!showPrestationManager) return;
    
    setShowPrestationManager(false);
    // On laisse un petit délai pour laisser l'animation de fermeture se terminer
    // avant de réinitialiser l'édition
    const timer = setTimeout(() => {
      setEditingPrestation(null);
    }, 300);
    
    return () => clearTimeout(timer);
  }, [showPrestationManager]);

  // Gérer la mise à jour des prestations
  const handleUpdatePrestations = useCallback(async (updatedPrestations: Prestation[]) => {
    if (!client) return false;
    
    try {
      setIsUpdatingPrestations(true);
      
      // Log des données avant la mise à jour
      console.log('Données avant mise à jour Firestore:', {
        clientId: client.id,
        prestations: updatedPrestations.map(p => ({
          id: p.id,
          date: p.date,
          nom: p.nom,
          prix: p.prix,
          moyenPaiement: p.moyenPaiement,
          bonCadeauId: p.bonCadeauId,
          montantBonCadeauUtilise: p.montantBonCadeauUtilise,
          deuxiemeMoyenPaiement: p.deuxiemeMoyenPaiement,
          montantDeuxiemePaiement: p.montantDeuxiemePaiement
        }))
      });
      
      // Nettoyer les prestations avant l'envoi à Firestore
      const cleanedPrestations = updatedPrestations.map(prestation => {
        // Créer un nouvel objet avec uniquement les champs définis et non undefined
        const cleaned: any = {};
        
        // Champs obligatoires
        if (prestation.id !== undefined) cleaned.id = prestation.id;
        if (prestation.date !== undefined) cleaned.date = prestation.date;
        if (prestation.nom !== undefined) cleaned.nom = prestation.nom;
        if (prestation.prix !== undefined) cleaned.prix = prestation.prix;
        if (prestation.moyenPaiement !== undefined) cleaned.moyenPaiement = prestation.moyenPaiement;
        
        // Champs optionnels
        if (prestation.bonCadeauId !== undefined) cleaned.bonCadeauId = prestation.bonCadeauId;
        if (prestation.montantBonCadeauUtilise !== undefined) cleaned.montantBonCadeauUtilise = prestation.montantBonCadeauUtilise;
        if (prestation.deuxiemeMoyenPaiement !== undefined) cleaned.deuxiemeMoyenPaiement = prestation.deuxiemeMoyenPaiement;
        if (prestation.montantDeuxiemePaiement !== undefined) cleaned.montantDeuxiemePaiement = prestation.montantDeuxiemePaiement;
        
        // Vérification finale pour s'assurer qu'aucun champ n'est undefined
        Object.keys(cleaned).forEach(key => {
          if (cleaned[key] === undefined) {
            console.warn(`Champ ${key} est undefined et sera supprimé`);
            delete cleaned[key];
          }
        });
        
        return cleaned;
      });
      
      console.log('Prestations nettoyées pour Firestore:', JSON.stringify(cleanedPrestations, null, 2));
      
      // Vérifier si des valeurs undefined subsistent
      const hasUndefinedValues = cleanedPrestations.some(p => 
        Object.values(p).some(v => v === undefined)
      );
      
      if (hasUndefinedValues) {
        console.error('ATTENTION: Des valeurs undefined ont été détectées dans les prestations nettoyées');
        cleanedPrestations.forEach((p, index) => {
          const undefinedFields = Object.entries(p)
            .filter(([_, v]) => v === undefined)
            .map(([k]) => k);
          if (undefinedFields.length > 0) {
            console.error(`Prestation ${index} a des champs undefined:`, undefinedFields);
          }
        });
      }
      
      try {
        // Mettre à jour les prestations dans Firestore
        await updateDoc(doc(db, 'fichesClientes', client.id), {
          prestations: cleanedPrestations
        });
      } catch (updateError) {
        console.error('Erreur lors de la mise à jour Firestore:', updateError);
        throw updateError; // Propager l'erreur pour la gestion dans le catch parent
      }
      
      // Vérifier les données après mise à jour
      const docRef = doc(db, 'fichesClientes', client.id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        console.log('Données après mise à jour Firestore:', docSnap.data());
      }
      
      // Mettre à jour l'état local
      setClient(prev => {
        const updated = prev ? { ...prev, prestations: updatedPrestations } : null;
        console.log('État local après mise à jour:', updated);
        return updated;
      });
      
      setEditingPrestation(null);
      
      return true;
    } catch (error) {
      console.error('Erreur lors de la mise à jour des prestations:', error);
      return false;
    } finally {
      setIsUpdatingPrestations(false);
    }
  }, [client]);;

  // Gérer l'édition d'une prestation
  const handleEditPrestation = (prestation: Prestation) => {
    setEditingPrestation(prestation);
    setShowPrestationManager(true);
    // Faire défiler vers le formulaire d'ajout/édition
    setTimeout(() => {
      const form = document.getElementById('prestation-form');
      if (form) {
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  // Fonction utilitaire pour nettoyer un objet prestation
  const cleanPrestation = (prestation: any) => {
    const cleaned: any = {};
    
    // Champs obligatoires
    if (prestation.id !== undefined) cleaned.id = prestation.id;
    if (prestation.date !== undefined) cleaned.date = prestation.date;
    if (prestation.nom !== undefined) cleaned.nom = prestation.nom;
    if (prestation.prix !== undefined) cleaned.prix = prestation.prix;
    if (prestation.moyenPaiement !== undefined) cleaned.moyenPaiement = prestation.moyenPaiement;
    
    // Champs optionnels
    if (prestation.bonCadeauId !== undefined) cleaned.bonCadeauId = prestation.bonCadeauId;
    if (prestation.montantBonCadeauUtilise !== undefined) cleaned.montantBonCadeauUtilise = prestation.montantBonCadeauUtilise;
    if (prestation.deuxiemeMoyenPaiement !== undefined) cleaned.deuxiemeMoyenPaiement = prestation.deuxiemeMoyenPaiement;
    if (prestation.montantDeuxiemePaiement !== undefined) cleaned.montantDeuxiemePaiement = prestation.montantDeuxiemePaiement;
    
    return cleaned;
  };

  // Gérer la suppression d'une prestation
  const handleDeletePrestation = async (prestationId: string) => {
    if (!client || !window.confirm('Êtes-vous sûr de vouloir supprimer cette prestation ?')) {
      return;
    }

    try {
      // Filtrer la prestation à supprimer et nettoyer les données
      const updatedPrestations = client.prestations
        .filter((p: Prestation) => p.id !== prestationId)
        .map(cleanPrestation);
      
      console.log('Prestations après suppression et nettoyage:', updatedPrestations);
      
      // Vérifier s'il reste des prestations
      if (updatedPrestations.length === 0) {
        // Si plus de prestations, définir le champ prestations comme un tableau vide
        await updateDoc(doc(db, 'fichesClientes', client.id), {
          prestations: []
        });
      } else {
        // Sinon, mettre à jour avec les prestations nettoyées
        await updateDoc(doc(db, 'fichesClientes', client.id), {
          prestations: updatedPrestations
        });
      }
      
      // Mettre à jour l'état local
      setClient(prev => prev ? { ...prev, prestations: updatedPrestations } : null);
      
    } catch (error) {
      console.error('Erreur lors de la suppression de la prestation:', error);
      setError('Erreur lors de la suppression de la prestation');
    }
  };

  // Récupérer les données du client
  useEffect(() => {
    const fetchClientData = async () => {
      if (!user) {
        router.push('/login');
        return;
      }

      try {
        setLoading(true);
        const clientData = await getFicheClientById(id);
        
        if (!clientData) {
          setError('Client non trouvé');
          return;
        }
        
        // Vérifier que le client appartient à l'utilisateur connecté
        if (clientData.userId !== user.uid) {
          setError('Vous n\'avez pas accès à cette fiche client');
          return;
        }
        
        setClient(clientData);
      } catch (err) {
        console.error('Erreur lors de la récupération des données client:', err);
        setError('Erreur lors du chargement des données client');
      } finally {
        setLoading(false);
      }
    };

    fetchClientData();
  }, [id, user, router]);



  // Gérer la suppression du client
  const handleDeleteClient = async () => {
    if (!client || !window.confirm('Êtes-vous sûr de vouloir supprimer cette fiche client ?')) return;
    
    try {
      setIsDeleting(true);
      await api.deleteFicheClient(client.id);
      router.push('/fiches-clientes');
    } catch (err) {
      console.error('Erreur lors de la suppression du client:', err);
      setError('Erreur lors de la suppression du client');
      setIsDeleting(false);
    }
  };

  // Rediriger vers la page d'édition
  const handleEditClick = () => {
    router.push(`/fiches-clientes/edit/${client?.id}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-500 mx-auto"></div>
          <p className="mt-4 text-rose-800/70">Chargement des données client...</p>
        </div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="w-full max-w-md bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-sm text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-rose-800 mb-2">Oups !</h2>
          <p className="text-rose-700 mb-6">{error || 'Client non trouvé'}</p>
          <Link 
            href="/fiches-clientes"
            className="inline-flex items-center px-6 py-2.5 bg-rose-600 text-white rounded-full text-sm font-medium hover:bg-rose-700 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Retour aux fiches clients
          </Link>
        </div>
      </div>
    );
  }

  // Calculer l'âge à partir de la date de naissance
  const calculateAge = (birthDate: string) => {
    if (!birthDate) return null;
    const today = new Date();
    const birthDateObj = new Date(birthDate);
    let age = today.getFullYear() - birthDateObj.getFullYear();
    const monthDiff = today.getMonth() - birthDateObj.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDateObj.getDate())) {
      age--;
    }
    
    return age;
  };

  // Formater la date de naissance
  const formatDate = (dateString: string) => {
    if (!dateString) return 'Non spécifiée';
    const options: Intl.DateTimeFormatOptions = { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
    };
    return new Date(dateString).toLocaleDateString('fr-FR', options);
  };

  // Formater le numéro de téléphone
  const formatPhoneNumber = (phone: string) => {
    if (!phone) return 'Non spécifié';
    return phone.replace(/(\d{2})(?=(\d{2})+(?!\d))/g, '$1 ');
  };

  if (!client) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-500 mx-auto"></div>
          <p className="mt-4 text-rose-800/70">Chargement des données client...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 to-rose-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* En-tête avec navigation et actions */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8">
          <div className="mb-4 sm:mb-0">
            <Link 
              href="/fiches-clientes" 
              className="inline-flex items-center text-rose-700 hover:text-rose-800 transition-colors mb-2"
              onClick={() => {
                // Sauvegarder la position avant de quitter
                sessionStorage.setItem('fichesClientesScrollPosition', window.scrollY.toString());
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Retour aux fiches clients
            </Link>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <button
              onClick={handleEditClick}
              className="px-4 py-2 bg-white text-rose-700 border border-rose-300 rounded-lg hover:bg-rose-50 transition-colors flex items-center justify-center text-sm font-medium shadow-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Modifier
            </button>
            <button
              onClick={handleDeleteClient}
              disabled={isDeleting}
              className="px-4 py-2 bg-white text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors flex items-center justify-center text-sm font-medium shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isDeleting ? (
                <div className="animate-spin h-4 w-4 mr-1 border-2 border-white border-t-transparent rounded-full"></div>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              )}
              {isDeleting ? 'Suppression...' : 'Supprimer'}
            </button>
          </div>
        </div>

        {/* Carte d'information client */}
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-8 border border-rose-100">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
            <div className="flex items-center mb-4 md:mb-0">
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-rose-100 to-rose-200 flex items-center justify-center text-2xl font-bold text-rose-700 mr-4">
                {client.prenom?.charAt(0)}{client.nom?.charAt(0)}
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{client.prenom} {client.nom}</h2>
                <p className="text-rose-600">
                  {client.dateNaissance && calculateAge(client.dateNaissance) 
                    ? `${calculateAge(client.dateNaissance)} ans` 
                    : 'Âge non renseigné'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
              <div className="flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-rose-500 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                {formatPhoneNumber(client.telephone || '')}
              </div>
              <div className="flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-rose-500 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {client.dateNaissance ? formatDate(client.dateNaissance) : 'Non renseignée'}
              </div>
            </div>
          </div>
        </div>

        {/* Section Notes */}
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-8 border border-rose-100">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-medium text-gray-900">Informations complémentaires</h3>
            
          </div>
          {client.note ? (
            <p className="text-gray-700 whitespace-pre-line">{client.note}</p>
          ) : (
            <p className="text-gray-500 italic">Aucune note pour le moment</p>
          )}
        </div>

        {/* Gestionnaire de prestations modal */}
        {showPrestationManager && (
          <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-300">
            <div 
              className="bg-white backdrop-blur-sm rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto transform transition-all duration-300 scale-95 hover:scale-100 border border-white/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex justify-end">
                  <button
                    onClick={closePrestationManager}
                    className="text-gray-500 hover:text-gray-700 transition-colors p-1 -mr-2 -mt-2"
                    disabled={isUpdatingPrestations}
                  >
                    <span className="sr-only">Fermer</span>
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <PrestationManager
                  clientId={client.id}
                  initialPrestations={client.prestations || []}
                  editingPrestation={editingPrestation}
                  onUpdatePrestations={handleUpdatePrestations}
                  loading={isUpdatingPrestations}
                  showPrestationManager={showPrestationManager}
                  onClose={closePrestationManager}
                />
              </div>
            </div>
          </div>
        )}

        {/* Liste des prestations */}
        <div className="mt-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Prestations</h2>
            <button
              onClick={() => setShowPrestationManager(true)}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-rose-600 hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500"
            >
              <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Ajouter une prestation
            </button>
          </div>

          {client.prestations && client.prestations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...client.prestations]
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((prestation, index) => (
                <div key={index} className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900 text-lg mb-1">{prestation.nom}</h4>
                      <p className="text-gray-500 text-sm mb-2">
                        {new Date(prestation.date).toLocaleDateString('fr-FR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </p>
                      <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
                        {prestation.moyenPaiement}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-bold text-gray-900">
                        {prestation.prix.toFixed(2)} €
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-end space-x-2 pt-2 border-t border-gray-100 mt-3">
                    <button
                      onClick={() => handleEditPrestation(prestation)}
                      className="text-gray-600 hover:text-blue-600 p-1 rounded-full hover:bg-gray-100"
                      title="Modifier"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDeletePrestation(prestation.id)}
                      className="text-gray-600 hover:text-red-600 p-1 rounded-full hover:bg-gray-100"
                      title="Supprimer"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">Aucune prestation</h3>
              <p className="mt-1 text-sm text-gray-500">Commencez par ajouter une prestation à ce client.</p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setShowPrestationManager(true)}
                  className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-rose-600 hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500"
                >
                  <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                  </svg>
                  Nouvelle prestation
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ClientDetail;
