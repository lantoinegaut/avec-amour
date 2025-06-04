'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { api } from '@/lib/firebase';
import { isBirthdayComing, formatBirthdayDate } from '@/utils/dateUtils';

interface ClientWithBirthday {
  id: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
  daysUntil: number;
  isToday: boolean;
  formattedDate: string;
}

interface User {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL?: string;
}

interface AuthContextType {
  user: User | null;
  signinWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

export default function Home() {
  const { user, logout, signinWithGoogle } = useAuth() as AuthContextType;
  const [upcomingBirthdays, setUpcomingBirthdays] = useState<ClientWithBirthday[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBirthdayBanner, setShowBirthdayBanner] = useState(true);

  useEffect(() => {
    const fetchClients = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const fiches = await api.getFichesClientesByUser(user.uid);
        
        const clientsWithUpcomingBirthdays = fiches
          .filter(client => client.dateNaissance)
          .map(client => {
            const { isUpcoming, daysUntil, isToday } = isBirthdayComing(client.dateNaissance, 7);
            return {
              ...client,
              daysUntil,
              isToday,
              formattedDate: formatBirthdayDate(client.dateNaissance),
              isUpcoming
            };
          })
          .filter(client => client.isUpcoming)
          .sort((a, b) => a.daysUntil - b.daysUntil);

        setUpcomingBirthdays(clientsWithUpcomingBirthdays);
      } catch (error) {
        console.error('Erreur lors de la récupération des clients:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchClients();
  }, [user]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Erreur lors de la déconnexion:", error);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 to-rose-100 flex flex-col">
      {/* Bannière d'anniversaire */}
      {user && !loading && upcomingBirthdays.length > 0 && showBirthdayBanner && (
        <div className="w-full bg-gradient-to-r from-pink-500 to-rose-500 text-white">
          <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between">
              <div className="flex items-center flex-1">
                <span className="flex p-2 rounded-lg bg-rose-700">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                  </svg>
                </span>
                <p className="ml-3 font-medium truncate">
                  <span className="md:hidden">Anniversaire(s) à venir !</span>
                  <span className="hidden md:inline">
                    {upcomingBirthdays.length === 1 
                      ? 'Un anniversaire à venir cette semaine !' 
                      : `${upcomingBirthdays.length} anniversaires à venir cette semaine !`}
                  </span>
                </p>
              </div>
              <div className="order-2 flex-shrink-0 sm:order-3 sm:ml-3">
                <button 
                  type="button" 
                  onClick={() => setShowBirthdayBanner(false)}
                  className="-mr-1 flex p-2 rounded-md hover:bg-rose-600 focus:outline-none focus:ring-2 focus:ring-white sm:-mr-2"
                  aria-label="Fermer la bannière d'anniversaire"
                >
                  <span className="sr-only">Fermer</span>
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="mt-2">
              <div className="flex flex-wrap gap-2">
                {upcomingBirthdays.map(client => (
                  <span key={client.id} className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    client.isToday 
                      ? 'bg-white text-rose-700' 
                      : 'bg-rose-800 text-white'
                  }`}>
                    {client.prenom} {client.nom} - {client.formattedDate}
                    {client.isToday && (
                      <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
                        Aujourd'hui !
                      </span>
                    )}
                    {!client.isToday && client.daysUntil === 1 && (
                      <span className="ml-1.5">(demain)</span>
                    )}
                    {!client.isToday && client.daysUntil > 1 && (
                      <span className="ml-1.5">(dans {client.daysUntil} jours)</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* En-tête */}
      <header className="w-full bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="w-full px-4 sm:px-6 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-rose-800">CosmaConnect</h1>
            {user && (
              <div className="flex items-center space-x-4">
                {user.photoURL && (
                  <img 
                    src={user.photoURL} 
                    alt={user.displayName || 'Utilisateur'} 
                    className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="flex-grow flex items-center justify-center py-8 sm:py-12">
        <div className="w-full px-4 sm:px-6">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight text-rose-900 sm:text-5xl lg:text-6xl">
              {user ? (
                <>
                  Bonjour, <span className="text-rose-700">{user.displayName?.split(' ')[0] || 'Bienvenue'}</span>
                </>
              ) : (
                'Bienvenue sur CosmaConnect'
              )}
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-rose-800/90">
              {user 
                ? <>
                    Gérez votre activité et votre clientèle de manière simple et efficace.
                    <br className="block sm:hidden" />
                    <span className="block sm:inline">Avec amour, pour vous.</span>
                  </>
                : 'Connectez-vous pour accéder à votre espace professionnel'}
            </p>
          </div>
        </div>
      </div>

      {/* Cartes de fonctionnalités */}
      <div className="w-full py-8 sm:py-12">
        <div className="w-full px-4 sm:px-6">
          {user ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {/* Carte Fiches Client */}
              <Link 
                href="/fiches-clientes"
                className="group relative flex items-center sm:items-start overflow-hidden rounded-2xl bg-white/80 backdrop-blur-sm p-6 shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-1"
              >
                <div className="flex items-center w-full text-center sm:text-left">
                  <div className="flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-rose-100 text-rose-600">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div className="flex-1 mx-3 sm:mx-4">
                    <h3 className="text-lg font-semibold text-rose-900">Fiches Clients</h3>
                    <p className="mt-1 text-sm text-rose-800/70 sm:block hidden">
                      Gérez vos clients et leurs rendez-vous
                    </p>
                  </div>
                  <div className="flex items-center">
                    <svg className="h-5 w-5 text-rose-400 sm:hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    <span className="hidden sm:inline-flex items-center text-sm font-medium text-rose-600">
                      Accéder
                      <svg className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </span>
                  </div>
                </div>
              </Link>
              {/* Carte Statistiques */}
              <Link 
                href="/finances"
                className="group relative flex items-center sm:items-start overflow-hidden rounded-2xl bg-white/80 backdrop-blur-sm p-6 shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-1"
              >
                <div className="flex items-center w-full text-center sm:text-left">
                  <div className="flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-emerald-100 text-emerald-600">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div className="flex-1 mx-3 sm:mx-4">
                    <h3 className="text-lg font-semibold text-emerald-900">Finances</h3>
                    <p className="mt-1 text-sm text-emerald-800/70 sm:block hidden">
                      Analysez vos finances
                    </p>
                  </div>
                  <div className="flex items-center">
                    <svg className="h-5 w-5 text-emerald-400 sm:hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    <span className="hidden sm:inline-flex items-center text-sm font-medium text-emerald-600">
                      Voir plus
                      <svg className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </span>
                  </div>
                </div>
              </Link>
               {/* Carte Bon cadeaux */}
              <Link 
                href="/bons-cadeaux"
                className="group relative flex items-center sm:items-start overflow-hidden rounded-2xl bg-white/80 backdrop-blur-sm p-6 shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-1"
              >
                <div className="flex items-center w-full text-center sm:text-left">
                  <div className="flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100 text-yellow-600">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                    </svg>
                  </div>
                  <div className="flex-1 mx-3 sm:mx-4">
                    <h3 className="text-lg font-semibold text-yellow-900">Bons cadeaux</h3>
                    <p className="mt-1 text-sm text-yellow-800/70 sm:block hidden">
                      Organisez la gestion de vos bons cadeaux
                    </p>
                  </div>
                  <div className="flex items-center">
                    <svg className="h-5 w-5 text-yellow-400 sm:hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    <span className="hidden sm:inline-flex items-center text-sm font-medium text-yellow-600">
                      Gérer
                      <svg className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="max-w-md mx-auto bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-sm">
                <div className="flex justify-center mb-6">
                  <div className="rounded-full bg-rose-100 p-4">
                    <svg className="h-8 w-8 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                </div>
                <h2 className="text-xl font-semibold text-rose-900 mb-2">Accès sécurisé</h2>
                <p className="text-rose-800/80 mb-6">
                  Connectez-vous avec votre compte pour accéder à votre espace personnel
                </p>
                <div className="flex justify-center space-x-4">
                  <button 
                    onClick={async () => {
                      console.log('Bouton de connexion cliqué');
                      try {
                        const result = await signinWithGoogle();
                        console.log('Résultat de la connexion:', result);
                      } catch (error) {
                        console.error('Erreur lors de la connexion:', error);
                      }
                    }}
                    className="px-6 py-2 bg-rose-600 text-white rounded-full text-sm font-medium hover:bg-rose-700 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500"
                  >
                    Se connecter
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pied de page */}
      <footer className="w-full border-t border-rose-200 bg-white/50 backdrop-blur-sm py-4">
        <div className="w-full px-4 sm:px-6">
          <div className="flex flex-col items-center space-y-4">
            <p className="text-center text-sm text-rose-800/60">
              &copy; {new Date().getFullYear()} CosmaConnect. Tous droits réservés.
            </p>
            {user && (
              <button
                onClick={handleLogout}
                className="text-sm text-rose-600 hover:text-rose-800 transition-colors focus:outline-none"
              >
                Déconnexion
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
