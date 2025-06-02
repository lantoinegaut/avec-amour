import { notFound } from 'next/navigation';
import ClientPage from './client-page';

// Supprimer la ligne suivante :
// export const dynamic = 'force-dynamic';

export async function generateStaticParams() {
  // Retournez un tableau vide si vous ne voulez pas pré-rendre de pages spécifiques
  // ou retournez un tableau d'objets avec les paramètres pour les pages que vous voulez pré-rendre
  // Exemple : return [{ id: '1' }, { id: '2' }];
  return [];
}

export default async function Page({ params }: { params: { id: string } }) {
  const id = params?.id;
  
  if (!id) {
    notFound();
  }
  
  return <ClientPage params={{ id }} />;
}