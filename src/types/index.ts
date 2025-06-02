export type MoyenPaiement = 'espèce' | 'wero' | 'chèque' | 'boncadeau';
export type DeuxiemeMoyenPaiement = 'espèce' | 'wero' | 'chèque';

export interface Prestation {
  id: string;
  date: string; // Format: YYYY-MM-DD
  nom: string;
  prix: number;
  moyenPaiement: MoyenPaiement; // 'espèce', 'wero', 'chèque' ou 'boncadeau'
  bonCadeauId?: string; // ID du bon cadeau utilisé pour cette prestation
  montantBonCadeauUtilise?: number; // Montant utilisé du bon cadeau
  deuxiemeMoyenPaiement?: DeuxiemeMoyenPaiement; // 'espèce', 'wero' ou 'chèque' (uniquement si le premier moyen est 'boncadeau')
  montantDeuxiemePaiement?: number; // Montant du deuxième paiement
}

export interface FicheClient {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  dateNaissance: string; // Format: YYYY-MM-DD
  userId: string;
  note: string; // Champ pour les notes sur le client
  createdAt: string;
  updatedAt: string;
  prestations: Prestation[]; // Liste des prestations, initialement vide
}

export interface FicheClientFormData {
  nom: string;
  prenom: string;
  telephone: string;
  dateNaissance: string;
  note?: string;
}

export interface PrestationUtilisee {
  id: string;
  date: string; // Format: YYYY-MM-DD
  nom: string;
  prix: number;
}

export interface BonCadeau {
  id: string;
  code: string;
  type: 'valeur' | 'prestation';
  montant: number;
  montantRestant?: number; // Montant restant après utilisation partielle
  prestation: string;
  clientNom: string;
  clientPrenom: string;
  dateEmission: string; // Format: ISO string
  dateExpiration: string; // Format: YYYY-MM-DD
  utilise: boolean;
  dateUtilisation: string | null; // Format: ISO string ou null si non utilisé
  prestationUtilisee: PrestationUtilisee | null;
  notes: string;
  userId: string;
  createdAt: string; // Format: ISO string
  updatedAt: string; // Format: ISO string
}

export interface BonCadeauFormData {
  code: string;
  montant: number | '';
  clientNom: string;
  clientPrenom: string;
  dateExpiration: string; // Format: YYYY-MM-DD
  notes?: string;
}
