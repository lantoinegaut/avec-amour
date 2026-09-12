/**
 * Vérifie si une date d'anniversaire tombe dans les prochains jours
 * @param birthDateString La date de naissance au format YYYY-MM-DD
 * @param daysInFuture Nombre de jours dans le futur à vérifier (par défaut 7)
 * @returns Un objet avec:
 *   - isUpcoming: boolean - si l'anniversaire est à venir
 *   - daysUntil: number - nombre de jours restants
 *   - isToday: boolean - si c'est l'anniversaire aujourd'hui
 */
export const isBirthdayComing = (birthDateString: string, daysInFuture: number = 7) => {
  if (!birthDateString) return { isUpcoming: false, daysUntil: 0, isToday: false };

  const today = new Date();
  const currentYear = today.getFullYear();
  
  // Créer la date d'anniversaire pour l'année en cours
  const [year, month, day] = birthDateString.split('-').map(Number);
  const birthDateThisYear = new Date(currentYear, month - 1, day);
  
  // Créer la date d'anniversaire pour l'année prochaine (au cas où on est en fin d'année)
  const birthDateNextYear = new Date(currentYear + 1, month - 1, day);
  
  // Calculer la différence en jours
  const msPerDay = 24 * 60 * 60 * 1000;
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  
  // Vérifier l'anniversaire cette année
  let diffDays = Math.round((birthDateThisYear.getTime() - todayStart.getTime()) / msPerDay);
  
  // Si la date est déjà passée cette année, vérifier l'année prochaine
  if (diffDays < 0) {
    diffDays = Math.round((birthDateNextYear.getTime() - todayStart.getTime()) / msPerDay);
  }
  
  const isUpcoming = diffDays >= 0 && diffDays <= daysInFuture;
  const isToday = diffDays === 0;
  
  return {
    isUpcoming,
    daysUntil: diffDays,
    isToday
  };
};

/**
 * Formate une date pour l'affichage (ex: "15 janvier")
 */
export const formatBirthdayDate = (dateString: string): string => {
  if (!dateString) return '';
  
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  
  const options: Intl.DateTimeFormatOptions = { 
    day: 'numeric', 
    month: 'long',
    //timeZone: 'UTC' // Pour éviter les décalages de fuseau horaire
  };
  
  return date.toLocaleDateString('fr-FR', options);
};
