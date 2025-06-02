import { User as FirebaseUser } from 'firebase/auth';

declare module 'next-auth' {
  interface Session {
    user: FirebaseUser & {
      id: string;
      role?: string;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role?: string;
  }
}

declare module '@/lib/firebase' {
  export function getFichesClientesByUser(userId: string): Promise<Array<{
    id: string;
    nom: string;
    prenom: string;
    telephone: string;
    email: string;
    adresse: string;
    dateNaissance: string;
    notes: string;
    userId: string;
    createdAt?: string;
    updatedAt?: string;
  }>>;

  export function addFicheClient(
    userId: string, 
    ficheData: Omit<FicheClient, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<FicheClient>;

  export function updateFicheClient(
    ficheId: string, 
    ficheData: Partial<FicheClient>
  ): Promise<FicheClient>;

  export function deleteFicheClient(ficheId: string): Promise<boolean>;
}

import { Prestation } from './index';

interface FicheClient {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  dateNaissance: string;
  userId: string;
  prestations: Prestation[];
  createdAt: string;
  updatedAt: string;
}

export {};
