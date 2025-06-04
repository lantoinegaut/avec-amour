'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/firebase'; // Import de l'API Firestore
import { FicheClient, Prestation } from '@/types';
import { usePathname } from 'next/navigation';

// Define the raw data type from the database
interface RawFicheClient {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  email: string;
  adresse: string;
  dateNaissance: string;
  note?: string; // Changé de 'notes' à 'note' pour correspondre à FicheClient
  userId: string;
  prestations?: Array<{
    id?: string;
    date?: string;
    nom?: string;
    prix?: number;
    moyenPaiement?: string;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

interface AuthContextType {
  user: {
    uid: string;
    displayName: string | null;
    email: string | null;
  } | null;
  signinWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

export default function FichesClientes() {
  const { user, logout } = useAuth() as AuthContextType;
  const router = useRouter();
  const [fiches, setFiches] = useState<FicheClient[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  
  // Sauvegarder la position de défilement avant de quitter la page
  useEffect(() => {
    const handleScroll = () => {
      sessionStorage.setItem('fichesClientesScrollPosition', window.scrollY.toString());
    };
    
    // Restaurer la position de défilement si elle existe
    const savedPosition = sessionStorage.getItem('fichesClientesScrollPosition');
    if (savedPosition && !searchParams.has('fromDetail')) {
      // Utiliser setTimeout pour s'assurer que le DOM est complètement chargé
      const timer = setTimeout(() => {
        window.scrollTo(0, parseInt(savedPosition, 10));
        // Nettoyer la position après utilisation
        sessionStorage.removeItem('fichesClientesScrollPosition');
      }, 0);
      
      return () => clearTimeout(timer);
    }
    
    window.addEventListener('scroll', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [searchParams]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Erreur lors de la déconnexion:", error);
    }
  };

  const filteredFiches = fiches.filter(fiche => {
    if (!searchTerm.trim()) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      fiche.nom.toLowerCase().includes(searchLower) ||
      fiche.prenom.toLowerCase().includes(searchLower) ||
      fiche.telephone.includes(searchTerm)
    );
  });

  useEffect(() => {
    if (user) {
      loadFichesClientes();
    }
  }, [user]);

  const loadFichesClientes = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const fichesData = await api.getFichesClientesByUser(user.uid) as RawFicheClient[];
      
      // Transform the data to ensure it matches the FicheClient interface
      const transformedFiches: FicheClient[] = fichesData.map(fiche => ({
        id: fiche.id,
        nom: fiche.nom || '',
        prenom: fiche.prenom || '',
        telephone: fiche.telephone || '',
        dateNaissance: fiche.dateNaissance || new Date().toISOString().split('T')[0],
        note: fiche.note || '', // Inclure le champ note
        userId: fiche.userId || user.uid,
        prestations: Array.isArray(fiche.prestations) 
          ? fiche.prestations.map((p: any) => ({
              id: p.id || `prestation-${Math.random().toString(36).substr(2, 9)}`,
              date: p.date || new Date().toISOString().split('T')[0],
              nom: p.nom || '',
              prix: typeof p.prix === 'number' ? p.prix : 0,
              moyenPaiement: (['espèce', 'wero', 'chèque'].includes(p.moyenPaiement) 
                ? p.moyenPaiement 
                : 'espèce') as 'espèce' | 'wero' | 'chèque'
            }))
          : [],
        createdAt: fiche.createdAt || new Date().toISOString(),
        updatedAt: fiche.updatedAt || new Date().toISOString()
      }));
      
      setFiches(transformedFiches);
      setError(null);
    } catch (err) {
      console.error('Erreur lors du chargement des fiches:', err);
      setError('Erreur lors du chargement des fiches clientes');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFiche = async (ficheId: string) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette fiche client ?')) {
      return;
    }

    try {
      await api.deleteFicheClient(ficheId);
      setFiches(prev => prev.filter(f => f.id !== ficheId));
    } catch (err) {
      console.error('Erreur lors de la suppression:', err);
      setError('Erreur lors de la suppression de la fiche client');
    }
  };

  // Trier les fiches par nom puis prénom
  const sortedFiches = [...fiches].sort((a, b) => {
    const nameA = `${a.nom} ${a.prenom}`.toUpperCase();
    const nameB = `${b.nom} ${b.prenom}`.toUpperCase();
    if (nameA < nameB) return -1;
    if (nameA > nameB) return 1;
    return 0;
  });

  // Grouper les fiches par première lettre du nom
  const groupedFiches = sortedFiches.reduce<Record<string, FicheClient[]>>((acc, fiche) => {
    const firstLetter = fiche.nom.charAt(0).toUpperCase();
    if (!acc[firstLetter]) {
      acc[firstLetter] = [];
    }
    acc[firstLetter].push(fiche);
    return acc;
  }, {});

  // Grouper les fiches filtrées par première lettre
  const filteredGroupedFiches = filteredFiches.reduce<Record<string, FicheClient[]>>((acc, fiche) => {
    const firstLetter = fiche.nom.charAt(0).toUpperCase();
    if (!acc[firstLetter]) {
      acc[firstLetter] = [];
    }
    acc[firstLetter].push(fiche);
    return acc;
  }, {});

  if (!user) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="w-full max-w-md bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-sm text-center">
          <div className="flex justify-center mb-6">
            <div className="rounded-full bg-rose-100 p-4">
              <svg className="h-8 w-8 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-rose-900 mb-2">Accès non autorisé</h2>
          <p className="text-rose-800/80 mb-6">Veuillez vous connecter pour accéder à cette page.</p>
          <div className="flex justify-center">
            <Link 
              href="/" 
              className="px-6 py-2 bg-rose-600 text-white rounded-full text-sm font-medium hover:bg-rose-700 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500"
            >
              Retour à l'accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 to-rose-100 flex flex-col">
      {/* En-tête */}
      <header className="w-full bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="w-full px-4 sm:px-6 py-4">
          
          <div className="flex justify-between items-center">
          <Link
                href="/"
                className="p-2 text-rose-600 hover:bg-rose-50 rounded-full transition-colors"
                title="Retour à l'accueil"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
            <h1 className="text-2xl font-bold text-rose-800">Fiches Clients</h1>
            <div className="flex items-center space-x-3">
              
              <Link
                href="/fiches-clientes/nouveau"
                className="px-4 py-2 bg-rose-600 text-white rounded-full text-sm font-medium hover:bg-rose-700 transition-colors flex items-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 4v16m8-8H4" />
                </svg>
                
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <div className="flex-grow w-full px-4 sm:px-6 py-8">
        {/* Barre de recherche */}
        <div className="mb-8">
          <div className="relative max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Rechercher un client..."
              className="block w-full pl-10 pr-3 py-2.5 border border-rose-100 rounded-full bg-white/80 shadow-sm focus:ring-2 focus:ring-rose-500 focus:border-transparent focus:outline-none text-rose-900 placeholder-rose-300"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-500 mx-auto"></div>
          <p className="mt-4 text-rose-700">Chargement des fiches clients...</p>
        </div>
      ) : error ? (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg" role="alert">
          <strong className="font-bold">Erreur !</strong>
          <span className="block sm:inline"> {error}</span>
        </div>
      ) : filteredFiches.length === 0 ? (
        <div className="text-center py-12 bg-white/80 backdrop-blur-sm rounded-2xl shadow-sm">
          <div className="mx-auto w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center mb-4">
            <svg className="h-8 w-8 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-rose-800">Aucun client trouvé</h3>
          <p className="mt-1 text-rose-700">
            {searchTerm ? 'Aucun client ne correspond à votre recherche.' : 'Aucune fiche client disponible.'}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(searchTerm.trim() ? filteredGroupedFiches : groupedFiches)
            .sort(([letterA], [letterB]) => letterA.localeCompare(letterB))
            .map(([letter, letterFiches]) => (
              <div key={letter} className="space-y-4">
                {/* En-tête de lettre */}
                <div className="flex items-center">
                  <div className="w-10 h-10 flex items-center justify-center rounded-full bg-rose-100 text-rose-700 font-bold text-xl mr-3">
                    {letter}
                  </div>
                  <div className="h-px bg-rose-200 flex-1"></div>
                </div>
                
                {/* Grille des fiches pour cette lettre */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pl-4 md:pl-14">
                  {(letterFiches as FicheClient[]).map((fiche) => (
                    <div 
                      key={fiche.id} 
                      className="bg-white/80 backdrop-blur-sm rounded-2xl p-5 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer"
                      onClick={() => {
                        // Sauvegarder la position actuelle avant de naviguer
                        sessionStorage.setItem('fichesClientesScrollPosition', window.scrollY.toString());
                        router.push(`/fiches-clientes/${fiche.id}?fromList=true`);
                      }}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="text-lg font-semibold text-rose-900">
                            {fiche.nom} {fiche.prenom}
                          </h3>
                          <p className="text-rose-800/80 mt-1 text-sm">
                            {fiche.telephone}
                          </p>
                          
                          {fiche.prestations && fiche.prestations.length > 0 && (
                            <div className="mt-3">
                              <div className="flex items-center text-sm text-rose-800/70">
                                <svg className="h-3.5 w-3.5 mr-1.5 text-rose-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span>Dernière prestation: {
                                  new Date(
                                    [...fiche.prestations]
                                      .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())[0]?.date || ''
                                  ).toLocaleDateString('fr-FR')
                                }</span>
                              </div>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex space-x-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`Êtes-vous sûr de vouloir supprimer la fiche de ${fiche.prenom} ${fiche.nom} ?`)) {
                                handleDeleteFiche(fiche.id);
                              }
                            }}
                            className="p-1.5 text-rose-400 hover:bg-rose-50 rounded-full transition-colors"
                            title="Supprimer"
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      
                      <div className="mt-4 pt-3 border-t border-rose-100 flex justify-between items-center">
                        <span className="inline-flex items-center text-sm font-medium text-rose-600">
                          Voir les détails
                          <svg className="ml-1 h-3 w-3 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </span>
                        {fiche.prestations && fiche.prestations.length > 0 && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
                            {fiche.prestations.length} prestation{fiche.prestations.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Pied de page */}
      <footer className="w-full border-t border-rose-200 bg-white/50 backdrop-blur-sm py-4 mt-auto">
        <div className="w-full px-4 sm:px-6">
          <div className="flex flex-col items-center space-y-4">
            <p className="text-center text-sm text-rose-800/60">
              &copy; {new Date().getFullYear()} CosmaConnect. Tous droits réservés.
            </p>
            <button
              onClick={handleLogout}
              className="text-sm text-rose-600 hover:text-rose-800 transition-colors focus:outline-none"
            >
              Déconnexion
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}