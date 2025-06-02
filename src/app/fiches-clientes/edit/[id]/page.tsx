// src/app/fiches-clientes/edit/[id]/page.tsx
import { notFound } from 'next/navigation';
import ClientEditPage from './client-edit-page';

// Désactiver le rendu statique pour cette route
export const dynamic = 'force-dynamic';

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
