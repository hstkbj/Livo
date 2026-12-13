import React from 'react';
import { useAuth } from '../../contexts/AuthContext';

/** Prévient clairement quand l'application tourne sans base de données réelle. */
export const DemoBanner: React.FC = () => {
  const { isSupabaseLive } = useAuth();
  if (isSupabaseLive) return null;
  return (
    <div role="note" className="bg-zem text-ink text-xs sm:text-[13px] font-medium text-center px-4 py-1.5">
      Mode démonstration : les données restent dans ce navigateur. Le premier compte créé devient administrateur.
    </div>
  );
};
