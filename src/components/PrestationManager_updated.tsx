'use client';

import { useState, useEffect } from 'react';
import { Prestation, BonCadeau } from '@/types';
import { auth, db, googleProvider, FicheClientType } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';

type MoyenPaiement = 'espèce' | 'wero' | 'chèque' | 'boncadeau';

interface PrestationFormData {
  date: string;
  nom: string;
  prix: number | '';
  moyenPaiement: MoyenPaiement;
  bonCadeauId?: string;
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
        const bons = await FicheClientType.getBonsCadeauxByUser(user.uid);
        // Filtrer les bons actifs (non utilisés et non expirés)
        const now = new Date();
        const bonsActifs = bons.filter((bon: BonCadeau) => 
          !bon.utilise && new Date(bon.dateExpiration) > now
        );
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setNewPrestation(prev => ({
      ...prev,
      [name]: name === 'prix' ? (value === '' ? '' : parseFloat(value)) : value,
      // Réinitialiser l'ID du bon cadeau si on change le moyen de paiement
      ...(name === 'moyenPaiement' && value !== 'boncadeau' && { bonCadeauId: undefined })
    }));
  };

  const handleBonCadeauChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const bonCadeauId = e.target.value;
    setNewPrestation(prev => ({
      ...prev,
      bonCadeauId: bonCadeauId || undefined
    }));
  };

  const handleAddPrestation = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (newPrestation.prix === '') {
      alert('Veuillez entrer un prix valide');
      return;
    }
    
    // Vérifier si un bon cadeau valide est sélectionné pour le paiement par bon cadeau
    if (newPrestation.moyenPaiement === 'boncadeau' && !newPrestation.bonCadeauId) {
      alert('Veuillez sélectionner un bon cadeau valide');
      return;
    }
    
    const prixValue = Number(newPrestation.prix);
    const prestationToSave: Prestation = {
      date: newPrestation.date,
      nom: newPrestation.nom,
      prix: prixValue,
      moyenPaiement: newPrestation.moyenPaiement as 'espèce' | 'wero' | 'chèque' | 'boncadeau',
      id: editingId || Date.now().toString(),
      bonCadeauId: newPrestation.bonCadeauId,
    };
    
    let updatedPrestations: Prestation[];
    
    if (editingId) {
      // Mise à jour d'une prestation existante
      updatedPrestations = prestations.map(p => 
        p.id === editingId ? { ...prestationToSave } : p
      );
    } else {
      // Ajout d'une nouvelle prestation
      updatedPrestations = [...prestations, prestationToSave];
    }

    try {
      const success = await onUpdatePrestations(updatedPrestations);
      
      if (success) {
        // Mettre à jour le bon cadeau si nécessaire
        if (newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId) {
          try {
            const prixPrestation = typeof newPrestation.prix === 'number' ? newPrestation.prix : 0;
            const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
            const montantRestant = bonCadeau?.montantRestant ?? bonCadeau?.montant ?? 0;
            
            if (prixPrestation <= montantRestant) {
              // Calculer le nouveau montant restant
              const nouveauMontantRestant = montantRestant - prixPrestation;
              
              // Mettre à jour le bon cadeau dans Firestore
              const updateData: any = {
                dateUtilisation: new Date().toISOString(),
                prestationUtilisee: JSON.stringify({
                  id: editingId || Date.now().toString(),
                  date: newPrestation.date,
                  nom: newPrestation.nom,
                  prix: prixPrestation
                })
              };
              
              // Si le montant restant est supérieur à 0, on met à jour le montant restant
              // Sinon, on marque le bon comme utilisé
              if (nouveauMontantRestant > 0) {
                updateData.montantRestant = nouveauMontantRestant;
              } else {
                updateData.utilise = true;
              }
              
              await FicheClientType.updateBonCadeau(newPrestation.bonCadeauId, updateData);
              
              // Mettre à jour la liste des bons cadeaux
              if (nouveauMontantRestant <= 0) {
                const updatedBons = bonsCadeaux.filter(bon => bon.id !== newPrestation.bonCadeauId);
                setBonsCadeaux(updatedBons);
              } else {
                // Mettre à jour le montant restant dans la liste locale
                const updatedBons = bonsCadeaux.map(bon => 
                  bon.id === newPrestation.bonCadeauId 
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
    }
  };

  const handleEditPrestation = (prestation: Prestation) => {
    setEditingId(prestation.id);
    setNewPrestation({
      date: prestation.date,
      nom: prestation.nom,
      prix: prestation.prix.toString() as '' | number,
      moyenPaiement: prestation.moyenPaiement,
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

    const updatedPrestations = prestations.map(p => {
      if (p.id === editingId) {
        return {
          ...p,
          date: newPrestation.date,
          nom: newPrestation.nom,
          prix: Number(newPrestation.prix),
          moyenPaiement: newPrestation.moyenPaiement as 'espèce' | 'wero' | 'chèque' | 'boncadeau',
          bonCadeauId: newPrestation.bonCadeauId
        };
      }
      return p;
    });

    try {
      const success = await onUpdatePrestations(updatedPrestations);
      
      if (success) {
        // Mettre à jour le bon cadeau si nécessaire
        if (newPrestation.moyenPaiement === 'boncadeau' && newPrestation.bonCadeauId) {
          try {
            const prixPrestation = typeof newPrestation.prix === 'number' ? newPrestation.prix : 0;
            const bonCadeau = bonsCadeaux.find(bon => bon.id === newPrestation.bonCadeauId);
            const montantRestant = bonCadeau?.montantRestant ?? bonCadeau?.montant ?? 0;
            
            if (prixPrestation <= montantRestant) {
              // Calculer le nouveau montant restant
              const nouveauMontantRestant = montantRestant - prixPrestation;
              
              // Mettre à jour le bon cadeau dans Firestore
              const updateData: any = {
                dateUtilisation: new Date().toISOString(),
                prestationUtilisee: JSON.stringify({
                  id: editingId || Date.now().toString(),
                  date: newPrestation.date,
                  nom: newPrestation.nom,
                  prix: prixPrestation
                })
              };
              
              // Si le montant restant est supérieur à 0, on met à jour le montant restant
              // Sinon, on marque le bon comme utilisé
              if (nouveauMontantRestant > 0) {
                updateData.montantRestant = nouveauMontantRestant;
              } else {
                updateData.utilise = true;
              }
              
              await FicheClientType.updateBonCadeau(newPrestation.bonCadeauId, updateData);
              
              // Mettre à jour la liste des bons cadeaux
              if (nouveauMontantRestant <= 0) {
                const updatedBons = bonsCadeaux.filter(bon => bon.id !== newPrestation.bonCadeauId);
                setBonsCadeaux(updatedBons);
              } else {
                // Mettre à jour le montant restant dans la liste locale
                const updatedBons = bonsCadeaux.map(bon => 
                  bon.id === newPrestation.bonCadeauId 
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
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la prestation:', error);
    }
  };

  const handleDeletePrestation = async (id: string) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette prestation ?')) return;
    
    const updatedPrestations = prestations.filter(p => p.id !== id);
    
    try {
      await onUpdatePrestations(updatedPrestations);
    } catch (error) {
      console.error('Erreur lors de la suppression de la prestation:', error);
    }
  };

  const resetPrestationForm = () => {
    setNewPrestation({
      date: new Date().toISOString().split('T')[0],
      nom: '',
      prix: '',
      moyenPaiement: 'espèce',
      bonCadeauId: undefined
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
          <label htmlFor="date" className="block text-sm font-medium text-gray-700 mb-1">
            Date
          </label>
          <input
            type="date"
            id="date"
            name="date"
            value={newPrestation.date}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
            required
          />
        </div>

        <div>
          <label htmlFor="nom" className="block text-sm font-medium text-gray-700 mb-1">
            Nom de la prestation
          </label>
          <input
            type="text"
            id="nom"
            name="nom"
            value={newPrestation.nom}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
            required
          />
        </div>

        <div>
          <label htmlFor="prix" className="block text-sm font-medium text-gray-700 mb-1">
            Prix (€)
          </label>
          <input
            type="number"
            id="prix"
            name="prix"
            min="0"
            step="0.01"
            value={newPrestation.prix}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
            required
          />
        </div>

        <div>
          <label htmlFor="moyenPaiement" className="block text-sm font-medium text-gray-700 mb-1">
            Moyen de paiement
          </label>
          <select
            id="moyenPaiement"
            name="moyenPaiement"
            value={newPrestation.moyenPaiement}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
          >
            <option value="espèce">Espèces</option>
            <option value="carte">Carte bancaire</option>
            <option value="chèque">Chèque</option>
            <option value="virement">Virement</option>
            <option value="boncadeau">Bon cadeau</option>
          </select>
        </div>

        {newPrestation.moyenPaiement === 'boncadeau' && (
          <div>
            <label htmlFor="bonCadeauId" className="block text-sm font-medium text-gray-700 mb-1">
              Sélectionner un bon cadeau
            </label>
            {loadingBonsCadeaux ? (
              <div className="text-sm text-gray-500">Chargement des bons cadeaux...</div>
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
                {bonsCadeaux.map((bon) => (
                  <option key={bon.id} value={bon.id}>
                    Bon cadeau de {bon.montant}€ - {bon.clientPrenom} {bon.clientNom} (Expire le {new Date(bon.dateExpiration).toLocaleDateString()})
                  </option>
                ))}
              </select>
            ) : (
              <div className="text-sm text-red-600">
                Aucun bon cadeau actif disponible. Créez d'abord un bon cadeau.
              </div>
            )}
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
