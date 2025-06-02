// src/app/fiches-clientes/edit/[id]/page.tsx
import { notFound } from 'next/navigation';
import ClientEditPage from './client-edit-page';

export async function generateStaticParams() {
  // Retournez un tableau vide si vous ne voulez pas pré-rendre de pages spécifiques
  // ou retournez un tableau d'objets avec les paramètres pour les pages que vous voulez pré-rendre
  // Exemple : return [{ id: '1' }, { id: '2' }];
  return [];
}


export default async function Page({ params }: { params: { id: string } }) {
  // Vérification côté serveur
  const id = params?.id;
  
  if (!id) {
    notFound();
  }

  // Vous pouvez ajouter ici une vérification côté serveur si nécessaire
  // par exemple, vérifier si le client existe dans la base de données
  
  return <ClientEditPage params={{ id }} />;
}
