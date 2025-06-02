import { BonCadeau } from '@/types';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface BonCadeauCardProps {
  bon: BonCadeau;
  isExpired: (bon: BonCadeau) => boolean;
  onDelete?: (id: string) => Promise<void>;
}

export default function BonCadeauCard({ bon, isExpired, onDelete }: BonCadeauCardProps) {
  const router = useRouter();
  const expired = isExpired(bon);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const status = bon.utilise 
    ? { text: 'Utilisé', bg: 'bg-green-100', textColor: 'text-green-800' }
    : expired 
      ? { text: 'Expiré', bg: 'bg-red-100', textColor: 'text-red-800' }
      : { text: 'Valide', bg: 'bg-blue-100', textColor: 'text-blue-800' };

  // Formater la date en français
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return format(date, 'PPP', { locale: fr });
    } catch (error) {
      return 'Date invalide';
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onDelete || !window.confirm('Êtes-vous sûr de vouloir supprimer ce bon cadeau ? Cette action est irréversible.')) {
      return;
    }
    
    try {
      setIsDeleting(true);
      await onDelete(bon.id);
    } catch (error) {
      console.error('Erreur lors de la suppression du bon cadeau:', error);
      alert('Une erreur est survenue lors de la suppression du bon cadeau');
      setIsDeleting(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
      
      <div className="p-4">
        {/* En-tête avec code et statut */}
        <div className="flex justify-between items-start mb-3">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Bon : {bon.code}</h3>
            
          </div>
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium`}>
          <p className="text-sm text-gray-500">Expire le {formatDate(bon.dateExpiration)}</p>
          </span>
        </div>
        
        {/* Détails du bon */}
        <div className="mt-4 p-3 bg-gray-100 shadow-sm rounded-lg">
          {bon.prestation && (!bon.montant || bon.montant === 0) ? (
            <div>
              <p className="text-lg font-medium text-gray-900">{bon.prestation}</p>
              <p className="text-xs text-gray-500 mt-1">Prestation</p>
            </div>
          ) : bon.montant && bon.montant > 0 ? (
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {bon.montantRestant !== undefined ? bon.montantRestant.toFixed(2) : bon.montant.toFixed(2)} €
                {bon.montantRestant !== undefined && bon.montantRestant !== bon.montant && (
                  <span className="ml-2 text-sm font-normal text-gray-500 line-through">
                    {bon.montant.toFixed(2)} €
                  </span>
                )}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {bon.prestation ? `Pour: ${bon.prestation}` : 'Montant restant'}
              </p>
            </div>
          ) : (
            <div>
              <p className="text-lg font-medium text-gray-900">Aucun détail</p>
              <p className="text-xs text-gray-500 mt-1">Bon non spécifié</p>
            </div>
          )}
          
        </div>
        {/* Bouton de suppression en bas à droite */}
      {/* Bouton de suppression centré */}
<div className="mt-2 flex justify-center w-full">
  {onDelete && (
    <button
      onClick={handleDelete}
      disabled={isDeleting}
      className="p-1.5 text-gray-400 hover:text-red-500 rounded-full hover:bg-red-50 transition-colors border border-gray-200"
      title="Supprimer ce bon cadeau"
    >
      {isDeleting ? (
        <svg className="h-4 w-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      )}
    </button>
  )}
</div>
        
      </div>
    </div>
  );
}
