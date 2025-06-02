// src/app/fiches-clientes/[id]/page.tsx (côté serveur)
import { notFound } from 'next/navigation';
import ClientPage from './client-page';

// Désactiver le rendu statique pour cette route
// car nous avons besoin des paramètres dynamiques à chaque requête
export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: { id: string } }) {
  // Vérification côté serveur
  const id = params?.id;
  
  if (!id) {
    notFound();
  }

  // Vous pouvez ajouter ici une vérification côté serveur si nécessaire
  // par exemple, vérifier si le client existe dans la base de données
  
  return <ClientPage params={{ id }} />;
}