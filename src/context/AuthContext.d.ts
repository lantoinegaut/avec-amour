import { User } from 'firebase/auth';

declare module '@/context/AuthContext' {
  export interface AuthUser {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
  }

  export function useAuth(): {
    user: AuthUser | null;
    loading: boolean;
    signinWithGoogle: () => Promise<{ success: boolean; error?: string }>;
    logout: () => Promise<void>;
  };

  export const AuthContextProvider: React.FC<{ children: React.ReactNode }>;
}
