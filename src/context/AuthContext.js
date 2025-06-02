import { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut,
  GoogleAuthProvider
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signinWithGoogle = async () => {
    console.log('signinWithGoogle appelé');
    try {
      console.log('Tentative de connexion avec Google...');
      const result = await signInWithPopup(auth, googleProvider);
      console.log('Résultat de signInWithPopup:', result);
      
      const credential = GoogleAuthProvider.credentialFromResult(result);
      console.log('Crédential obtenue:', credential);
      
      const token = credential?.accessToken;
      console.log('Token d\'accès:', token);
      
      // L'utilisateur est déjà mis à jour via onAuthStateChanged
      return { success: true };
    } catch (error) {
      console.error("Erreur lors de la connexion avec Google:", error);
      console.error("Code d'erreur:", error.code);
      console.error("Message d'erreur:", error.message);
      console.error("Email de l'erreur:", error.email);
      console.error("Crédential de l'erreur:", GoogleAuthProvider.credentialFromError(error));
      return { success: false, error: error.message };
    }
  };

  const logout = async () => {
    setUser(null);
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, signinWithGoogle, logout }}>
      {loading ? null : children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
