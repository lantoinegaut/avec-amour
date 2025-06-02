'use client';

import { useState, useEffect } from 'react';
import type { BonCadeau, Prestation as PrestationType } from '@/types';
import { auth, db, googleProvider, api } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';

// Types
type MoyenPaiement = 'espèce' | 'wero' | 'chèque' | 'boncadeau';
type DeuxiemeMoyenPaiement = 'espèce' | 'wero' | 'chèque';

// Utilisation du type Prestation depuis les types
type Prestation = PrestationType;

interface PrestationFormData {
  date: string;
  nom: string;
  prix: string | number;
  moyenPaiement: MoyenPaiement;
  bonCadeauId?: string;
  montantBonCadeauUtilise?: number;
  deuxiemeMoyenPaiement?: DeuxiemeMoyenPaiement;
  montantDeuxiemePaiement?: number;
}

interface NewPrestationFormData {
  date: string;
  nom: string;
  prix: string;
  moyenPaiement: MoyenPaiement;
  bonCadeauId?: string;
  montantBonCadeauUtilise?: number;
  deuxiemeMoyenPaiement?: DeuxiemeMoyenPaiement;
  montantDeuxiemePaiement?: number;
}

interface PrestationManagerProps {
  clientId: string;
  initialPrestations?: Prestation[];
  editingPrestation?: Prestation | null;
  onUpdatePrestations: (prestations: Prestation[]) => Promise<boolean>;
  loading: boolean;
  showPrestationManager: boolean;
  onClose: () => void;
}

export default function PrestationManager({
  clientId,
  initialPrestations = [],
  editingPrestation = null,
  onUpdatePrestations,
  loading,
  showPrestationManager,
  onClose
}: PrestationManagerProps) {
  const [prestations, setPrestations] = useState<Prestation[]>(initialPrestations);
  const [newPrestation, setNewPrestation] = useState<PrestationFormData>({
    date: new Date().toISOString().split('T')[0],
    nom: '',
    prix: '',
    moyenPaiement: 'espèce',
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bonsCadeaux, setBonsCadeaux] = useState<BonCadeau[]>([]);
  const [loadingBonsCadeaux, setLoadingBonsCadeaux] = useState(false);
  const { user } = useAuth();

  // Charger les bons cadeaux actifs
  useEffect(() => {
    const loadBonsCadeaux = async () => {
      if (!user?.uid) return;
      
      try {
        setLoadingBonsCadeaux(true);
        const bons = await api.getBonsCadeauxByUser(user.uid);
        console.log('Bons cadeaux chargés:', bons); // Log pour débogage
        
        // Filtrer les bons actifs (non utilisés et non expirés)
        const now = new Date();
        const bonsActifs = bons.filter((bon: BonCadeau) => {
          const isActive = !bon.utilise && new Date(bon.dateExpiration) > now;
          console.log(`Bon ${bon.id} (${bon.type} - ${bon.prestation || bon.montant}€):`, {
            utilise: bon.utilise,
            dateExpiration: bon.dateExpiration,
            isActive
          });
          return isActive;
        });
        
        console.log('Bons actifs après filtrage:', bonsActifs);
        setBonsCadeaux(bonsActifs);
      } catch (error) {
        console.error('Erreur lors du chargement des bons cadeaux:', error);
      } finally {
        setLoadingBonsCadeaux(false);
      }
    };

    loadBonsCadeaux();
  }, [user?.uid]);

  // Mettre à jour les prestations quand initialPrestations change
  useEffect(() => {
    setPrestations(initialPrestations);
  }, [initialPrestations]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    
    setNewPrestation(prev => {
      // Gérer la conversion des types
      let finalValue: string | number | boolean | undefined = value;
      
      if (type === 'number') {
        finalValue = value === '' ? undefined : Number(value);
      } else if (type === 'checkbox') {
        finalValue = (e.target as HTMLInputElement).checked;
      } else if (value === '') {
        finalValue = undefined;
      }
      
      const updated = {
        ...prev,
        [name]: finalValue
      };
      
      // Si on change le montant du deuxième paiement ou le prix, on met à jour les montants
      if (name === 'montantDeuxiemePaiement' || name === 'prix' || name === 'montantBonCadeauUtilise') {
        const montantBonCadeau = name === 'montantBonCadeauUtilise' 
          ? (finalValue === undefined ? 0 : Number(finalValue))
          : (Number(prev.montantBonCadeauUtilise) || 0);
          
        const montantDeuxiemePaiement = name === 'montantDeuxiemePaiement'
          ? (finalValue === undefined ? 0 : Number(finalValue))
          : (Number(prev.montantDeuxiemePaiement) || 0);
        
        const prix = name === 'prix'
          ? (finalValue === undefined ? 0 : Number(finalValue))
          : Number(prev.prix) || 0;
        
        // Si c'est un bon cadeau, on s'assure que le montant utilisé ne dépasse pas le montant disponible
        if (prev.moyenPaiement === 'boncadeau' && prev.bonCadeauId) {
          const bonCadeau = bonsCadeaux.find(bon => bon.id === prev.bonCadeauId);
          if (bonCadeau) {
            const montantDisponible = bonCadeau.montantRestant ?? bonCadeau.montant;
            
            // Si on change le montant du bon cadeau utilisé
            if (name === 'montantBonCadeauUtilise') {
              const nouveauMontantUtilise = Math.min(Number(finalValue) || 0, montantDisponible);
              updated.montantBonCadeauUtilise = nouveauMontantUtilise;
              updated.montantDeuxiemePaiement = Math.max(0, prix - nouveauMontantUtilise);
              
              // Mettre à jour le moyen de paiement si nécessaire
              if (updated.montantDeuxiemePaiement > 0 && !updated.deuxiemeMoyenPaiement) {
                updated.deuxiemeMoyenPaiement = 'espèce';
              } else if (updated.montantDeuxiemePaiement === 0) {
                updated.deuxiemeMoyenPaiement = undefined;
              }
            }
            // Si on change le montant du deuxième paiement
            else if (name === 'montantDeuxiemePaiement') {
              updated.montantBonCadeauUtilise = Math.min(montantDisponible, Math.max(0, prix - montantDeuxiemePaiement));
            }
            // Si on change le prix
            else if (name === 'prix') {
              updated.montantBonCadeauUtilise = Math.min(montantDisponible, prix);
              updated.montantDeuxiemePaiement = Math.max(0, prix - (updated.montantBonCadeauUtilise || 0));
              
              // Mettre à jour le moyen de paiement si nécessaire
              if (updated.montantDeuxiemePaiement > 0 && !updated.deuxiemeMoyenPaiement) {
                updated.deuxiemeMoyenPaiement = 'espèce';
              } else if (updated.montantDeuxiemePaiement === 0) {
                updated.deuxiemeMoyenPaiement = undefined;
              }
            }
          }
        } else {
          // Si ce n'est pas un bon cadeau, on s'assure que les champs sont cohérents
          if (name === 'prix' && updated.moyenPaiement !== 'boncadeau') {
            updated.montantDeuxiemePaiement = undefined;
          }
        }
      }
      
      // Si on change le moyen de paiement principal
      if (name === 'moyenPaiement') {
        if (value === 'boncadeau') {
          // Si on passe à un bon cadeau, on réinitialise les champs liés au bon
          updated.bonCadeauId = undefined;
          updated.montantBonCadeauUtilise = undefined;
          updated.deuxiemeMoyenPaiement = undefined;
          updated.montantDeuxiemePaiement = undefined;
        } else {
          // Si on change pour un autre moyen de paiement, on supprime les champs liés au bon
          updated.bonCadeauId = undefined;
          updated.montantBonCadeauUtilise = undefined;
          updated.deuxiemeMoyenPaiement = undefined;
          updated.montantDeuxiemePaiement = undefined;
          
          // Si on avait un deuxième moyen de paiement, on le supprime aussi
          if (prev.deuxiemeMoyenPaiement) {
            updated.deuxiemeMoyenPaiement = undefined;
            updated.montantDeuxiemePaiement = undefined;
          }
        }
      }
      
      return updated;
    });
  };

  const handleBonCadeauChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const bonCadeauId = e.target.value;
    const bonCadeau = bonsCadeaux.find(bon => bon.id === bonCadeauId);
    
    setNewPrestation(prev => {
      if (!bonCadeau) {
        return { 
          ...prev, 
          bonCadeauId: undefined,
          montantBonCadeauUtilise: undefined,
          deuxiemeMoyenPaiement: undefined,
          montantDeuxiemePaiement: undefined
        };
      }

      const montantBonCadeau = bonCadeau.montantRestant ?? bonCadeau.montant;
      const montantPrestation = Number(prev.prix) || 0;
      const montantUtilise = Math.min(montantBonCadeau, montantPrestation);
      const montantRestant = Math.max(0, montantPrestation - montantUtilise);
      const besoinDeuxiemePaiement = montantRestant > 0;
      
      // Pour un bon de type 'prestation', on utilise le montant du bon
      if (bonCadeau.type === 'prestation') {
        return {
          ...prev,
          bonCadeauId: bonCadeau.id,
          nom: bonCadeau.prestation,
          prix: montantBonCadeau, // Prix total = montant du bon
          moyenPaiement: 'boncadeau' as const,
          montantBonCadeauUtilise: montantUtilise,
          deuxiemeMoyenPaiement: besoinDeuxiemePaiement 
            ? (prev.deuxiemeMoyenPaiement || 'espèce') as DeuxiemeMoyenPaiement 
            : undefined,
          montantDeuxiemePaiement: besoinDeuxiemePaiement ? montantRestant : undefined
        };
      }
      
      // Pour un bon de type 'valeur', on utilise le montant disponible
      return {
        ...prev,
        bonCadeauId: bonCadeau.id,
        moyenPaiement: 'boncadeau' as const,
        montantBonCadeauUtilise: montantUtilise,
        deuxiemeMoyenPaiement: besoinDeuxiemePaiement 
          ? (prev.deuxiemeMoyenPaiement || 'espèce') as DeuxiemeMoyenPaiement 
          : undefined,
        montantDeuxiemePaiement: besoinDeuxiemePaiement ? montantRestant : undefined
      };
    });
  };

  const handleAddPrestation = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation des champs obligatoires
    if (!newPrestation.date) {
      alert('Veuillez entrer une date');
      return;
    }
    
    if (!newPrestation.nom) {
      alert('Veuillez entrer un nom de prestation');
      return;
    }
    
    if (newPrestation.prix === '' || isNaN(Number(newPrestation.prix)) || Number(newPrestation.prix) < 0) {
      alert('Veuillez entrer un montant valide (0 ou plus)');
      return;
    }
    
    // Vérification de la cohérence des montants pour un paiement par bon cadeau
    if (newPrestation.moyenPaiement === 'boncadeau') {
      // Vérifier qu'un bon cadeau est sélectionné
      if (!newPrestation.bonCadeauId) {
        alert('Veuillez sélectionner un bon cadeau');
        return;
      }
      
      const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
      if (!bonCadeau) {
        alert('Le bon cadeau sélectionné n\'existe pas');
        return;
      }
      
      // Vérifier que le montant du bon est suffisant
      const montantBonCadeau = bonCadeau.montantRestant ?? bonCadeau.montant;
      const montantPrestation = Number(newPrestation.prix);
      const montantUtilise = newPrestation.montantBonCadeauUtilise || 0;
      
      if (montantUtilise > montantBonCadeau) {
        alert('Le montant utilisé ne peut pas dépasser le montant restant du bon cadeau');
        return;
      }
      
      // Vérifier la cohérence des montants
      if (newPrestation.deuxiemeMoyenPaiement) {
        if (!newPrestation.montantDeuxiemePaiement || Number(newPrestation.montantDeuxiemePaiement) <= 0) {
          alert('Veuillez entrer un montant valide pour le deuxième moyen de paiement');
          return;
        }
        
        // Vérifier que la somme des deux paiements correspond au prix total
        const sommePaiements = (newPrestation.montantBonCadeauUtilise || 0) + Number(newPrestation.montantDeuxiemePaiement);
        if (Math.abs(sommePaiements - montantPrestation) > 0.01) { // Tolérance pour les arrondis
          alert('La somme des paiements ne correspond pas au montant total de la prestation');
          return;
        }
      } else if (montantUtilise < montantPrestation) {
        // Si pas de deuxième moyen de paiement, le bon doit couvrir tout le montant
        alert('Le montant du bon cadeau est insuffisant pour couvrir le montant de la prestation');
        return;
      }
    }
    
    // Création de l'objet prestation à sauvegarder
    const newId = editingId || `prestation-${Date.now()}`;
    
    // Création d'un objet partiel qu'on va nettoyer
    const prestationData: Partial<Prestation> = {
      id: newId,
      date: newPrestation.date,
      nom: newPrestation.nom,
      prix: Number(newPrestation.prix),
      moyenPaiement: newPrestation.moyenPaiement
    };
    
    // Toujours inclure ces champs, même s'ils sont undefined
    prestationData.bonCadeauId = newPrestation.bonCadeauId;
    
    // Convertir en nombre et gérer les valeurs nulles
    const montantBonCadeau = Number(newPrestation.montantBonCadeauUtilise) || 0;
    const montantDeuxiemePaiement = Number(newPrestation.montantDeuxiemePaiement) || 0;
    
    // Toujours définir ces champs, même s'ils sont à 0
    prestationData.montantBonCadeauUtilise = montantBonCadeau > 0 ? montantBonCadeau : undefined;
    prestationData.deuxiemeMoyenPaiement = newPrestation.deuxiemeMoyenPaiement;
    prestationData.montantDeuxiemePaiement = montantDeuxiemePaiement > 0 ? montantDeuxiemePaiement : undefined;
    
    // Débogage des valeurs avant sauvegarde
    console.log('Données brutes du formulaire:', {
      ...newPrestation,
      // Convertir en nombre pour éviter les problèmes de type
      montantBonCadeauUtilise: Number(newPrestation.montantBonCadeauUtilise) || 0,
      montantDeuxiemePaiement: Number(newPrestation.montantDeuxiemePaiement) || 0
    });
    
    // Afficher l'objet complet avant envoi à Firestore
    console.log('Objet complet avant sauvegarde:', JSON.parse(JSON.stringify({
      id: newId,
      date: newPrestation.date,
      nom: newPrestation.nom,
      prix: Number(newPrestation.prix),
      moyenPaiement: newPrestation.moyenPaiement,
      bonCadeauId: newPrestation.bonCadeauId,
      montantBonCadeauUtilise: newPrestation.montantBonCadeauUtilise !== undefined ? Number(newPrestation.montantBonCadeauUtilise) : undefined,
      deuxiemeMoyenPaiement: newPrestation.deuxiemeMoyenPaiement,
      montantDeuxiemePaiement: newPrestation.montantDeuxiemePaiement !== undefined ? Number(newPrestation.montantDeuxiemePaiement) : undefined
    })));
    
    // Création de l'objet final avec les champs nettoyés
    let prestationToSave: Prestation = {
      ...prestationData,
      id: newId,
      date: newPrestation.date,
      nom: newPrestation.nom,
      prix: Number(newPrestation.prix),
      moyenPaiement: newPrestation.moyenPaiement,
      // Toujours inclure ces champs, même s'ils sont undefined
      bonCadeauId: newPrestation.bonCadeauId,
      montantBonCadeauUtilise: Number(newPrestation.montantBonCadeauUtilise) || undefined,
      deuxiemeMoyenPaiement: newPrestation.deuxiemeMoyenPaiement,
      montantDeuxiemePaiement: Number(newPrestation.montantDeuxiemePaiement) || undefined
    } as Prestation;
    
    console.log('prestationToSave avant envoi:', { ...prestationToSave });
    
    // Gestion spécifique pour les bons cadeaux
    if (newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId) {
      const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
      
      if (!bonCadeau) {
        alert('Le bon cadeau sélectionné n\'a pas été trouvé');
        return;
      }
      
      console.log('Sauvegarde avec bon cadeau:', {
        bonCadeau: {
          id: bonCadeau.id,
          type: bonCadeau.type,
          montant: bonCadeau.montant,
          montantRestant: bonCadeau.montantRestant
        },
        newPrestation: {
          prix: newPrestation.prix,
          montantBonCadeauUtilise: newPrestation.montantBonCadeauUtilise,
          montantDeuxiemePaiement: newPrestation.montantDeuxiemePaiement,
          deuxiemeMoyenPaiement: newPrestation.deuxiemeMoyenPaiement
        }
      });
      
      // Pour un bon de type 'prestation', on utilise le montant du bon
      if (bonCadeau.type === 'prestation') {
        // Calculer le montant utilisé (le minimum entre le montant du bon et le prix de la prestation)
        const montantPrestation = Number(newPrestation.prix) || 0;
        const montantBon = Number(bonCadeau.montant) || 0;
        const montantUtilise = Math.min(montantBon, montantPrestation);
        
        // Enregistrer le montant utilisé
        prestationToSave.montantBonCadeauUtilise = montantUtilise;
        
        // Si le prix est supérieur au montant du bon, on a un complément
        if (montantPrestation > montantBon) {
          const montantComplement = montantPrestation - montantBon;
          prestationToSave.montantDeuxiemePaiement = montantComplement;
          // Si le moyen de paiement n'est pas défini, on met 'espèce' par défaut
          if (!prestationToSave.deuxiemeMoyenPaiement) {
            prestationToSave.deuxiemeMoyenPaiement = 'espèce';
          }
        }
      } 
      // Pour un bon de type 'valeur', on utilise le montant saisi (dans la limite du montant restant)
      else if (bonCadeau.type === 'valeur') {
        const montantPrestation = Number(newPrestation.prix) || 0;
        const montantRestantBon = Number(bonCadeau.montantRestant ?? bonCadeau.montant) || 0;
        
        // Le montant utilisé est le minimum entre le montant du bon restant et le prix de la prestation
        const montantUtilise = Math.min(montantRestantBon, montantPrestation);
        
        // Enregistrer le montant utilisé
        prestationToSave.montantBonCadeauUtilise = montantUtilise;
        
        // Si le prix est supérieur au montant du bon, on a un complément
        if (montantPrestation > montantUtilise) {
          const montantComplement = montantPrestation - montantUtilise;
          prestationToSave.montantDeuxiemePaiement = montantComplement;
          // Si le moyen de paiement n'est pas défini, on met 'espèce' par défaut
          if (!prestationToSave.deuxiemeMoyenPaiement) {
            prestationToSave.deuxiemeMoyenPaiement = 'espèce';
          }
        } else {
          // Aucun complément nécessaire
          prestationToSave.montantDeuxiemePaiement = undefined;
          prestationToSave.deuxiemeMoyenPaiement = undefined;
        }
      }
    }
    
    let updatedPrestations: Prestation[];
    
    if (editingId) {
      // Mise à jour d'une prestation existante
      updatedPrestations = prestations.map(p => {
        if (p.id === editingId) {
          // Créer un nouvel objet avec uniquement les champs définis
          const updatedPrestation: Partial<Prestation> = {};
          
          // Définir explicitement les champs à copier
          const fieldsToCopy: Array<keyof Prestation> = [
            'date', 'nom', 'prix', 'moyenPaiement', 'bonCadeauId', 
            'montantBonCadeauUtilise', 'deuxiemeMoyenPaiement', 'montantDeuxiemePaiement'
          ];
          
          fieldsToCopy.forEach(key => {
            const value = prestationToSave[key];
            if (value !== undefined && value !== null) {
              // Utiliser une assertion de type pour éviter les erreurs de compilation
              (updatedPrestation as any)[key] = value;
            }
          });
          
          // Fusionner avec la prestation existante
          return { ...p, ...updatedPrestation } as Prestation;
        }
        return p;
      });
    } else {
      // Ajout d'une nouvelle prestation
      updatedPrestations = [...prestations, prestationToSave];
    }

    try {
      const success = await onUpdatePrestations(updatedPrestations);
      
      if (success) {
        // Fermer la modale après une mise à jour réussie
        onClose();
        
        // Mettre à jour le bon cadeau si nécessaire
        if (newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId) {
          try {
            const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
            if (!bonCadeau) return;
            
            if (bonCadeau.type === 'prestation') {
              // Pour un bon prestation, on le marque comme utilisé en entier
              await api.updateBonCadeau(bonCadeau.id, {
                utilise: true,
                dateUtilisation: new Date().toISOString(),
                montantRestant: 0,
                prestationUtilisee: {
                  id: newId,
                  date: newPrestation.date,
                  nom: newPrestation.nom,
                  prix: bonCadeau.montant
                }
              });
              
              // Mettre à jour la liste locale
              const updatedBons = bonsCadeaux.filter(bon => bon.id !== bonCadeau.id);
              setBonsCadeaux(updatedBons);
              
            } else if (bonCadeau.type === 'valeur') {
              // Pour un bon valeur, on déduit le montant utilisé
              const montantRestant = bonCadeau.montantRestant ?? bonCadeau.montant;
              const montantUtilise = prestationToSave.montantBonCadeauUtilise || 0;
              const nouveauMontantRestant = montantRestant - montantUtilise;
              
              const updateData: any = {
                dateUtilisation: new Date().toISOString(),
                montantRestant: nouveauMontantRestant,
                utilise: nouveauMontantRestant <= 0
              };
              
              if (nouveauMontantRestant <= 0) {
                updateData.prestationUtilisee = {
                  id: newId,
                  date: newPrestation.date,
                  nom: newPrestation.nom,
                  prix: montantUtilise
                };
              }
              
              await api.updateBonCadeau(bonCadeau.id, updateData);
              
              // Mettre à jour la liste locale
              if (nouveauMontantRestant <= 0) {
                const updatedBons = bonsCadeaux.filter(bon => bon.id !== bonCadeau.id);
                setBonsCadeaux(updatedBons);
              } else {
                const updatedBons = bonsCadeaux.map(bon => 
                  bon.id === bonCadeau.id 
                    ? { ...bon, montantRestant: nouveauMontantRestant } 
                    : bon
                );
                setBonsCadeaux(updatedBons);
              }
            }
          } catch (error) {
            console.error('Erreur lors de la mise à jour du bon cadeau:', error);
            // On ne bloque pas l'utilisateur pour cette erreur
          }
        }
        
        resetPrestationForm();
        setPrestations(updatedPrestations);
      }
    } catch (error) {
      console.error('Erreur lors de l\'ajout de la prestation:', error);
      alert('Une erreur est survenue lors de l\'ajout de la prestation');
    }
  };

  const handleEditPrestation = (prestation: Prestation) => {
    setEditingId(prestation.id);
    setNewPrestation({
      date: prestation.date,
      nom: prestation.nom,
      prix: prestation.prix.toString() as '' | number,
      moyenPaiement: prestation.moyenPaiement,
      bonCadeauId: prestation.bonCadeauId,
      montantBonCadeauUtilise: prestation.montantBonCadeauUtilise,
      deuxiemeMoyenPaiement: prestation.deuxiemeMoyenPaiement,
      montantDeuxiemePaiement: prestation.montantDeuxiemePaiement
    });
  };

  const handleUpdatePrestation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || newPrestation.prix === '') return;
    
    // Vérifier si un bon cadeau est sélectionné pour ce type de paiement
    if (newPrestation.moyenPaiement === 'boncadeau' && !newPrestation.bonCadeauId) {
      alert('Veuillez sélectionner un bon cadeau valide');
      return;
    }

    // Trouver la prestation existante pour récupérer l'ancien bon cadeau
    const anciennePrestation = prestations.find(p => p.id === editingId);
    const ancienBonCadeauId = anciennePrestation?.bonCadeauId;

    // Préparer la prestation mise à jour
    let updatedPrestation: Prestation = {
      id: editingId,
      date: newPrestation.date,
      nom: newPrestation.nom,
      prix: Number(newPrestation.prix),
      moyenPaiement: newPrestation.moyenPaiement as 'espèce' | 'wero' | 'chèque' | 'boncadeau',
      bonCadeauId: newPrestation.bonCadeauId,
    };

    // Gestion spécifique pour les bons cadeaux
    if (newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId) {
      const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
      
      if (!bonCadeau) {
        alert('Le bon cadeau sélectionné n\'a pas été trouvé');
        return;
      }
      
      // Pour un bon de type 'prestation', on utilise le montant du bon
      if (bonCadeau.type === 'prestation') {
        updatedPrestation = {
          ...updatedPrestation,
          prix: bonCadeau.montant, // Utiliser le montant du bon
          montantBonCadeauUtilise: bonCadeau.montant // Marquer le montant utilisé
        };
      } 
      // Pour un bon de type 'valeur', on utilise le montant saisi (dans la limite du montant restant)
      else if (bonCadeau.type === 'valeur') {
        const montantRestant = bonCadeau.montantRestant ?? bonCadeau.montant;
        const montantUtilise = Math.min(Number(newPrestation.prix), montantRestant);
        
        updatedPrestation = {
          ...updatedPrestation,
          prix: montantUtilise, // Utiliser le montant utilisé (limité au montant restant)
          montantBonCadeauUtilise: montantUtilise // Marquer le montant utilisé
        };
      }
    }

    // Mettre à jour la liste des prestations
    const updatedPrestations = prestations.map(p => 
      p.id === editingId ? updatedPrestation : p
    );

    try {
      const success = await onUpdatePrestations(updatedPrestations);
      
      if (success) {
        // Fermer la modale après une mise à jour réussie
        onClose();
        
        // Si un ancien bon cadeau était utilisé, le remettre à jour
        if (ancienBonCadeauId && ancienBonCadeauId !== newPrestation.bonCadeauId) {
          try {
            const ancienBon = bonsCadeaux.find(bon => bon.id === ancienBonCadeauId);
            if (ancienBon) {
              // Remettre le montant de l'ancien bon cadeau
              await api.updateBonCadeau(ancienBon.id, {
                utilise: false,
                dateUtilisation: null,
                montantRestant: ancienBon.montant,
                prestationUtilisee: null
              });
            }
          } catch (error) {
            console.error('Erreur lors de la réinitialisation de l\'ancien bon cadeau:', error);
          }
        }
        
        // Mettre à jour le bon cadeau si nécessaire
        if (newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId) {
          try {
            const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
            if (!bonCadeau) return;
            
            if (bonCadeau.type === 'prestation') {
              // Pour un bon prestation, on le marque comme utilisé en entier
              await api.updateBonCadeau(bonCadeau.id, {
                utilise: true,
                dateUtilisation: new Date().toISOString(),
                montantRestant: 0,
                prestationUtilisee: {
                  id: editingId,
                  date: newPrestation.date,
                  nom: newPrestation.nom,
                  prix: bonCadeau.montant
                }
              });
              
              // Mettre à jour la liste locale
              const updatedBons = bonsCadeaux.filter(bon => bon.id !== bonCadeau.id);
              setBonsCadeaux(updatedBons);
              
            } else if (bonCadeau.type === 'valeur') {
              // Pour un bon valeur, on déduit le montant utilisé
              const montantRestant = bonCadeau.montantRestant ?? bonCadeau.montant;
              const montantUtilise = updatedPrestation.montantBonCadeauUtilise || 0;
              const nouveauMontantRestant = montantRestant - montantUtilise;
              
              const updateData: any = {
                dateUtilisation: new Date().toISOString(),
                montantRestant: Math.max(0, nouveauMontantRestant),
                utilise: nouveauMontantRestant <= 0,
                prestationUtilisee: nouveauMontantRestant <= 0 ? {
                  id: editingId,
                  date: newPrestation.date,
                  nom: newPrestation.nom,
                  prix: montantUtilise
                } : null
              };
              
              await api.updateBonCadeau(bonCadeau.id, updateData);
              
              // Mettre à jour la liste locale des bons cadeaux
              if (nouveauMontantRestant <= 0) {
                const updatedBons = bonsCadeaux.filter(bon => bon.id !== bonCadeau.id);
                setBonsCadeaux(updatedBons);
              } else {
                const updatedBons = bonsCadeaux.map(bon => 
                  bon.id === bonCadeau.id 
                    ? { ...bon, montantRestant: nouveauMontantRestant } 
                    : bon
                );
                setBonsCadeaux(updatedBons);
              }
            }
          } catch (error) {
            console.error('Erreur lors de la mise à jour du bon cadeau:', error);
            // On ne bloque pas l'utilisateur pour cette erreur
          }
        }
        
        resetPrestationForm();
        setPrestations(updatedPrestations);
        console.log('Données de la prestation après mise à jour:', updatedPrestations);
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la prestation:', error);
      alert('Une erreur est survenue lors de la mise à jour de la prestation');
    }
  };

  const handleDeletePrestation = async (id: string) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette prestation ?')) return;
    
    const prestationASupprimer = prestations.find(p => p.id === id);
    if (!prestationASupprimer) return;
    
    // Créer une copie nettoyée de la prestation pour la suppression
    const updatedPrestations = prestations
      .filter(p => p.id !== id)
      .map(p => ({
        id: p.id,
        date: p.date,
        nom: p.nom,
        prix: p.prix,
        moyenPaiement: p.moyenPaiement,
        ...(p.bonCadeauId && { bonCadeauId: p.bonCadeauId }),
        ...(p.montantBonCadeauUtilise && { montantBonCadeauUtilise: p.montantBonCadeauUtilise }),
        ...(p.deuxiemeMoyenPaiement && { deuxiemeMoyenPaiement: p.deuxiemeMoyenPaiement }),
        ...(p.montantDeuxiemePaiement && { montantDeuxiemePaiement: p.montantDeuxiemePaiement })
      }));
    
    try {
      await onUpdatePrestations(updatedPrestations);
    } catch (error) {
      console.error('Erreur lors de la suppression de la prestation:', error);
      alert('Une erreur est survenue lors de la suppression de la prestation');
    }
  };

  const resetPrestationForm = () => {
    setNewPrestation({
      date: new Date().toISOString().split('T')[0],
      nom: '',
      prix: '',
      moyenPaiement: 'espèce',
      bonCadeauId: undefined,
      montantBonCadeauUtilise: undefined,
      deuxiemeMoyenPaiement: undefined,
      montantDeuxiemePaiement: undefined
    });
    setEditingId(null);
  };

  // Gérer l'édition d'une prestation
  useEffect(() => {
    if (editingPrestation) {
      setNewPrestation({
        date: editingPrestation.date,
        nom: editingPrestation.nom,
        prix: editingPrestation.prix,
        moyenPaiement: editingPrestation.moyenPaiement || 'espèce',
        bonCadeauId: editingPrestation.bonCadeauId
      });
      setEditingId(editingPrestation.id);
    } else {
      resetPrestationForm();
    }
  }, [editingPrestation]);
  
  // Mettre à jour le deuxième moyen de paiement lorsque le prix change
  useEffect(() => {
    if (newPrestation.bonCadeauId && newPrestation.moyenPaiement === 'boncadeau') {
      const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
      if (bonCadeau) {
        const montantBonCadeau = bonCadeau.montantRestant ?? bonCadeau.montant;
        const montantPrestation = Number(newPrestation.prix) || 0;
        const montantUtilise = Math.min(montantBonCadeau, montantPrestation);
        const montantRestant = Math.max(0, montantPrestation - montantUtilise);
        const besoinDeuxiemePaiement = montantRestant > 0;
        
        setNewPrestation(prev => ({
          ...prev,
          montantBonCadeauUtilise: montantUtilise,
          deuxiemeMoyenPaiement: besoinDeuxiemePaiement ? (prev.deuxiemeMoyenPaiement || 'espèce') as 'espèce' | 'wero' | 'chèque' : undefined,
          montantDeuxiemePaiement: besoinDeuxiemePaiement ? montantRestant : undefined
        }));
      }
    }
  }, [newPrestation.prix, newPrestation.bonCadeauId, newPrestation.moyenPaiement, bonsCadeaux]);



  // Mettre à jour le deuxième moyen de paiement lorsque le prix change et que c'est un bon cadeau
  useEffect(() => {
    if (newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId) {
      const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
      if (bonCadeau) {
        const montantBonCadeau = bonCadeau.montantRestant ?? bonCadeau.montant;
        const montantPrestation = Number(newPrestation.prix) || 0;
        const montantUtilise = Math.min(montantBonCadeau, montantPrestation);
        const montantRestant = Math.max(0, montantPrestation - montantUtilise);
        const besoinDeuxiemePaiement = montantRestant > 0;
        
        setNewPrestation(prev => ({
          ...prev,
          montantBonCadeauUtilise: montantUtilise,
          deuxiemeMoyenPaiement: besoinDeuxiemePaiement 
            ? (prev.deuxiemeMoyenPaiement || 'espèce') as DeuxiemeMoyenPaiement 
            : undefined,
          montantDeuxiemePaiement: besoinDeuxiemePaiement ? montantRestant : undefined
        }));
      }
    }
  }, [newPrestation.prix, newPrestation.bonCadeauId, newPrestation.moyenPaiement, bonsCadeaux]);

  // Réinitialiser le formulaire quand la modal est fermée
  useEffect(() => {
    if (!showPrestationManager) {
      resetPrestationForm();
    }
  }, [showPrestationManager]);

  const handleCancelEdit = () => {
    resetPrestationForm();
    if (onClose) onClose();
  };

  return (
    <div className="bg-white rounded-2xl p-6">
      <h3 className="text-xl font-semibold text-gray-900 mb-6">
        {editingId ? 'Modifier la prestation' : 'Nouvelle prestation'}
      </h3>
      
      <form 
        id="prestation-form" 
        onSubmit={editingId ? handleUpdatePrestation : handleAddPrestation} 
        className="space-y-4"
      >
        <div>
          <label htmlFor="date" className="block text-sm font-medium text-gray-800 mb-1">
            Date
          </label>
          <input
            type="date"
            id="date"
            name="date"
            value={newPrestation.date}
            onChange={handleChange}
            className="text-gray-800 w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
            required
          />
        </div>

        <div>
          <label htmlFor="nom" className="block text-sm font-medium text-gray-800 mb-1">
            Nom de la prestation
          </label>
          <input
            type="text"
            id="nom"
            name="nom"
            value={newPrestation.nom}
            onChange={handleChange}
            className="text-gray-800 w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
            required
          />
        </div>

        <div>
          <label htmlFor="prix" className="block text-sm font-medium text-gray-800 mb-1">
            Prix (€)
          </label>
          <div className="relative rounded-md shadow-sm">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <span className="text-gray-500 sm:text-sm">€</span>
            </div>
            <input
              type="number"
              id="prix"
              name="prix"
              min="0"
              step="0.01"
              value={newPrestation.prix}
              onChange={handleChange}
              className={`text-gray-800 block w-full pl-7 pr-12 py-2 border ${
                newPrestation.moyenPaiement === 'boncadeau' && 
                newPrestation.bonCadeauId && 
                bonsCadeaux.find(b => b.id === newPrestation.bonCadeauId)?.type === 'prestation' 
                  ? 'bg-gray-100' 
                  : ''
              } border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500`}
              required
              disabled={!!(newPrestation.moyenPaiement === 'boncadeau' && 
                       newPrestation.bonCadeauId && 
                       bonsCadeaux.find(b => b.id === newPrestation.bonCadeauId)?.type === 'prestation')}
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-gray-700 sm:text-sm font-medium">
                {newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId && newPrestation.montantBonCadeauUtilise 
                  ? `Bon: ${Number(newPrestation.montantBonCadeauUtilise).toFixed(2)}€` 
                  : ''}
              </span>
            </div>
          </div>
          {newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId && (
            <p className="mt-1 text-sm text-gray-700">
              {bonsCadeaux.find(b => b.id === newPrestation.bonCadeauId)?.type === 'prestation' 
                ? 'Le prix est déterminé par le bon cadeau de prestation.' 
                : `Montant disponible sur le bon: ${(
                    bonsCadeaux.find(b => b.id === newPrestation.bonCadeauId)?.montantRestant ?? 
                    bonsCadeaux.find(b => b.id === newPrestation.bonCadeauId)?.montant ?? 0
                  ).toFixed(2)}€`}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="moyenPaiement" className="block text-sm font-medium text-gray-800 mb-1">
            Moyen de paiement
          </label>
          <select
            id="moyenPaiement"
            name="moyenPaiement"
            value={newPrestation.moyenPaiement}
            onChange={handleChange}
            className="text-gray-800 w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
          >
            <option value="espèce">Espèces</option>
                  <option value="chèque">Chèque</option>
                  <option value="wero">Wero</option>
                  <option value="virement">Virement</option>
                  <option value="carteBancaire">Carte bancaire</option>
          </select>
        </div>

        {newPrestation.moyenPaiement === 'boncadeau' && (
          <div>
            <label htmlFor="bonCadeauId" className="block text-sm font-medium text-gray-800 mb-1">
              Sélectionner un bon cadeau
            </label>
            {loadingBonsCadeaux ? (
              <div className="text-sm text-gray-700">Chargement des bons cadeaux...</div>
            ) : bonsCadeaux.length > 0 ? (
              <select
                id="bonCadeauId"
                name="bonCadeauId"
                value={newPrestation.bonCadeauId || ''}
                onChange={handleBonCadeauChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                required
              >
                <option value="">Sélectionner un bon cadeau</option>
                {bonsCadeaux.map((bon) => {
                  const estPrestation = bon.type === 'prestation';
                  const montantRestant = bon.montantRestant ?? bon.montant;
                  
                  // Créer l'affichage en fonction du type de bon
                  const typeAffichage = estPrestation ? 'PRESTATION' : 'MONTANT';
                  const detailAffichage = estPrestation 
                    ? bon.prestation 
                    : `${montantRestant}€`;
                  
                  const clientAffichage = [
                    bon.clientPrenom,
                    bon.clientNom,
                    `(Expire le ${new Date(bon.dateExpiration).toLocaleDateString('fr-FR')})`
                  ].filter(Boolean).join(' ');
                  
                  return (
                    <option key={bon.id} value={bon.id}>
                      {`${typeAffichage} - ${detailAffichage} - ${clientAffichage}`}
                    </option>
                  );
                })}
              </select>
            ) : (
              <div className="text-sm text-red-700 font-medium">
                Aucun bon cadeau actif disponible. Créez d'abord un bon cadeau.
              </div>
            )}
          </div>
        )}

        {/* Deuxième moyen de paiement - Afficher uniquement si nécessaire */}
        {newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId && newPrestation.montantDeuxiemePaiement && newPrestation.montantDeuxiemePaiement > 0 && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Deuxième moyen de paiement</h3>
            <p className="text-sm text-gray-800 mb-3">
              Le bon cadeau ne couvre pas la totalité du montant. Veuillez sélectionner un deuxième moyen de paiement pour le solde de {newPrestation.montantDeuxiemePaiement} €.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="deuxiemeMoyenPaiement" className="block text-sm font-medium text-gray-800 mb-1">
                  Moyen de paiement
                </label>
                <select
                  id="deuxiemeMoyenPaiement"
                  name="deuxiemeMoyenPaiement"
                  value={newPrestation.deuxiemeMoyenPaiement || 'espèce'}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                  required
                >
                  <option value="espèce">Espèces</option>
                  <option value="chèque">Chèque</option>
                  <option value="wero">Wero</option>
                  <option value="virement">Virement</option>
                  <option value="carteBancaire">Carte bancaire</option>
                </select>
              </div>
              
              <div>
                <label htmlFor="montantDeuxiemePaiement" className="block text-sm font-medium text-gray-800 mb-1">
                  Montant (€)
                </label>
                <div className="relative rounded-md shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 sm:text-sm">€</span>
                  </div>
                  <input
                    type="number"
                    id="montantDeuxiemePaiement"
                    name="montantDeuxiemePaiement"
                    value={Number(newPrestation.montantDeuxiemePaiement || 0).toFixed(2)}
                    readOnly
                    className="block w-full pl-7 pr-12 py-2 bg-gray-100 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                  />
                </div>
                <div className="mt-1 text-xs text-gray-700">
                  <p className="font-medium">Ce montant est calculé automatiquement</p>
                  {newPrestation.montantDeuxiemePaiement > 0 && (
                    <p className="font-bold text-rose-700 mt-1">
                      À payer: {Number(newPrestation.montantDeuxiemePaiement).toFixed(2)}€
                    </p>
                  )}
                </div>
              </div>
            </div>
            
            <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-md">
              <p className="text-sm text-amber-900">
                <span className="font-semibold">Récapitulatif du paiement</span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <span>Total prestation :</span>
                  <span className="text-right">{Number(newPrestation.prix).toFixed(2)} €</span>
                  
                  <span>Payé par bon cadeau :</span>
                  <span className="text-right">-{Number(newPrestation.montantBonCadeauUtilise || 0).toFixed(2)} €</span>
                  
                  <span className="font-medium">Reste à payer :</span>
                  <span className="font-medium text-right">
                    {Number(newPrestation.montantDeuxiemePaiement || 0).toFixed(2)} €
                  </span>
                </div>
              </p>
            </div>
          </div>
        )}

        <div className="flex justify-end space-x-3 pt-4">
          <button
            type="button"
            onClick={handleCancelEdit}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={loading || (newPrestation.moyenPaiement === 'boncadeau' && !newPrestation.bonCadeauId)}
            className={`px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-md shadow-sm hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 ${
              loading || (newPrestation.moyenPaiement === 'boncadeau' && !newPrestation.bonCadeauId) ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            {loading ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                {editingId ? 'Mise à jour...' : 'Ajout en cours...'}
              </span>
            ) : editingId ? 'Mettre à jour' : 'Ajouter la prestation'}
          </button>
        </div>
      </form>
    </div>
  );
}
