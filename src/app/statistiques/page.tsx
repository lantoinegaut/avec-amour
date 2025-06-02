'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/firebase';
import { FicheClient } from '@/types';

interface Prestation {
  id?: string;
  date: string | { seconds: number; nanoseconds: number } | Date;
  nom?: string;
  description?: string;
  duree?: number;
  prix: number | string;
  moyenPaiement?: string;
  createdAt?: string | { seconds: number; nanoseconds: number } | Date;
  updatedAt?: string | { seconds: number; nanoseconds: number } | Date;
}
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface AuthContextType {
  user: {
    uid: string;
    displayName: string | null;
    email: string | null;
  } | null;
  signinWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

type Periode = 'jour' | 'semaine' | 'mois' | 'annee';

// Fonction utilitaire pour formater les dates
const formatDate = (date: Date): string => {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
};

// Fonction pour obtenir les dates de début et de fin d'une période
const getPeriodeDates = (periode: Periode, dateReference: Date = new Date()): { debut: Date; fin: Date; libelle: string } => {
  const debut = new Date(dateReference);
  const fin = new Date(dateReference);
  let libelle = '';

  switch (periode) {
    case 'jour':
      debut.setHours(0, 0, 0, 0);
      fin.setHours(23, 59, 59, 999);
      libelle = `${formatDate(debut)}`;
      break;
    case 'semaine':
      // Premier jour de la semaine (lundi)
      const jour = debut.getDay();
      const diff = debut.getDate() - jour + (jour === 0 ? -6 : 1);
      debut.setDate(diff);
      debut.setHours(0, 0, 0, 0);
      // Dernier jour de la semaine (dimanche)
      fin.setDate(debut.getDate() + 6);
      fin.setHours(23, 59, 59, 999);
      libelle = `${formatDate(debut)} - ${formatDate(fin)}`;
      break;
    case 'mois':
      // Premier jour du mois
      debut.setDate(1);
      debut.setHours(0, 0, 0, 0);
      // Dernier jour du mois
      fin.setMonth(fin.getMonth() + 1, 0);
      fin.setHours(23, 59, 59, 999);
      libelle = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(debut);
      libelle = libelle.charAt(0).toUpperCase() + libelle.slice(1); // Majuscule au premier caractère
      break;
    case 'annee':
      // Premier jour de l'année
      debut.setMonth(0, 1);
      debut.setHours(0, 0, 0, 0);
      // Dernier jour de l'année
      fin.setMonth(11, 31);
      fin.setHours(23, 59, 59, 999);
      libelle = `Année ${debut.getFullYear()}`;
      break;
  }

  return { debut, fin, libelle };
};

type PaiementDetails = {
  montant: number;
  count: number;
};

type PaiementParMethode = {
  espece: PaiementDetails;
  wero: PaiementDetails;
  cheque: PaiementDetails;
};

interface ClientFiche extends Omit<FicheClient, 'prestations'> {
  email: string;
  adresse: string;
  notes: string;
  prestations?: Prestation[];
}

interface ClientFrequent {
  nom: string;
  prenom: string;
  nbPrestations: number;
}

type FinanceStats = {
  totalPrestations: number;
  totalCA: number;
  totalPrestationsCount: number;
  moyennePrestation: number;
  nouveauxClients: number;
  clientsFrequents: ClientFrequent[];  // Top 5 des clients les plus fréquents
  paiements: PaiementParMethode;
  periode: {
    debut: Date;
    fin: Date;
    libelle: string;
  };
};



export default function GestionFinances() {
  const { user, logout } = useAuth() as AuthContextType;
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [periode, setPeriode] = useState<Periode>('mois');
  const [dateReference, setDateReference] = useState<Date>(new Date());
  const [stats, setStats] = useState<FinanceStats>({
    totalPrestations: 0,
    totalCA: 0,
    totalPrestationsCount: 0,
    moyennePrestation: 0,
    nouveauxClients: 0,
    clientsFrequents: [],
    paiements: {
      espece: { montant: 0, count: 0 },
      wero: { montant: 0, count: 0 },
      cheque: { montant: 0, count: 0 },
    },
    periode: getPeriodeDates('mois', new Date()),
  });

  // Fonction pour changer de période
  const changerPeriode = (nouvellePeriode: Periode) => {
    setPeriode(nouvellePeriode);
    // Réinitialiser la date de référence à aujourd'hui pour la nouvelle période
    setDateReference(new Date());
  };

  // Fonction pour naviguer entre les périodes
  const naviguerPeriode = (direction: 'precedent' | 'suivant') => {
    const newDate = new Date(dateReference);
    const delta = direction === 'precedent' ? -1 : 1;

    switch (periode) {
      case 'jour':
        newDate.setDate(newDate.getDate() + delta);
        break;
      case 'semaine':
        newDate.setDate(newDate.getDate() + (7 * delta));
        break;
      case 'mois':
        newDate.setMonth(newDate.getMonth() + delta);
        break;
      case 'annee':
        newDate.setFullYear(newDate.getFullYear() + delta);
        break;
    }

    setDateReference(newDate);
  };

  useEffect(() => {
    // Fonction utilitaire pour parser différentes représentations de dates
    const parseDate = (dateValue: any): Date | null => {
      if (!dateValue) return null;
      
      try {
        // Si c'est un objet avec des secondes (Timestamp Firestore brut)
        if (dateValue && typeof dateValue === 'object' && 'seconds' in dateValue) {
          return new Date((dateValue as any).seconds * 1000);
        }
        // Si c'est une chaîne de caractères
        else if (typeof dateValue === 'string') {
          const parsedDate = new Date(dateValue);
          return isNaN(parsedDate.getTime()) ? null : parsedDate;
        }
        // Si c'est déjà un objet Date
        else if (dateValue instanceof Date) {
          return dateValue;
        }
        // Autres cas (essayer de créer une date directement)
        else {
          const parsedDate = new Date(dateValue as any);
          return isNaN(parsedDate.getTime()) ? null : parsedDate;
        }
      } catch (error) {
        console.error('Erreur lors du parsing de la date:', dateValue, error);
        return null;
      }
    };

    const loadFinances = async () => {
      if (!user) return;
      
      try {
        setLoading(true);
        console.log('=== DÉBUT CHARGEMENT DES DONNÉES ===');
        console.log('Période sélectionnée:', periode);
        console.log('Date de référence:', dateReference);
        
        // Récupérer les fiches clients avec les prestations
        const fiches = await api.getFichesClientesByUser(user.uid) as unknown as ClientFiche[];
        const { debut, fin, libelle } = getPeriodeDates(periode, dateReference);
        
        console.log('=== PÉRIODE ANALYSÉE ===');
        console.log('Début:', debut);
        console.log('Fin:', fin);
        console.log('Libellé:', libelle);
        
        // Afficher le nombre de fiches récupérées
        console.log(`\n=== FICHES CLIENTS RÉCUPÉRÉES (${fiches.length}) ===`);
        
        // Initialiser les totaux
        let totalCA = 0;
        let totalPrestationsCount = 0;
        let fichesAvecPrestations = 0;
        let nouveauxClients = 0;
        const clientsMap = new Map<string, {nom: string, prenom: string, count: number, ca: number}>();
        
        // Initialiser les totaux par méthode de paiement
        const paiements: PaiementParMethode = {
          espece: { montant: 0, count: 0 },
          wero: { montant: 0, count: 0 },
          cheque: { montant: 0, count: 0 },
        };
        
        // Initialiser les totaux par type de prestation
        const sommesParPrestation = new Map<string, { montant: number, count: number }>();
        
        // Afficher la structure des 3 premières fiches
        if (fiches.length > 0) {
          console.log('\n=== STRUCTURE DES FICHES ===');
          fiches.slice(0, Math.min(3, fiches.length)).forEach((fiche, idx) => {
            console.log(`\n--- Fiche ${idx + 1} ---`);
            console.log('Nom complet:', `${fiche.prenom || ''} ${fiche.nom || ''}`.trim() || 'Inconnu');
            console.log('ID:', fiche.id);
            console.log('A des prestations:', 'prestations' in fiche ? 'Oui' : 'Non');
            
            if ('prestations' in fiche && Array.isArray(fiche.prestations)) {
              console.log(`Nombre de prestations: ${fiche.prestations.length}`);
              if (fiche.prestations.length > 0) {
                console.log('Première prestation:', JSON.parse(JSON.stringify(fiche.prestations[0])));
              }
            }
          });
        } else {
          console.log('Aucune fiche client trouvée pour cet utilisateur');
        }
        
        // Calculer la date d'il y a 24h pour les nouveaux clients
        const date24hAvant = new Date();
        date24hAvant.setDate(date24hAvant.getDate() - 1);
        
        console.log('=== DÉBUT ANALYSE DES FICHES ===');
        console.log('Période sélectionnée:', { 
          debut: debut.toISOString(),
          fin: fin.toISOString() 
        });

        // Afficher la structure complète de la première fiche pour référence
        if (fiches.length > 0) {
          console.log('Structure de la première fiche:', JSON.parse(JSON.stringify(fiches[0])));
        }

        // Afficher la structure des fiches pour référence
        console.log('=== STRUCTURE DES DONNÉES ===');
        console.log(`Nombre total de fiches: ${fiches.length}`);
        
        if (fiches.length > 0) {
          console.log('\n=== PREMIÈRE FICHE ===');
          console.log('Clés:', Object.keys(fiches[0]));
          
          // Afficher les 3 premières fiches pour vérifier la structure
          (fiches as ClientFiche[]).slice(0, 3).forEach((fiche: ClientFiche, idx: number) => {
            console.log(`\n--- Fiche ${idx + 1} ---`);
            console.log('Nom complet:', `${fiche.prenom || ''} ${fiche.nom || ''}`.trim() || 'Inconnu');
            console.log('Date de création:', fiche.createdAt || 'Non spécifiée');
            console.log('A des prestations:', 'prestations' in fiche ? 'Oui' : 'Non');
            
            if ('prestations' in fiche) {
              const prestations = (fiche as any).prestations;
              console.log(`Type de prestations: ${typeof prestations}`);
              if (Array.isArray(prestations)) {
                console.log(`Nombre de prestations: ${prestations.length}`);
                if (prestations.length > 0) {
                  console.log('Exemple de prestation:', JSON.parse(JSON.stringify(prestations[0])));
                }
              }
            }
          });
        }

                // Parcourir toutes les fiches pour compter les nouveaux clients et analyser les prestations
        for (const fiche of fiches) {
          console.log('\n=== TRAITEMENT FICHE ===');
          console.log('Client:', fiche.prenom || 'Sans prénom', fiche.nom || 'Sans nom');
          console.log('ID Client:', fiche.id);
          
          // Vérifier si la fiche est un nouveau client (créé dans la période)
          if (fiche.createdAt) {
            try {
              const dateCreation = parseDate(fiche.createdAt);
              if (dateCreation && dateCreation >= debut && dateCreation <= fin) {
                console.log('Nouveau client détecté dans la période');
                nouveauxClients++;
              }
            } catch (error) {
              console.error('Erreur lors de l\'analyse de la date de création:', error);
            }
          }
          
          // Vérifier si la fiche a des prestations
          if (!('prestations' in fiche) || !Array.isArray(fiche.prestations)) {
            console.log('Aucune prestation trouvée pour ce client');
            continue; // Passer au client suivant
          }
          
          // Traitement des prestations
          const prestationsFiltrees = (fiche.prestations as Prestation[]).filter(prestation => {
            if (!prestation.date) return false;
            const datePrestation = parseDate(prestation.date);
            return datePrestation && datePrestation >= debut && datePrestation <= fin;
          });
          
          if (prestationsFiltrees.length > 0) {
            // Calculer le CA pour cette fiche
            const caFiche = prestationsFiltrees.reduce((total: number, p: Prestation) => {
              const prix = typeof p.prix === 'number' ? p.prix : 0;
              return total + Number(prix);
            }, 0);
            
            // Mettre à jour les totaux
            totalCA += caFiche;
            totalPrestationsCount += prestationsFiltrees.length;
            fichesAvecPrestations++;
            
            // Mettre à jour le client fréquent
            const clientId = `${fiche.prenom || ''} ${fiche.nom || ''}`.trim() || 'Inconnu';
            const clientExistant = clientsMap.get(clientId) || { 
              nom: fiche.nom || '', 
              prenom: fiche.prenom || '', 
              count: 0,
              ca: 0 
            };
            
            clientsMap.set(clientId, {
              ...clientExistant,
              count: clientExistant.count + prestationsFiltrees.length,
              ca: clientExistant.ca + caFiche
            });
            
            // Mettre à jour les paiements et les totaux par type de prestation
            prestationsFiltrees.forEach((p: Prestation) => {
              const methode = (p.moyenPaiement || 'espece').toLowerCase() as keyof PaiementParMethode;
              const nomPrestation = p.nom || 'Sans nom';
              const prix = typeof p.prix === 'number' ? p.prix : 0;
              
              // Mise à jour des paiements par méthode
              if (paiements[methode]) {
                paiements[methode].montant += Number(prix);
                paiements[methode].count++;
              }
              
              // Mise à jour des totaux par type de prestation
              const prestationExistante = sommesParPrestation.get(nomPrestation) || { montant: 0, count: 0 };
              sommesParPrestation.set(nomPrestation, {
                montant: prestationExistante.montant + Number(prix),
                count: prestationExistante.count + 1
              });
            });
          }
        }
        
        // Calculer la moyenne par prestation
        const moyennePrestation = fichesAvecPrestations > 0 ? totalCA / fichesAvecPrestations : 0;
        
        // Afficher les totaux par type de prestation dans la console
        console.log('\n=== DÉBUT LOGS PRESTATIONS ===');
        console.log('=== DÉBOGAGE ===');
        console.log('Taille de sommesParPrestation:', sommesParPrestation.size);
        console.log('Total CA:', totalCA);
        console.log('Total prestations:', totalPrestationsCount);
        console.log('Période:', libelle);
        console.log('Début:', debut.toISOString().split('T')[0]);
        console.log('Fin:', fin.toISOString().split('T')[0]);
        console.log('---');
        
        // Afficher toutes les entrées de sommesParPrestation
        console.log('=== SOMMES PAR PRESTATION (brut) ===');
        sommesParPrestation.forEach((value, key) => {
          console.log(`Prestation: ${key}`, value);
        });
        
        // Trier par montant décroissant
        const prestationsTriees = Array.from(sommesParPrestation.entries())
          .sort((a, b) => b[1].montant - a[1].montant);
          
        console.log('=== PRESTATIONS TRIÉES ===');
        // Afficher chaque type de prestation avec son total
        prestationsTriees.forEach(([nom, { montant, count }]) => {
          console.log(`${nom}: ${count} prestation(s) - ${montant.toFixed(2)} €`);
        });
        
        console.log('---');
        console.log(`TOTAL: ${totalCA.toFixed(2)} € (${totalPrestationsCount} prestations)`);
        console.log('=== FIN LOGS PRESTATIONS ===\n');
        
        // Convertir en tableau et trier les clients fréquents
        const clientsFrequents = Array.from(clientsMap.entries())
          .filter(([_, client]) => client.count > 0)
          .sort((a, b) => b[1].count - a[1].count)
          .slice(0, 5)
          .map(([_, client]) => ({
            nom: client.nom,
            prenom: client.prenom,
            nbPrestations: client.count,
            ca: client.ca
          }));
        
        setStats({
          totalPrestations: fichesAvecPrestations,
          totalCA,
          totalPrestationsCount,
          moyennePrestation,
          nouveauxClients,
          clientsFrequents,
          paiements,
          periode: { debut, fin, libelle }
        });
        
        setError(null);
      } catch (err) {
        console.error('Erreur lors du chargement des finances:', err);
        setError('Erreur lors du chargement des données financières');
      } finally {
        setLoading(false);
      }
    };
    
    loadFinances();
  }, [user, periode, dateReference]);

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
            onClick={() => window.location.href = '/'}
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
            <h1 className="text-2xl font-bold text-rose-800">Statistiques</h1>
            <div className="w-10"></div> {/* Pour équilibrer le flex */}
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1">
        <div className="mb-8">
          
          {/* Sélecteur de type de période */}
          <div className="mb-6 w-full flex justify-center">
            <div className="inline-flex rounded-xl bg-white/50 backdrop-blur-sm p-1.5 border border-rose-100 shadow-sm">
              {(['jour', 'semaine', 'mois', 'annee'] as Periode[]).map((p) => (
                <button
                  key={p}
                  onClick={() => changerPeriode(p)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                    periode === p 
                      ? 'bg-white text-rose-700 shadow-sm ring-1 ring-rose-100' 
                      : 'text-rose-600 hover:bg-white/50'
                  }`}
                >
                  {p === 'jour' ? 'Jour' : 
                   p === 'semaine' ? 'Semaine' : 
                   p === 'mois' ? 'Mois' : 
                   'Année'}
                </button>
              ))}
            </div>
          </div>
          
          {/* Sélecteur de période */}
          <div className="flex items-center justify-between bg-white/80 backdrop-blur-sm rounded-xl shadow-sm p-3 border border-rose-100 mb-8">
            <button 
              onClick={() => naviguerPeriode('precedent')}
              className="p-2 rounded-full hover:bg-rose-50 text-rose-600 transition-colors"
              aria-label="Période précédente"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            
            <div className="text-center px-4">
              <p className="text-lg font-semibold text-rose-900">
                {stats.periode.libelle}
              </p>
            </div>
            
            <button 
              onClick={() => naviguerPeriode('suivant')}
              className="p-2 rounded-full hover:bg-rose-50 text-rose-600 transition-colors"
              aria-label="Période suivante"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
        
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-500"></div>
            <p className="ml-4 text-rose-800/70">Chargement des données...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl shadow-sm max-w-2xl mx-auto flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium">Une erreur est survenue</h3>
              <p className="text-sm text-red-600 mt-1">{error}</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Carte Nombre de prestations */}
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-sm overflow-hidden border border-rose-100 hover:shadow-md ">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-sm font-medium text-rose-700/80">Prestations effectuées</p>
                    <h3 className="text-2xl font-bold text-rose-900">
                      {stats.totalPrestationsCount.toLocaleString('fr-FR')}
                    </h3>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                </div>
                <div className="mt-2">
                  <p className="text-sm text-rose-700/80">
                    sur <span className="font-semibold text-rose-900">{stats.totalPrestations}</span> fiches clients
                  </p>
                </div>
              </div>
            </div>
            
            {/* Carte Nouveaux clients */}
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-sm overflow-hidden border border-rose-100 hover:shadow-md">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-sm font-medium text-rose-700/80">Nouveaux clients</p>
                    <h3 className="text-2xl font-bold text-rose-900">
                      {stats.nouveauxClients.toLocaleString('fr-FR')}
                    </h3>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-2">
                  <p className="text-sm text-rose-700/80">
                    Nouveaux clients sur la période
                  </p>
                </div>
              </div>
            </div>

            {/* Carte Clients les plus fréquents */}
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-sm overflow-hidden border border-rose-100 hover:shadow-md">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-sm font-medium text-rose-700/80">Clients les plus fréquents</p>
                    <h3 className="text-2xl font-bold text-rose-900">
                      Top {Math.min(5, stats.clientsFrequents.length)}
                    </h3>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-50 text-purple-600">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                  </div>
                </div>
                
                {stats.clientsFrequents.length > 0 ? (
                  <div className="space-y-3 mt-4">
                    {stats.clientsFrequents.map((client, index) => (
                      <div key={`${client.prenom}-${client.nom}-${index}`} className="flex justify-between items-center py-2 border-b border-rose-50 last:border-0">
                        <div className="flex items-center">
                          <span className="w-6 h-6 flex items-center justify-center bg-rose-100 text-rose-800 rounded-full text-xs font-medium mr-2">
                            {index + 1}
                          </span>
                          <span className="font-medium text-gray-600">
                            {client.prenom} {client.nom}
                          </span>
                        </div>
                        <span className="bg-rose-100 text-rose-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
                          {client.nbPrestations} prestation{client.nbPrestations > 1 ? 's' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-rose-700/60 italic">Aucun client fréquent pour le moment</p>
                )}
                
                <div className="mt-4">
                  <p className="text-xs text-rose-700/60">
                    Basé sur le nombre de prestations sur la période
                  </p>
                </div>
              </div>
            </div>
            <p className="text-center text-sm text-rose-700/60">Fréquence des rendez-vous</p>
            <p className="text-center text-sm text-rose-700/60">Jours, semaines, mois les plus chargés</p>
          </div>
        )}
      </div>
      
      {/* Pied de page */}
      <footer className="w-full border-t border-rose-200 bg-white/50 backdrop-blur-sm py-4 mt-8">
        <div className="w-full px-4 sm:px-6">
          <div className="flex flex-col items-center space-y-4">
            <p className="text-center text-sm text-rose-800/60">
              © {new Date().getFullYear()} MyEsthetics. Tous droits réservés.
            </p>
            <button
              onClick={async () => {
                try {
                  await logout();
                } catch (error) {
                  console.error("Erreur lors de la déconnexion:", error);
                }
              }}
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
