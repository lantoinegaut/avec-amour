import { BonCadeau } from '@/types';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useRouter } from 'next/navigation';

interface BonCadeauCardProps {
  bon: BonCadeau;
  isExpired: (bon: BonCadeau) => boolean;
}

export default function BonCadeauCard({ bon, isExpired }: BonCadeauCardProps) {
  const router = useRouter();
  const expired = isExpired(bon);
  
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
        
        
      </div>
    </div>
  );
}
