import { useAuth } from '@/context/AuthContext';
import Image from 'next/image';

const AuthButton = () => {
  const { user, signinWithGoogle, logout } = useAuth();

  const handleGoogleSignIn = async () => {
    console.log('Bouton de connexion cliqué');
    try {
      console.log('Appel à signinWithGoogle...');
      const result = await signinWithGoogle();
      console.log('Résultat de signinWithGoogle:', result);
    } catch (error) {
      console.error("Erreur lors de la connexion:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Erreur lors de la déconnexion:", error);
    }
  };

  return (
    <div className="flex items-center gap-4">
      {user ? (
        <div className="flex items-center gap-4">
          {user.photoURL && (
            <Image
              src={user.photoURL}
              alt={user.displayName || 'User'}
              width={32}
              height={32}
              className="rounded-full"
            />
          )}
          <span className="hidden md:inline">
            {user.displayName || user.email}
          </span>
          <button
            onClick={handleLogout}
            className="p-2 text-red-600 hover:text-white hover:bg-red-600 rounded-full focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-colors"
            title="Déconnexion"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      ) : (
        <button
          onClick={(e) => {
            console.log('Clic sur le bouton détecté');
            e.preventDefault();
            e.stopPropagation();
            handleGoogleSignIn();
          }}
          className="flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <svg
            className="w-4 h-4 mr-2"
            aria-hidden="true"
            focusable="false"
            data-prefix="fab"
            data-icon="google"
            role="img"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 488 512"
          >
            <path
              fill="currentColor"
              d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.3 3.9 41.4z"
            ></path>
          </svg>
          Se connecter avec Google
        </button>
      )}
    </div>
  );
};

export default AuthButton;
