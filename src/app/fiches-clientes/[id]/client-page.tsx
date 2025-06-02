<<<<<<< HEAD
'use client';

import { Suspense } from 'react';
import ClientDetail from './index';
import Loading from '@/app/loading';

type ClientPageProps = {
  params: {
    id: string;
  };
};

export default function ClientPage({ params }: ClientPageProps) {
  return (
    <Suspense fallback={<Loading />}>
      <ClientDetail params={{ id: params.id }} />
    </Suspense>
  );
}
=======
// src/app/fiches-clientes/[id]/client-page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Loading from '@/components/Loading';
import ClientDetail from './index';

export default function ClientPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkClient = async () => {
      try {
        // Ici, vous pourriez ajouter une vérification supplémentaire
        // pour vérifier que le client existe dans votre base de données
        // const exists = await api.checkClientExists(params.id);
        // if (!exists) {
        //   setError('Client non trouvé');
        // }
      } catch (err) {
        setError('Erreur lors de la vérification du client!');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    if (params?.id) {
      checkClient();
    } else {
      setError('ID client manquant');
      setIsLoading(false);
    }
  }, [params?.id]);

  if (isLoading) {
    return <Loading />;
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Erreur</h2>
          <p className="text-gray-600">{error}</p>
          <button 
            onClick={() => router.push('/fiches-clientes')}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Retour à la liste
          </button>
        </div>
      </div>
    );
  }

  return <ClientDetail params={params} />;
}
>>>>>>> feature/edit-client-forms
