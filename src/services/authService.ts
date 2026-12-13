import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Profile, UserRole } from '../types/database.types';

// Rôles qu'un utilisateur peut choisir lui-même. Les rôles admin sont attribués
// uniquement par l'administration (ou en SQL pour le tout premier compte).
export const SELF_SERVICE_ROLES: UserRole[] = ['customer', 'seller', 'driver'];

export type VehicleType = 'motorcycle' | 'bicycle' | 'car';

export const VEHICLE_LABEL: Record<string, string> = {
  motorcycle: 'Moto',
  bicycle: 'Vélo',
  car: 'Voiture ou utilitaire',
};

export interface SignUpParams {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role?: UserRole;
  vehicleType?: VehicleType;
}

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

  async signUp(params: SignUpParams): Promise<Profile> {
    const { email, password, fullName } = params;
    const role: UserRole = params.role && SELF_SERVICE_ROLES.includes(params.role) ? params.role : 'customer';
    const phone = params.phone?.trim() || null;
    const vehicleType: VehicleType = role === 'driver' && params.vehicleType ? params.vehicleType : 'motorcycle';

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
            phone,
            vehicle_type: vehicleType,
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
        // Confirmation d'email activée : le profil existe (créé par le trigger) mais
        // la session n'est pas encore ouverte.
        throw new Error("Compte créé. Vérifiez votre boîte mail pour confirmer votre adresse, puis connectez-vous.");
      }

      return profile;
    }

    // Local execution
    const existing = localDb.getProfiles().find((p) => p.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      throw new Error("Un compte avec cet email existe déjà.");
    }

    // Mode démo : le premier compte créé devient administrateur pour pouvoir tout tester.
    const isFirstAccount = localDb.getProfiles().length === 0;

    const newProfile: Profile = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      email,
      full_name: fullName,
      phone,
      avatar_url: null,
      role: isFirstAccount ? 'superadmin' : role,
      is_driver_approved: false,
      driver_status: 'offline',
      vehicle_type: vehicleType,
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

    // Mêmes garde-fous que le trigger SQL protect_profile_columns
    const safe: Partial<Profile> = { ...updates };
    delete safe.id;
    delete safe.email;
    delete safe.is_driver_approved;
    if (safe.role && safe.role !== current.role) {
      if (!SELF_SERVICE_ROLES.includes(current.role) || !SELF_SERVICE_ROLES.includes(safe.role)) {
        throw new Error("Changement de rôle non autorisé");
      }
      if (safe.role === 'driver') {
        safe.is_driver_approved = false;
        safe.driver_status = 'offline';
      }
    }
    if (safe.driver_status && safe.driver_status !== 'offline' && !(current.role === 'driver' && current.is_driver_approved)) {
      throw new Error("Votre compte livreur doit d'abord être validé");
    }
    const updated = { ...current, ...safe, updated_at: new Date().toISOString() };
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
