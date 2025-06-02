'use client';

import { useState, useEffect } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
// Type pour les données du bon cadeau
type MoyenPaiement = 'espèce' | 'chèque' | 'wero'; // Méthodes de paiement autorisées pour les bons cadeaux

interface BonCadeauData {
  code: string;
  type: 'valeur' | 'prestation';
  montant: number;
  prestation: string;
  clientNom: string;
  clientPrenom: string;
  dateExpiration: string;
  notes: string;
  utilise: boolean;
  dateUtilisation: string | null;
  dateEmission: string;
  moyenPaiement: 'espèce' | 'chèque' | 'wero'; // Méthodes de paiement autorisées pour les bons cadeaux
}
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/firebase';
import { format, addYears, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

interface AddBonCadeauModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddBonCadeauModal({ isOpen, onClose, onSuccess }: AddBonCadeauModalProps) {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // État du formulaire
  const [typeBon, setTypeBon] = useState<'valeur' | 'prestation'>('valeur');
  
  const [formData, setFormData] = useState({
    code: '',
    dateAchat: format(new Date(), 'yyyy-MM-dd'),
    montant: '',
    prestation: '',
    dateExpiration: format(addYears(new Date(), 1), 'yyyy-MM-dd'),
    notes: '',
    moyenPaiement: 'espèce' as MoyenPaiement
  });

  // Mettre à jour la date d'expiration quand la date d'achat change
  const handleDateAchatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDateAchat = e.target.value;
    const dateAchat = new Date(newDateAchat);
    const dateExpiration = format(addYears(dateAchat, 1), 'yyyy-MM-dd');
    
    setFormData(prev => ({
      ...prev,
      dateAchat: newDateAchat,
      dateExpiration: dateExpiration
    }));
  };

  // Formater le montant pour l'affichage
  const formatMontant = (value: string) => {
    // Remplacer la virgule par un point pour la validation
    return value.replace(',', '.');
  };

  // Réinitialiser les champs lors du changement de type de bon
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      montant: '',
      prestation: typeBon === 'valeur' ? '' : prev.prestation
    }));
  }, [typeBon]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    // Formater la valeur si c'est un montant
    const formattedValue = name === 'montant' ? formatMontant(value) : value;
    
    setFormData(prev => ({
      ...prev,
      [name]: name === 'moyenPaiement' ? value as MoyenPaiement : formattedValue
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) {
      setError('Vous devez être connecté pour ajouter un bon cadeau');
      return;
    }

    // Validation
    if (!formData.code.trim()) {
      setError('Le numéro du bon est requis');
      return;
    }

    if (!formData.montant || isNaN(Number(formData.montant)) || Number(formData.montant) <= 0) {
      setError('Veuillez entrer un montant valide');
      return;
    }

    if (typeBon === 'prestation' && !formData.prestation.trim()) {
      setError('Veuillez entrer un nom de prestation');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
          const bonCadeauData = {
        code: formData.code,
        dateEmission: formData.dateAchat,
        moyenPaiement: formData.moyenPaiement,
        type: typeBon,
        montant: Number(formData.montant) || 0,
        prixPrestation: typeBon === 'prestation' ? Number(formData.montant) || 0 : 0,
        prestation: typeBon === 'prestation' ? formData.prestation : '',
        clientNom: '',
        clientPrenom: '',
        dateExpiration: formData.dateExpiration,
        notes: formData.notes,
        utilise: false,
        dateUtilisation: null,
      };
      
      console.log('Envoi du bon cadeau à Firebase:', bonCadeauData);
      const result = await api.addBonCadeau({
        ...bonCadeauData,
        userId: user.uid,
        dateEmission: formData.dateAchat,
        prestationUtilisee: null
      });
      console.log('Bon cadeau ajouté avec succès:', result);

      onSuccess();
      onClose();
      // Réinitialiser le formulaire
      setFormData({
        code: '',
        dateAchat: format(new Date(), 'yyyy-MM-dd'),
        montant: '',
        prestation: '',
        dateExpiration: format(addYears(new Date(), 1), 'yyyy-MM-dd'),
        notes: '',
        moyenPaiement: 'espèce' as MoyenPaiement
      });
    } catch (err) {
      console.error('Erreur lors de l\'ajout du bon cadeau:', err);
      setError('Une erreur est survenue lors de l\'ajout du bon cadeau');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
                <div className="flex justify-between items-center mb-4">
                  <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-gray-900">
                    Ajouter un bon cadeau
                  </Dialog.Title>
                  <button
                    type="button"
                    className="text-gray-400 hover:text-gray-500"
                    onClick={onClose}
                  >
                    <span className="sr-only">Fermer</span>
                    <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>

                {error && (
                  <div className="mb-4 p-3 text-sm text-red-700 bg-red-100 rounded-md">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit}>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Type de bon *</label>
                      <div className="flex space-x-4">
                        <label className="inline-flex items-center">
                          <input
                            type="radio"
                            className="h-4 w-4 text-rose-600 focus:ring-rose-500 border-gray-300"
                            checked={typeBon === 'valeur'}
                            onChange={() => setTypeBon('valeur')}
                          />
                          <span className="ml-2 text-gray-700">Valeur</span>
                        </label>
                        <label className="inline-flex items-center">
                          <input
                            type="radio"
                            className="h-4 w-4 text-rose-600 focus:ring-rose-500 border-gray-300"
                            checked={typeBon === 'prestation'}
                            onChange={() => setTypeBon('prestation')}
                          />
                          <span className="ml-2 text-gray-700">Prestation</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 mt-4">
                      <div>
                        <label htmlFor="code" className="block text-sm font-medium text-gray-700">
                          Numéro du bon *
                        </label>
                        <input
                          type="text"
                          id="code"
                          name="code"
                          value={formData.code}
                          onChange={handleChange}
                          className="text-gray-800 p-1 mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 sm:text-sm"
                          required
                        />
                      </div>

                      <div>
                        <label htmlFor="dateAchat" className="block text-sm font-medium text-gray-700">
                          Date d'achat *
                        </label>
                        <input
                          type="date"
                          name="dateAchat"
                          id="dateAchat"
                          value={formData.dateAchat}
                          onChange={handleDateAchatChange}
                          className="text-gray-800 p-1 mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 sm:text-sm"
                          required
                        />
                      </div>
                    </div>
                    <div className="mt-4">
                      <label htmlFor="montant" className="block text-sm font-medium text-gray-700">
                        {typeBon === 'valeur' ? 'Montant (€)' : 'Prix de la prestation (€)'}
                      </label>
                      <input
                        type="text"
                        id="montant"
                        name="montant"
                        value={formData.montant}
                        onChange={handleChange}
                        className="text-gray-800 p-1 mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        placeholder={typeBon === 'valeur' ? '50.00' : '70.00'}
                        inputMode="decimal"
                        required
                      />
                    </div>

                    {typeBon === 'prestation' && (
                      <div className="mt-4">
                        <label htmlFor="prestation" className="block text-sm font-medium text-gray-700">
                          Nom de la prestation
                        </label>
                        <input
                          type="text"
                          id="prestation"
                          name="prestation"
                          value={formData.prestation}
                          onChange={handleChange}
                          className="text-gray-800 p-1 mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                          placeholder="Massage Relaxant 1h"
                          required
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="moyenPaiement" className="block text-sm font-medium text-gray-700">
                        Moyen de paiement *
                      </label>
                      <select
                        id="moyenPaiement"
                        name="moyenPaiement"
                        value={formData.moyenPaiement}
                        onChange={handleChange}
                        className="text-gray-800 p-1 mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 sm:text-sm"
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
                      <label htmlFor="dateExpiration" className="block text-sm font-medium text-gray-700">
                        Date d'expiration
                      </label>
                      <div className="mt-1 block w-full rounded-md border border-gray-300 bg-gray-100 py-2 px-3 text-sm text-gray-700">
                        {new Date(formData.dateExpiration).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="notes" className="block text-sm font-medium text-gray-700">
                        Notes (optionnel)
                      </label>
                      <div className="mt-1">
                        <textarea
                          rows={3}
                          name="notes"
                          id="notes"
                          value={formData.notes}
                          onChange={handleChange}
                          className="text-gray-800 p-1 mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 sm:text-sm"
                          placeholder="Informations complémentaires..."
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end space-x-3">
                    <button
                      type="button"
                      className="inline-flex justify-center rounded-md border border-gray-300 bg-white py-2 px-4 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
                      onClick={onClose}
                      disabled={isSubmitting}
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="inline-flex justify-center rounded-md border border-transparent bg-rose-600 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 disabled:opacity-50"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </form>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
