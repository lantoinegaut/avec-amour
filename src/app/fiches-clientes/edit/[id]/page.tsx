'use client';

import { useState, useEffect } from 'react';

// This function tells Next.js which paths to pre-render at build time
export async function generateStaticParams() {
  // In a real app, you would fetch the list of client IDs from your database
  // For now, we'll return an empty array since these are dynamic pages
  return [];
}

// Or if you know the client IDs in advance, you can return them directly:
// export async function generateStaticParams() {
//   return [
//     { id: 'client1' },
//     { id: 'client2' },
//     // Add more client IDs as needed
//   ];
// }
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import FicheClientForm from '@/components/FicheClientForm';
import { api } from '@/lib/firebase';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { FicheClient, FicheClientFormData } from '@/types';

export default function EditFicheClient({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [initialData, setInitialData] = useState<FicheClient | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Récupérer les données initiales du client
  useEffect(() => {
    const fetchClientData = async () => {
      if (!user) {
        router.push('/login');
        return;
      }

      try {
        setLoading(true);
        const clientData = await api.getFicheClient(params.id);
        
        if (!clientData) {
          setError('Client non trouvé');
          return;
        }
        
        // Vérifier que le client appartient à l'utilisateur connecté
        if (clientData.userId !== user.uid) {
          setError('Vous n\'avez pas accès à cette fiche client');
          return;
        }
        
        setInitialData(clientData);
      } catch (err) {
        console.error('Erreur lors de la récupération des données client:', err);
        setError('Erreur lors du chargement des données client');
      } finally {
        setLoading(false);
      }
    };

    fetchClientData();
  }, [params.id, user, router]);

  const handleSubmit = async (data: FicheClientFormData) => {
    if (!user || !initialData) return;

    try {
      setLoading(true);
      
      // Mettre à jour uniquement les champs modifiables
      const updatedData = {
        nom: data.nom,
        prenom: data.prenom,
        telephone: data.telephone,
        dateNaissance: data.dateNaissance,
        note: data.note || '', // Inclure les notes
        // Conserver les champs existants
        prestations: initialData.prestations,
        userId: initialData.userId,
        createdAt: initialData.createdAt,
        updatedAt: new Date().toISOString()
      };
      
      await api.updateFicheClient(initialData.id, updatedData);
      toast.success('Fiche client mise à jour avec succès');
      router.push(`/fiches-clientes/${initialData.id}`);
    } catch (err) {
      console.error('Erreur lors de la mise à jour de la fiche client:', err);
      toast.error('Une erreur est survenue lors de la mise à jour');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    router.push(`/fiches-clientes/${initialData?.id}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-500 mx-auto"></div>
          <p className="mt-4 text-rose-800/70">Chargement des données client...</p>
        </div>
      </div>
    );
  }

  if (error || !initialData) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="w-full max-w-md bg-white/80 backdrop-blur-sm rounded-2xl p-8 shadow-sm text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-rose-800 mb-2">Oups !</h2>
          <p className="text-rose-700 mb-6">{error || 'Client non trouvé'}</p>
          <Link 
            href="/fiches-clientes"
            className="inline-flex items-center px-6 py-2.5 bg-rose-600 text-white rounded-full text-sm font-medium hover:bg-rose-700 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Retour aux fiches clients
          </Link>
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
              href={`/fiches-clientes/${initialData.id}`}
              className="p-2 text-rose-600 hover:bg-rose-50 rounded-full transition-colors"
              title="Retour à la fiche client"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <h1 className="text-2xl font-bold text-rose-800">Modifier la fiche client</h1>
            <div className="w-8"></div> {/* Pour équilibrer le flex */}
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <div className="flex-grow w-full px-4 sm:px-6 py-8">
        <div className="max-w-3xl mx-auto bg-white/80 backdrop-blur-sm rounded-xl shadow-sm p-6">
          <FicheClientForm
            initialData={initialData}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            loading={loading}
            submitButtonText="Mettre à jour"
          />
        </div>
      </div>
    </div>
  );
}
