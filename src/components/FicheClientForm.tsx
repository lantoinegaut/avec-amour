'use client';

import { useState, useEffect } from 'react';
import { FicheClient, FicheClientFormData } from '@/types';

interface FicheClientFormProps {
  initialData?: Partial<FicheClient>;
  onSubmit: (data: FicheClientFormData) => Promise<void>;
  onCancel: () => void;
  loading: boolean;
  submitButtonText?: string;
  cancelButtonText?: string;
}

export default function FicheClientForm({
  initialData = {
    nom: '',
    prenom: '',
    telephone: '',
    dateNaissance: ''
  },
  onSubmit,
  onCancel,
  loading,
  submitButtonText = 'Enregistrer',
  cancelButtonText = 'Annuler'
}: FicheClientFormProps) {
  const [formData, setFormData] = useState<FicheClientFormData>({
    nom: '',
    prenom: '',
    telephone: '',
    dateNaissance: '',
    note: ''
  });

  // Mettre à jour le formulaire lorsque initialData change
  useEffect(() => {
    const { 
      nom = '', 
      prenom = '', 
      telephone = '', 
      dateNaissance = '',
      note = '' 
    } = initialData || {};
    
    setFormData(prev => ({
      nom: prev.nom === nom ? prev.nom : nom,
      prenom: prev.prenom === prenom ? prev.prenom : prenom,
      telephone: prev.telephone === telephone ? prev.telephone : telephone,
      dateNaissance: prev.dateNaissance === dateNaissance ? prev.dateNaissance : dateNaissance,
      note: prev.note === note ? prev.note : note
    }));
  }, [
    initialData?.nom, 
    initialData?.prenom, 
    initialData?.telephone, 
    initialData?.dateNaissance,
    initialData?.note
  ]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit}>
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-sm overflow-hidden border border-rose-100 p-6">
          <h2 className="text-xl font-semibold text-rose-900 mb-6">
            {initialData ? 'Modifier la fiche client' : 'Nouvelle fiche client'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label htmlFor="nom" className="block text-sm font-medium text-rose-700/80">
                Nom *
              </label>
              <input
                type="text"
                id="nom"
                name="nom"
                value={formData.nom}
                onChange={handleChange}
                className="block w-full px-4 py-2.5 text-gray-900 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                required
                placeholder="Dupont"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="prenom" className="block text-sm font-medium text-rose-700/80">
                Prénom *
              </label>
              <input
                type="text"
                id="prenom"
                name="prenom"
                value={formData.prenom}
                onChange={handleChange}
                className="block w-full px-4 py-2.5 text-gray-900 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                required
                placeholder="Marie"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="telephone" className="block text-sm font-medium text-rose-700/80">
                Téléphone
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-gray-400">+33</span>
                </div>
                <input
                  type="tel"
                  id="telephone"
                  name="telephone"
                  value={formData.telephone}
                  onChange={handleChange}
                  className="block w-full pl-12 pr-4 py-2.5 text-gray-900 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                  placeholder="6 12 34 56 78"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="dateNaissance" className="block text-sm font-medium text-rose-700/80">
                Date de naissance
              </label>
              <div className="relative">
                <input
                  type="date"
                  id="dateNaissance"
                  name="dateNaissance"
                  value={formData.dateNaissance}
                  onChange={handleChange}
                  className="block w-full px-4 py-2.5 text-gray-900 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="md:col-span-2 space-y-2">
              <label htmlFor="note" className="block text-sm font-medium text-rose-700/80">
                Notes
              </label>
              <textarea
                id="note"
                name="note"
                rows={3}
                value={formData.note}
                onChange={handleChange}
                className="block w-full px-4 py-2.5 text-gray-900 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                placeholder="Ajoutez des notes ou des informations complémentaires..."
              />
            </div>
          </div>
          <div className="flex justify-end space-x-3 pt-6 mt-6 border-t border-rose-100">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="px-6 py-2.5 text-sm font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 disabled:opacity-50 transition-colors"
            >
              {cancelButtonText}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center px-6 py-2.5 border border-transparent text-sm font-medium rounded-lg shadow-sm text-white bg-rose-600 hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Enregistrement...
                </>
              ) : (
                submitButtonText
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
