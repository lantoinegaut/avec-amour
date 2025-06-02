import { FicheClient, BonCadeau, BonCadeauFormData, PrestationUtilisee } from '@/types';

type FicheClientInput = {
  nom: string;
  prenom: string;
  telephone: string;
  dateNaissance: string;
  note?: string;
  prestations?: Array<{
    id: string;
    date: string;
    nom: string;
    prix: number;
    moyenPaiement: string;
  }>;
  userId?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

type BonCadeauInput = Omit<BonCadeauFormData, 'montant'> & {
  montant: number;
  userId?: string;
  dateEmission?: string | Date;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

declare module '@/lib/firebase' {
  // Fiches clientes
  export function getFicheClient(ficheId: string): Promise<FicheClient | null>;
  export function getFichesClientesByUser(userId: string): Promise<FicheClient[]>;
  export function addFicheClient(userId: string, ficheData: FicheClientInput): Promise<FicheClient>;
  export function updateFicheClient(
    ficheId: string, 
    ficheData: FicheClientInput & { id?: string; userId?: string; createdAt?: string | Date; updatedAt?: string | Date; }
  ): Promise<FicheClient>;
  export function deleteFicheClient(ficheId: string): Promise<boolean>;

  // Bons cadeaux
  export function getBonsCadeauxByUser(userId: string): Promise<BonCadeau[]>;
  export function getBonCadeau(bonCadeauId: string): Promise<BonCadeau | null>;
  export function addBonCadeau(userId: string, bonCadeauData: BonCadeauFormData): Promise<BonCadeau>;
  export function updateBonCadeau(
    bonCadeauId: string, 
    bonCadeauData: Partial<BonCadeauFormData> & { 
      utilise?: boolean; 
      dateUtilisation?: string | null;
      prestationUtilisee?: PrestationUtilisee | null;
    }
  ): Promise<BonCadeau>;
  export function deleteBonCadeau(bonCadeauId: string): Promise<boolean>;
}

export {};
