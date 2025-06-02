export interface BonCadeau {
  id: string;
  code: string;
  type: 'prestation' | 'valeur';
  montant: number;
  clientNom: string;
  clientPrenom: string;
  dateEmission: Date;
  dateExpiration: Date;
  utilise: boolean;
  dateUtilisation: Date | null;
  prestationUtilisee?: {
    id: string;
    date: string;
    nom: string;
    prix: number;
  } | null;
  notes?: string;
  userId: string;
  montantRestant: number;
  createdAt: Date;
  updatedAt: Date;
  prestation?: string;
}
