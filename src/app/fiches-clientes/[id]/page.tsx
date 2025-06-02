// src/app/fiches-clientes/[id]/page.tsx
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import ClientDetail from './index'; // Importing from index.tsx where the component is defined

// This page is now dynamically rendered at request time
export const dynamic = 'force-dynamic';

type PageParams = {
  params: {
    id: string;
  };
};

export default async function Page({ params }: PageParams) {
  // The page will be rendered on each request
  return <ClientDetail params={{ id: params.id }} />;
}