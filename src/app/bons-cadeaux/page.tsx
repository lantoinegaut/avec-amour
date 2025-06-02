'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/firebase';
import { BonCadeau } from '@/types';
import { format, addYears } from 'date-fns';
import { fr } from 'date-fns/locale';
import AddBonCadeauModal from '@/components/modals/AddBonCadeauModal';
import BonCadeauCard from '@/components/bons-cadeaux/BonCadeauCard';

export default function BonsCadeaux() {
  const { user } = useAuth();
  const router = useRouter();
  const [bonsCadeaux, setBonsCadeaux] = useState<BonCadeau[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'expired'>('active');

  // Vérifier si un bon est expiré
  const isBonExpired = (bon: BonCadeau) => {
    try {
      const expiration = new Date(bon.dateExpiration);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return expiration < today;
    } catch (error) {
      return false;
    }
  };

  // Filtrer les bons cadeaux selon le filtre sélectionné
  const filteredBonsCadeaux = bonsCadeaux.filter(bon => {
    const isExpired = isBonExpired(bon);
    if (filter === 'active') return !isExpired && !bon.utilise;
    if (filter === 'expired') return isExpired || bon.utilise;
    return true; // 'all'
  });

  // Charger les bons cadeaux
  const loadBonsCadeaux = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const data = await api.getBonsCadeauxByUser(user.uid);
      // Trier par date d'expiration croissante (les plus proches en premier)
      const sortedData = [...data].sort((a, b) => 
        new Date(a.dateExpiration).getTime() - new Date(b.dateExpiration).getTime()
      );
      setBonsCadeaux(sortedData);
      setError(null);
    } catch (err) {
      console.error('Erreur lors du chargement des bons cadeaux:', err);
      setError('Erreur lors du chargement des bons cadeaux');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBonsCadeaux();
  }, [user]);

  const handleAddSuccess = () => {
    // Recharger la liste après l'ajout
    loadBonsCadeaux();
  }; 
  
  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  if (!user) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="w-full max-w-md bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-sm text-center">
          <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="h-8 w-8 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-rose-800 mb-2">Accès non autorisé</h2>
          <p className="text-rose-700 mb-6">Veuillez vous connecter pour accéder à cette page.</p>
          <button
            onClick={() => router.push('/')}
            className="inline-flex items-center px-6 py-2.5 bg-rose-600 text-white rounded-full text-sm font-medium hover:bg-rose-700 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
            </svg>
            Se connecter
          </button>
        </div>
      </div>
    );
  }
  
  // Formater la date en français
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return format(date, 'PPP', { locale: fr });
    } catch (error) {
      return 'Date invalide';
    }
  };
  
  // Vérifier si un bon est expiré
  const isExpired = (bon: BonCadeau) => {
    return isBonExpired(bon) || bon.utilise;
  };

  const handleDeleteBonCadeau = async (id: string) => {
    try {
      await api.deleteBonCadeau(id);
      // Recharger la liste après la suppression
      await loadBonsCadeaux();
    } catch (error) {
      console.error('Erreur lors de la suppression du bon cadeau:', error);
      throw error; // L'erreur sera gérée par le composant enfant
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 to-rose-100 flex flex-col">
      {/* En-tête */}
      <header className="w-full bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="w-full px-4 sm:px-6 py-4">
          <div className="flex justify-between items-center">
            <Link 
              href="/" 
              className="p-2 -ml-2 text-rose-600 hover:bg-rose-50 rounded-full transition-colors"
              title="Retour à l'accueil"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <h1 className="text-2xl font-bold text-rose-800">Bons cadeaux</h1>
            <button
              onClick={openModal}
              className="p-2 text-rose-600 hover:bg-rose-50 rounded-full transition-colors"
              title="Ajouter un bon cadeau"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-sm p-6 border border-rose-100">
          <div className="space-y-4 mb-6">   
            <div className="flex justify-center sm:justify-start">
              <div className="inline-flex rounded-md shadow-sm w-full sm:w-auto" role="group">
                <button
                  onClick={() => setFilter('active')}
                  type="button"
                  className={`flex-1 sm:flex-none px-4 py-2 text-sm font-medium border ${
                    filter === 'active' 
                      ? 'bg-rose-100 text-rose-800 border-rose-300' 
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  } ${filter === 'active' ? 'rounded-l-lg' : 'rounded-l-lg sm:rounded-l-lg'}`}
                >
                  Actifs
                </button>
                <button
                  onClick={() => setFilter('expired')}
                  type="button"
                  className={`flex-1 sm:flex-none px-4 py-2 text-sm font-medium border-t border-b ${
                    filter === 'expired' 
                      ? 'bg-rose-100 text-rose-800 border-rose-300' 
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <span className="whitespace-nowrap">Utilisés/Expirés</span>
                </button>
                <button
                  onClick={() => setFilter('all')}
                  type="button"
                  className={`flex-1 sm:flex-none px-4 py-2 text-sm font-medium border ${
                    filter === 'all' 
                      ? 'bg-rose-100 text-rose-800 border-rose-300' 
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  } ${filter === 'all' ? 'rounded-r-lg' : 'rounded-r-lg sm:rounded-r-lg'}`}
                >
                  Tous
                </button>
              </div>
            </div>
          </div>
          
          {error && (
            <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-lg">
              {error}
            </div>
          )}
          
          <div className="mb-4 text-sm text-gray-600">
            {filter === 'active' && 'Affichage des bons actifs'}
            {filter === 'expired' && 'Affichage des bons utilisés ou expirés'}
            {filter === 'all' && 'Affichage de tous les bons'}
            <span className="ml-2 text-rose-700 font-medium">
              ({filteredBonsCadeaux.length} {filteredBonsCadeaux.length > 1 ? 'résultats' : 'résultat'})
            </span>
          </div>
          
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-500"></div>
            </div>
          ) : filteredBonsCadeaux.length === 0 ? (
            <div className="text-center py-12">
              <div className="mx-auto w-24 h-24 bg-rose-50 rounded-full flex items-center justify-center mb-6">
                <svg className="h-12 w-12 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-rose-800 mb-2">Aucun bon cadeau trouvé</h3>
              <p className="text-rose-700/80 max-w-md mx-auto">
                Créez votre premier bon cadeau pour commencer.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBonsCadeaux.map((bon) => (
                <BonCadeauCard 
                  key={bon.id} 
                  bon={bon} 
                  onDelete={handleDeleteBonCadeau}
                  isExpired={isBonExpired} 
                />
              ))}
            </div>
          )}
        </div>
      </main>

      
      <footer className="w-full border-t border-rose-200 bg-white/50 backdrop-blur-sm py-4 mt-auto">
            <div className="w-full px-4 sm:px-6">
              <div className="flex flex-col items-center space-y-4">
                <p className="text-center text-sm text-rose-800/60">
                  © {new Date().getFullYear()} CosmaConnect. Tous droits réservés.
                </p>
                <button
                  onClick={() => {
                    // TODO: Implement logout
                    console.log('Déconnexion');
                  }}
                  className="text-sm text-rose-600 hover:text-rose-800 transition-colors focus:outline-none"
                >
                  Déconnexion
                </button>
              </div>
            </div>
          </footer>

      {/* Modale d'ajout de bon cadeau */}
      <AddBonCadeauModal 
        isOpen={isModalOpen}
        onClose={closeModal}
        onSuccess={handleAddSuccess}
      />
    </div>
  );
}
