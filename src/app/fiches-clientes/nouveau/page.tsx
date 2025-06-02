'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import FicheClientForm from '@/components/FicheClientForm';
import { api } from '@/lib/firebase';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { FicheClient, FicheClientFormData } from '@/types';

export default function NouvelleFicheClient() {
  const router = useRouter();
  const { user } = useAuth() as { user: { uid: string } | null };
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (data: FicheClientFormData) => {
    if (!user) {
      toast.error('Vous devez être connecté pour créer une fiche client');
      return;
    }

    try {
      setLoading(true);
      
      if (!user) {
        throw new Error('Utilisateur non connecté');
      }
      
      // Créer un objet avec les champs attendus
      const ficheData = {
        nom: data.nom,
        prenom: data.prenom,
        telephone: data.telephone,
        dateNaissance: data.dateNaissance,
        note: data.note || '' // Inclure les notes
      };
      
      const newFiche = await api.addFicheClient(user.uid, ficheData);
      toast.success('Fiche client créée avec succès');
      router.push(`/fiches-clientes/${newFiche.id}`);
    } catch (error) {
      console.error('Erreur lors de la création de la fiche client:', error);
      toast.error('Une erreur est survenue lors de la création de la fiche client');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    router.push('/fiches-clientes');
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 to-rose-100 flex flex-col">
      {/* En-tête */}
      <header className="w-full bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="w-full px-4 sm:px-6 py-4">
          <div className="flex justify-between items-center">
            <Link
              href="/fiches-clientes"
              className="p-2 text-rose-600 hover:bg-rose-50 rounded-full transition-colors"
              title="Retour à la liste des clients"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <h1 className="text-2xl font-bold text-rose-800">Nouvelle Fiche Client</h1>
            <div className="w-8"></div> {/* Pour équilibrer le flex */}
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <div className="flex-grow w-full px-4 sm:px-6 py-8">
        <div className="max-w-3xl mx-auto bg-white/80 backdrop-blur-sm rounded-xl shadow-sm p-6">
          <FicheClientForm
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            loading={loading}
            submitButtonText="Créer la fiche"
          />
        </div>
      </div>
    </div>
  );
}
