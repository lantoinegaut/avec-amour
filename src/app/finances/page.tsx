'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { User } from 'firebase/auth';
import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type Periode = 'jour' | 'semaine' | 'mois' | 'annee';

// Fonction utilitaire pour formater les dates
const formatDate = (date: Date): string => {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

// Fonction utilitaire pour mettre en majuscule la première lettre de chaque mot
const capitalizeWords = (str: string): string => {
  if (!str) return '';
  // Liste des mots à ne pas mettre en majuscule (sauf en première position)
  const smallWords = ['de', 'la', 'le', 'et', 'à', 'en', 'du', 'des'];
  
  return str
    .toLowerCase()
    .split(' ')
    .map((word, index) => {
      // Ne pas mettre en majuscule les petits mots, sauf s'ils sont en première position
      if (index > 0 && smallWords.includes(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
};

export default function GestionFinances() {
  const { user } = useAuth();
  const [periode, setPeriode] = useState<Periode>('mois');
  const [dateReference, setDateReference] = useState<Date>(new Date());
  const [loading, setLoading] = useState<boolean>(true);
  // États pour les totaux globaux
  const [bonsValeur, setBonsValeur] = useState<{
    total: number;
    parMoyen: Record<string, number>;
  }>({ total: 0, parMoyen: {} });
  
  const [bonsPrestation, setBonsPrestation] = useState<{
    total: number;
    parMoyen: Record<string, number>;
  }>({ total: 0, parMoyen: {} });
  
  // États pour le détail des paiements
  const [paiementsDirects, setPaiementsDirects] = useState<{
    total: number;
    parMoyen: Record<string, number>;
  }>({ total: 0, parMoyen: {} });
  
  const [complementsPaiement, setComplementsPaiement] = useState<{
    total: number;
    parMoyen: Record<string, number>;
  }>({ total: 0, parMoyen: {} });
  
  // État pour stocker les détails des prestations
  const [detailsPrestations, setDetailsPrestations] = useState<Array<{
    client: string;
    type: string;
    date: Date;
    prix: number;
    moyenPaiement: string;
    montantBonCadeau?: number;
    deuxiemeMoyenPaiement?: string;
    complementPaiement?: number;
  }>>([]);
  
  const [error, setError] = useState<string | null>(null);
  const [expandedPayments, setExpandedPayments] = useState<Record<string, boolean>>({});

  // Toggle payment method details
  const togglePaymentDetails = (moyen: string) => {
    setExpandedPayments(prev => ({
      ...prev,
      [moyen]: !prev[moyen]
    }));
  };

  // Fonction pour changer de période
  const changerPeriode = (nouvellePeriode: Periode) => {
    setPeriode(nouvellePeriode);
    setDateReference(new Date());
  };

  // Fonction pour obtenir les dates de début et de fin selon la période
  const getDateRange = () => {
    const start = new Date(dateReference);
    const end = new Date(dateReference);
    
    switch (periode) {
      case 'jour':
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        break;
      case 'semaine':
        // Début de la semaine (lundi)
        const day = start.getDay();
        const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Ajuste pour lundi
        const monday = new Date(start);
        monday.setDate(diff);
        monday.setHours(0, 0, 0, 0);
        
        // Fin de la semaine (dimanche)
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);
        
        start.setTime(monday.getTime());
        end.setTime(sunday.getTime());
        break;
      case 'mois':
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        end.setMonth(end.getMonth() + 1, 0);
        end.setHours(23, 59, 59, 999);
        break;
      case 'annee':
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
        end.setMonth(11, 31);
        end.setHours(23, 59, 59, 999);
        break;
    }
    
    return { start, end };
  };

  // Récupérer les totaux des bons cadeaux
  const fetchTotauxBonsCadeaux = async () => {
    if (!user) {
      setError('Veuillez vous connecter pour voir les statistiques');
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const { start, end } = getDateRange();
      const bonsCadeauxRef = collection(db, 'bonsCadeaux');
      
      // Requête pour les bons de l'utilisateur
      const q = query(
        bonsCadeauxRef,
        where('userId', '==', user.uid)
      );
      
      // Récupérer les bons cadeaux
      const queryBonsCadeaux = await getDocs(q);
      let totalValeur = 0;
      let totalPrestation = 0;
      
      // Récupérer les fiches clients pour les prestations
      const fichesRef = collection(db, 'fichesClientes');
      const qFiches = query(fichesRef, where('userId', '==', user.uid));
      const queryFiches = await getDocs(qFiches);
      
      // Initialisation des objets pour stocker les paiements par moyen
      const paiementsDirectsData = { total: 0, parMoyen: {} as Record<string, number> };
      const complementsPaiementData = { total: 0, parMoyen: {} as Record<string, number> };
      
      // Initialisation des objets pour stocker les bons par type et moyen de paiement
      const bonsValeurData = { total: 0, parMoyen: {} as Record<string, number> };
      const bonsPrestationData = { total: 0, parMoyen: {} as Record<string, number> };
      
      // Calculer les totaux des bons cadeaux
      queryBonsCadeaux.forEach((doc) => {
        const bon = doc.data();
        const dateAchat = bon.dateAchat?.toDate ? bon.dateAchat.toDate() : new Date(bon.createdAt?.seconds * 1000 || bon.createdAt);
        
        // Vérifier si la date est dans l'intervalle
        if (dateAchat >= start && dateAchat <= end) {
          const moyenPaiement = bon.moyenPaiement || 'non spécifié';
          
          if (bon.type === 'valeur') {
            const montant = Number(bon.montant) || 0;
            bonsValeurData.total += montant;
            bonsValeurData.parMoyen[moyenPaiement] = (bonsValeurData.parMoyen[moyenPaiement] || 0) + montant;
          } else if (bon.type === 'prestation') {
            const montant = Number(bon.prixPrestation) || 0;
            bonsPrestationData.total += montant;
            bonsPrestationData.parMoyen[moyenPaiement] = (bonsPrestationData.parMoyen[moyenPaiement] || 0) + montant;
          }
        }
      });
      
      setBonsValeur(bonsValeurData);
      setBonsPrestation(bonsPrestationData);
      
      // Initialiser un tableau pour stocker les détails des prestations
      const newDetailsPrestations: Array<{
        client: string;
        type: string;
        date: Date;
        prix: number;
        moyenPaiement: string;
        montantBonCadeau?: number;
        deuxiemeMoyenPaiement?: string;
        complementPaiement?: number;
      }> = [];
      
      // Calculer les paiements directs et les compléments
      queryFiches.forEach((docFiche) => {
        const fiche = docFiche.data();
        const prestations = fiche.prestations || [];
        const nomClient = `${fiche.prenom || ''} ${fiche.nom || ''}`.trim() || 'Client inconnu';
        
        prestations.forEach((prestation: any) => {
          const datePrestation = new Date(prestation.date);
          
          // Vérifier si la date est dans l'intervalle
          if (datePrestation >= start && datePrestation <= end) {
            // Paiement direct (pas de bon cadeau)
          if (prestation.moyenPaiement !== 'boncadeau') {
              const montant = Number(prestation.prix) || 0;
              let moyen = prestation.moyenPaiement || 'non spécifié';
              
              // Si le montant est à 0, on le met dans la catégorie 'Déjà payée'
              if (montant === 0) {
                moyen = 'déjà payée';
              } else {
                moyen = moyen.toLowerCase();
              }
              
              paiementsDirectsData.total += montant;
              paiementsDirectsData.parMoyen[moyen] = (paiementsDirectsData.parMoyen[moyen] || 0) + montant;
            }
            
            // Ajouter les détails de la prestation pour le log
            const datePrestation = new Date(prestation.date);
            let prixPrestation = Number(prestation.prix) || 0;
            let moyenPaiementPrestation = prestation.moyenPaiement || 'non spécifié';
            
            // Si le prix est 0, on utilise la catégorie 'Déjà payée'
            if (prixPrestation === 0) {
              moyenPaiementPrestation = 'déjà payée';
            }
            
            newDetailsPrestations.push({
              client: nomClient,
              type: prestation.nom || 'Non spécifié',
              date: datePrestation,
              prix: prixPrestation,
              moyenPaiement: moyenPaiementPrestation,
              montantBonCadeau: prestation.moyenPaiement === 'boncadeau' ? Number(prestation.montantBonCadeauUtilise) || 0 : undefined,
              deuxiemeMoyenPaiement: prestation.deuxiemeMoyenPaiement,
              complementPaiement: prestation.montantDeuxiemePaiement ? Number(prestation.montantDeuxiemePaiement) : undefined
            });
            
            // Complément de paiement (bon cadeau + autre moyen)
            if (prestation.moyenPaiement === 'boncadeau') {
              const prixTotal = prixPrestation;
              const montantBonCadeau = Number(prestation.montantBonCadeauUtilise) || 0;
              const montantDeuxiemePaiement = Number(prestation.montantDeuxiemePaiement) || 0;
              const deuxiemeMoyen = String(prestation.deuxiemeMoyenPaiement || '').trim().toLowerCase();
              
              // Calculer le montant du complément
              // 1. Utiliser montantDeuxiemePaiement s'il est défini
              // 2. Sinon, calculer la différence entre le prix total et le montant du bon
              let montantComplement = 0;
              
              if (prestation.montantDeuxiemePaiement !== undefined && prestation.montantDeuxiemePaiement !== null) {
                montantComplement = Number(prestation.montantDeuxiemePaiement) || 0;
              } else if (prixTotal > montantBonCadeau) {
                montantComplement = prixTotal - montantBonCadeau;
              }
              

              
              // Vérifier s'il y a un complément à enregistrer
              if (montantComplement > 0) {
                // Récupérer le moyen de paiement complémentaire
                let moyen = deuxiemeMoyen || 'non spécifié';
                
                // Si pas de moyen défini mais qu'il y a un complément, on met 'espèce' par défaut
                if (moyen === 'non spécifié' || moyen === 'undefined') {
                  moyen = 'espèce';
                }
                
                // Nettoyer le nom du moyen de paiement
                moyen = moyen.trim().toLowerCase();
                
                // Vérifier que le moyen de paiement est valide
                if (moyen && moyen !== 'boncadeau') {

                  complementsPaiementData.total += montantComplement;
                  complementsPaiementData.parMoyen[moyen] = (complementsPaiementData.parMoyen[moyen] || 0) + montantComplement;
                }
              }
            }
          }
        });
      });
      
      // Trier les prestations par date (du plus récent au plus ancien)
      const prestationsTriees = [...newDetailsPrestations].sort((a, b) => b.date.getTime() - a.date.getTime());
      setDetailsPrestations(prestationsTriees);
      
      // Afficher le rapport détaillé des prestations
      console.log('\n=== RAPPORT DÉTAILLÉ DES PRESTATIONS ===');
      console.log(`Période: du ${formatDate(start)} au ${formatDate(end)}`);
      console.log('---\n');
      
      detailsPrestations.forEach((presta, index) => {
        console.log(`PRESTATION #${index + 1}`);
        console.log(`Client: ${presta.client}`);
        console.log(`Type: ${presta.type}`);
        console.log(`Date: ${formatDate(presta.date)}`);
        console.log(`Prix: ${presta.prix.toFixed(2)} €`);
        
        if (presta.moyenPaiement === 'boncadeau') {
          console.log('Mode de paiement: Bon cadeau');
          console.log(`- Montant bon: ${(presta.montantBonCadeau || 0).toFixed(2)} €`);
          
          if (presta.deuxiemeMoyenPaiement) {
            console.log(`- Complément: ${(presta.complementPaiement || 0).toFixed(2)} € (${presta.deuxiemeMoyenPaiement})`);
          }
          
          const totalPaye = (presta.montantBonCadeau || 0) + (presta.complementPaiement || 0);
          if (Math.abs(totalPaye - presta.prix) > 0.01) {
            console.warn(`ATTENTION: Incohérence de paiement - Total payé: ${totalPaye.toFixed(2)} € / Prix: ${presta.prix.toFixed(2)} €`);
          }
        } else {
          console.log(`Mode de paiement: ${presta.moyenPaiement}`);
        }
        
        console.log('---');
      });
      
      // Afficher un résumé des paiements
      console.log('\n=== RÉSUMÉ DES PAIEMENTS ===');
      console.log(`Total des prestations: ${detailsPrestations.length}`);
      console.log(`Montant total: ${detailsPrestations.reduce((sum, p) => sum + p.prix, 0).toFixed(2)} €`);
      
      // Grouper par mode de paiement
      const paiementsParMethode = detailsPrestations.reduce((acc, presta) => {
        if (presta.moyenPaiement === 'boncadeau') {
          acc['Bon cadeau'] = (acc['Bon cadeau'] || 0) + (presta.montantBonCadeau || 0);
          if (presta.deuxiemeMoyenPaiement) {
            acc[presta.deuxiemeMoyenPaiement] = (acc[presta.deuxiemeMoyenPaiement] || 0) + (presta.complementPaiement || 0);
          }
        } else {
          acc[presta.moyenPaiement] = (acc[presta.moyenPaiement] || 0) + presta.prix;
        }
        return acc;
      }, {} as Record<string, number>);
      
      console.log('\nRÉPARTITION PAR MODE DE PAIEMENT:');
      Object.entries(paiementsParMethode).forEach(([methode, montant]) => {
        console.log(`- ${methode}: ${montant.toFixed(2)} €`);
      });
      
      console.log('\n=== FIN DU RAPPORT ===\n');
      
      setPaiementsDirects(paiementsDirectsData);
      setComplementsPaiement(complementsPaiementData);
    } catch (err: any) {
      console.error('Erreur lors de la récupération des données:', err);
      setError('Erreur lors du chargement des données. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  // Charger les données au chargement et quand la période change
  useEffect(() => {
    fetchTotauxBonsCadeaux();
  }, [periode, dateReference, user]);

  // Fonction pour naviguer entre les périodes
  const naviguerPeriode = (direction: 'precedent' | 'suivant') => {
    const delta = direction === 'precedent' ? -1 : 1;
    const newDate = new Date(dateReference);
    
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

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 to-rose-100 flex flex-col">
      {!user ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-sm text-center">
            <h2 className="text-xl font-semibold text-rose-800 mb-4">Accès non autorisé</h2>
            <p className="text-rose-600 mb-6">Veuillez vous connecter pour accéder à cette page.</p>
            <Link 
              href="/login" 
              className="inline-flex items-center justify-center px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700 transition-colors"
              title="Se connecter"
            >
              Se connecter
            </Link>
          </div>
        </div>
      ) : (
        <>
          <header className="w-full bg-white/80 backdrop-blur-sm shadow-sm">
            <div className="w-full px-4 sm:px-6 py-4 flex items-center justify-between">
              <Link 
                href="/" 
                className="p-2 -ml-2 text-rose-600 hover:bg-rose-50 rounded-full transition-colors"
                title="Retour à l'accueil"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
              <h1 className="text-2xl font-bold text-rose-800">Finances</h1>
              <div className="w-10"></div> {/* Pour équilibrer le flex */}
            </div>
          </header>

          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1">
            <div className="mb-8">
              <div className="mb-6 w-full">
                <div className="max-w-2xl mx-auto bg-white/80 backdrop-blur-sm rounded-2xl p-2 shadow-sm border border-rose-100">
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      onClick={() => changerPeriode('jour')}
                      className={`flex flex-col items-center p-3 rounded-xl transition-all ${
                        periode === 'jour'
                          ? 'bg-rose-50 text-rose-700 shadow-sm ring-1 ring-rose-200'
                          : 'text-rose-600 hover:bg-rose-50/50'
                      }`}
                    >
                      <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="text-xs font-medium">Jour</span>
                    </button>
                    
                    <button
                      onClick={() => changerPeriode('semaine')}
                      className={`flex flex-col items-center p-3 rounded-xl transition-all ${
                        periode === 'semaine'
                          ? 'bg-rose-50 text-rose-700 shadow-sm ring-1 ring-rose-200'
                          : 'text-rose-600 hover:bg-rose-50/50'
                      }`}
                    >
                      <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7h.01M3 4h18v16a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm4 3v4m0 4v4m8-8v4m0 4v4m-4-8v4m0 4v4" />
                      </svg>
                      <span className="text-xs font-medium">Semaine</span>
                    </button>
                    
                    <button
                      onClick={() => changerPeriode('mois')}
                      className={`flex flex-col items-center p-3 rounded-xl transition-all ${
                        periode === 'mois'
                          ? 'bg-rose-50 text-rose-700 shadow-sm ring-1 ring-rose-200'
                          : 'text-rose-600 hover:bg-rose-50/50'
                      }`}
                    >
                      <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="text-xs font-medium">Mois</span>
                    </button>
                    
                    <button
                      onClick={() => changerPeriode('annee')}
                      className={`flex flex-col items-center p-3 rounded-xl transition-all ${
                        periode === 'annee'
                          ? 'bg-rose-50 text-rose-700 shadow-sm ring-1 ring-rose-200'
                          : 'text-rose-600 hover:bg-rose-50/50'
                      }`}
                    >
                      <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                      </svg>
                      <span className="text-xs font-medium">Année</span>
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-sm border border-rose-100 overflow-hidden mb-8">
                <div className="flex items-center justify-between p-3">
                  <button 
                    onClick={() => naviguerPeriode('precedent')}
                    className="p-2 rounded-full hover:bg-rose-50 text-rose-600 transition-colors"
                    aria-label="Période précédente"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  
                  <div className="text-center px-4">
                    <p className="text-lg font-semibold text-rose-900">
                      {periode === 'jour' && (
                        formatDate(dateReference)
                      )}
                      {periode === 'semaine' && (
                        `Semaine du ${new Date(dateReference.setDate(dateReference.getDate() - dateReference.getDay() + (dateReference.getDay() === 0 ? -6 : 1))).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}`
                      )}
                      {periode === 'mois' && (
                        new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(dateReference)
                      )}
                      {periode === 'annee' && (
                        dateReference.getFullYear()
                      )}
                    </p>
                    {periode === 'semaine' && (
                      <p className="text-sm text-rose-600">
                        {`au ${new Date(dateReference.setDate(dateReference.getDate() - dateReference.getDay() + 7)).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}`}
                      </p>
                    )}
                  </div>
                  
                  <button 
                    onClick={() => naviguerPeriode('suivant')}
                    className="p-2 rounded-full hover:bg-rose-50 text-rose-600 transition-colors"
                    aria-label="Période suivante"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
                
                <div className="bg-rose-50/50 border-t border-rose-100 px-4 py-4">
                  
                  
                  {/* Section Chiffre d'affaires */}
                  <div className="mt-6 max-w-2xl mx-auto">
                    <h3 className="text-sm font-medium text-rose-800 mb-3">Chiffre d'affaires {periode === 'jour' ? 'du jour' : periode === 'semaine' ? 'de la semaine' : periode === 'mois' ? 'du mois' : 'de l\'année'}</h3>
                    <div className="bg-gradient-to-r from-rose-600 to-rose-500 rounded-xl shadow-md p-5 mb-6 text-white border border-rose-200/20">
                      {loading ? (
                        <div className="h-10 bg-indigo-500 rounded animate-pulse"></div>
                      ) : error ? (
                        <p className="text-red-100">{error}</p>
                      ) : (
                        <div className="text-center">
                          <p className="text-sm font-medium text-rose-100/90 mb-1">Total TTC</p>
                          <p className="text-3xl font-bold">
                            {(bonsValeur.total + bonsPrestation.total + paiementsDirects.total + complementsPaiement.total).toLocaleString('fr-FR', { 
                              style: 'currency', 
                              currency: 'EUR',
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2 
                            })}
                          </p>
                          <p className="text-xs text-rose-100/80 mt-1">
                            Cumul des bons et prestations
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Carte récapitulative des modes de paiement */}
                    <div className="mt-10 mb-8">
                      <h3 className="text-sm font-medium text-rose-800 mb-3">Répartition des moyens de paiement</h3>
                      <div className="overflow-hidden">
                        <div className="p-4">
                          {loading ? (
                            <div className="space-y-3">
                              {[1, 2, 3].map((i) => (
                                <div key={i} className="h-5 bg-gray-100 rounded animate-pulse"></div>
                              ))}
                            </div>
                          ) : error ? (
                            <p className="text-red-500 text-sm">{error}</p>
                          ) : (
                            <div className="space-y-3 p-1">
                              {/* Fusionner tous les paiements par mode */}
                              {(() => {
                                try {
                                  // Créer un objet pour regrouper les totaux par moyen de paiement
                                  const paiementsParMoyen: Record<string, number> = [
                                    ...Object.entries(bonsValeur.parMoyen),
                                    ...Object.entries(bonsPrestation.parMoyen),
                                    ...Object.entries(paiementsDirects.parMoyen),
                                    ...Object.entries(complementsPaiement.parMoyen)
                                  ].reduce<Record<string, number>>((acc, [moyen, montant]) => {
                                    const montantNum = Number(montant) || 0;
                                    // Si le montant est à 0, on le met dans la catégorie "Déjà payée"
                                    if (montantNum === 0) {
                                      acc['déjà payée'] = (acc['déjà payée'] || 0) + montantNum;
                                    } else {
                                      const cle = moyen.toLowerCase();
                                      acc[cle] = (acc[cle] || 0) + montantNum;
                                    }
                                    return acc;
                                  }, {});

                                  // Calculer le total général
                                  const totalGeneral = bonsValeur.total + bonsPrestation.total + 
                                                    paiementsDirects.total + complementsPaiement.total;
                                  
                                  // Log pour déboguer
                                  console.log('Paiements par moyen:', paiementsParMoyen);
                                  console.log('Détails des prestations:', detailsPrestations);
                                  console.log('Total général:', totalGeneral);

                                  // Créer les éléments JSX pour chaque moyen de paiement
                                  const elements = Object.entries(paiementsParMoyen)
                                    .filter(([moyen, montant]) => montant > 0 || moyen === 'déjà payée')
                                    .sort((a, b) => {
                                      // Trier 'déjà payée' en dernier
                                      if (a[0] === 'déjà payée') return 1;
                                      if (b[0] === 'déjà payée') return -1;
                                      return b[1] - a[1];
                                    })
                                    .map(([moyen, montant]) => {
                                      const pourcentage = totalGeneral > 0 ? (montant / totalGeneral) * 100 : 0;
                                      const cleAffichage = moyen === 'déjà payée' ? 'déjà payée' : moyen;
                                      const isExpanded = expandedPayments[cleAffichage] || false;
                                      return (
                                        <div key={`total-${moyen}`} className="space-y-1">
                                          <div className="flex justify-between text-sm">
                                            <div className="flex items-center space-x-2">
                                              <button 
                                                onClick={() => togglePaymentDetails(cleAffichage)}
                                                className="text-rose-500 hover:text-rose-700 transition-colors"
                                                aria-expanded={isExpanded}
                                                aria-controls={`details-${cleAffichage}`}
                                              >
                                                <svg 
                                                  className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} 
                                                  fill="none" 
                                                  viewBox="0 0 24 24" 
                                                  stroke="currentColor"
                                                >
                                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                </svg>
                                              </button>
                                              <span className="w-24 font-medium text-rose-900">
                                                {capitalizeWords(cleAffichage)}
                                              </span>
                                              <span className="text-xs text-rose-500 font-medium">
                                                {pourcentage.toFixed(1)}%
                                              </span>
                                            </div>
                                            <span className="font-semibold text-rose-900">
                                              {montant.toLocaleString('fr-FR', { 
                                                style: 'currency', 
                                                currency: 'EUR',
                                                minimumFractionDigits: 2,
                                                maximumFractionDigits: 2 
                                              })}
                                            </span>
                                          </div>
                                          <div className="w-full bg-rose-100 rounded-full h-2 overflow-hidden">
                                            <div 
                                              className="bg-gradient-to-r from-rose-500 to-rose-400 h-2 rounded-full" 
                                              style={{ width: `${Math.min(100, Math.max(5, pourcentage))}%` }}
                                            />
                                          </div>
                                          {isExpanded && (
                                            <div 
                                              id={`details-${cleAffichage}`}
                                              className="mt-2 pl-6 text-sm text-rose-700 bg-rose-50/50 p-2 rounded-lg border border-rose-100"
                                            >
                                              <div className="space-y-4">
                                                {(() => {
                                                  // Filtrer d'abord les prestations par moyen de paiement
                                                  const prestationsFiltrees = detailsPrestations.filter((presta: { 
                                                    prix: number; 
                                                    moyenPaiement: string; 
                                                    deuxiemeMoyenPaiement?: string;
                                                    date: Date | string;
                                                  }) => {
                                                    if (presta.prix === 0) {
                                                      return moyen === 'déjà payée';
                                                    }
                                                    return (
                                                      presta.moyenPaiement.toLowerCase() === moyen || 
                                                      (presta.moyenPaiement === 'boncadeau' && 
                                                      presta.deuxiemeMoyenPaiement?.toLowerCase() === moyen)
                                                    );
                                                  });

                                                  if (prestationsFiltrees.length === 0) {
                                                    return <div className="text-rose-600 py-2">Aucune prestation trouvée</div>;
                                                  }

                                                  // Trier d'abord les prestations par date (croissant)
                                                  const prestationsTriees = [...prestationsFiltrees].sort((a, b) => {
                                                    return new Date(a.date).getTime() - new Date(b.date).getTime();
                                                  });

                                                  // Ensuite grouper par date formatée
                                                  const prestationsParDate = prestationsTriees.reduce<Record<string, typeof prestationsFiltrees>>((acc, presta) => {
                                                    const date = new Date(presta.date);
                                                    const dateStr = date.toLocaleDateString('fr-FR', {
                                                      weekday: 'long',
                                                      day: 'numeric',
                                                      month: 'long',
                                                      year: 'numeric'
                                                    });
                                                    
                                                    if (!acc[dateStr]) {
                                                      acc[dateStr] = [];
                                                    }
                                                    acc[dateStr].push(presta);
                                                    return acc;
                                                  }, {});

                                                  // Convertir en tableau d'entrées (déjà trié par date croissante)
                                                  const datesTriees = Object.entries(prestationsParDate);

                                                  return datesTriees.map(([date, prestations], dateIndex) => (
                                                    <div key={date} className="space-y-2">
                                                      <div className="flex items-center">
                                                        <div className="h-px bg-rose-200 flex-1 mr-2"></div>
                                                        <span className="text-xs font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                                                          {date}
                                                        </span>
                                                        <div className="h-px bg-rose-200 flex-1 ml-2"></div>
                                                      </div>
                                                      <ul className="space-y-2 pl-2">
                                                        {prestations.map((presta, prestaIndex) => (
                                                          <li key={`${dateIndex}-${prestaIndex}`} className="flex justify-between items-start pb-2 border-b border-rose-50 last:border-0 last:pb-0">
                                                            <div className="flex-1 min-w-0">
                                                              <p className="text-xs font-semibold text-rose-900 truncate">{presta.client}</p>
                                                              <p className="text-xs text-rose-600">{presta.type}</p>
                                                            </div>
                                                            <span className="ml-4 font-medium text-rose-900 whitespace-nowrap">
                                                              {presta.prix.toLocaleString('fr-FR', { 
                                                                style: 'currency', 
                                                                currency: 'EUR',
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2 
                                                              })}
                                                            </span>
                                                          </li>
                                                        ))}
                                                      </ul>
                                                    </div>
                                                  ));
                                                })()}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    });
                                  
                                  return <>{elements}</>;
                                } catch (error) {
                                  console.error('Erreur lors du calcul des totaux par moyen de paiement:', error);
                                  return <p className="text-red-500 text-sm">Erreur lors du calcul des totaux</p>;
                                }
                              })()}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                  </div>
                  
                  {periode === 'jour' && (
                    <div className="mt-3 text-center">
                      <p className="text-sm text-rose-700">
                        {new Intl.DateTimeFormat('fr-FR', { 
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        }).format(dateReference)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          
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
        </>
      )}
    </div>
  );
}
