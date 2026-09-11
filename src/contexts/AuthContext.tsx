import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Profile, UserRole } from '../types/database.types';
import { authService } from '../services/authService';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

interface AuthContextType {
  user: Profile | null;
  isLoading: boolean;
  isSupabaseLive: boolean;
  signIn: (email: string, pass: string) => Promise<Profile>;
  signUp: (email: string, pass: string, name: string, role?: UserRole) => Promise<Profile>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  switchRole: (newRole: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const isSupabaseLive = isSupabaseConfigured();

  const loadUser = async () => {
    try {
      setIsLoading(true);
      const profile = await authService.getCurrentUser();
      setUser(profile);
    } catch (err) {
      console.error("Erreur lors de la récupération du profil:", err);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadUser();

    if (isSupabaseLive) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle();
          setUser(profile || null);
        } else {
          setUser(null);
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [isSupabaseLive]);

  const signIn = async (email: string, pass: string) => {
    const profile = await authService.signIn(email, pass);
    setUser(profile);
    return profile;
  };

  const signUp = async (email: string, pass: string, name: string, role?: UserRole) => {
    const profile = await authService.signUp(email, pass, name, role);
    setUser(profile);
    return profile;
  };

  const signOut = async () => {
    await authService.signOut();
    setUser(null);
  };

  const refreshProfile = async () => {
    await loadUser();
  };

  const switchRole = async (newRole: UserRole) => {
    if (!user) return;
    const updated = await authService.updateProfile(user.id, { role: newRole });
    setUser(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isSupabaseLive,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        switchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
