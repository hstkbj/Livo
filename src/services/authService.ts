import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Profile, UserRole } from '../types/database.types';

export const authService = {
  async getCurrentUser(): Promise<Profile | null> {
    if (isSupabaseConfigured()) {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return null;

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      return profile || null;
    }

    return localDb.getCurrentUser();
  },

  async signUp(email: string, password: string, fullName: string, role: UserRole = 'customer'): Promise<Profile> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
          },
        },
      });

      if (error) throw new Error(error.message);
      if (!data.user) throw new Error("Échec de la création du compte.");

      // Fetch newly created profile
      const { data: profile, error: pError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (pError || !profile) {
        // Fallback manual profile insertion if trigger is delayed
        const newProfile: Profile = {
          id: data.user.id,
          email,
          full_name: fullName,
          phone: null,
          avatar_url: null,
          role,
          is_driver_approved: role === 'driver' ? false : true,
          driver_status: 'offline',
          vehicle_type: 'motorcycle',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        await supabase.from('profiles').insert(newProfile);
        return newProfile;
      }

      return profile;
    }

    // Local execution
    const existing = localDb.getProfiles().find((p) => p.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      throw new Error("Un compte avec cet email existe déjà.");
    }

    const newProfile: Profile = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      email,
      full_name: fullName,
      phone: null,
      avatar_url: null,
      role,
      is_driver_approved: role === 'driver' ? false : true,
      driver_status: 'offline',
      vehicle_type: 'motorcycle',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    localDb.saveProfile(newProfile);
    localDb.setCurrentUser(newProfile);
    return newProfile;
  },

  async signIn(email: string, password: string): Promise<Profile> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error("Échec de connexion.");

      const { data: profile, error: pError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (pError || !profile) {
        throw new Error("Profil utilisateur introuvable.");
      }
      return profile;
    }

    const found = localDb.getProfiles().find((p) => p.email.toLowerCase() === email.toLowerCase());
    if (!found) {
      throw new Error("Identifiants incorrects ou compte inexistant.");
    }

    localDb.setCurrentUser(found);
    return found;
  },

  async signOut(): Promise<void> {
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut();
    }
    localDb.setCurrentUser(null);
  },

  async updateProfile(id: string, updates: Partial<Profile>): Promise<Profile> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    }

    const current = localDb.getProfiles().find((p) => p.id === id);
    if (!current) throw new Error("Profil introuvable.");
    const updated = { ...current, ...updates, updated_at: new Date().toISOString() };
    localDb.saveProfile(updated);
    if (localDb.getCurrentUser()?.id === id) {
      localDb.setCurrentUser(updated);
    }
    return updated;
  },

  async resetPassword(email: string): Promise<void> {
    if (isSupabaseConfigured()) {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) throw new Error(error.message);
    }
  },
};
