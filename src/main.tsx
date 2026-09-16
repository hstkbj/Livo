import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import './index.css';

// Client React Query avec configuration de cache optimisée
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutes de validité de cache par défaut
      gcTime: 1000 * 60 * 10, // 10 minutes avant garbage collection
      refetchOnWindowFocus: false, // Évite les requêtes inutiles lors des changements d'onglet
      retry: 1, // 1 tentative supplémentaire en cas d'erreur réseau
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);

