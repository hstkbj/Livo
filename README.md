# 🛵 LIVO — Plateforme de Livraison Express & Marketplace (Bénin)

LIVO est une application web moderne de livraison à la demande et marketplace locale conçue pour le contexte urbain de Cotonou, Calavi et Porto-Novo au Bénin.

Elle combine la commande de produits chez des commerçants locaux, la demande de courses directes point-à-point en deux-roues, le suivi en temps réel sur Google Maps, le paiement Mobile Money (MTN & Moov via FedaPay) et une gestion multi-rôles complète (Clients, Vendeurs, Livreurs, Administrateurs).

---

## 📑 Sommaire
1. [Stack Technique](#-stack-technique)
2. [Commandes & Démarrage Rapide](#-commandes--démarrage-rapide)
3. [Guide d'obtention des Clés API](#-guide-dobtention-des-clés-api)
4. [Déploiement sur Vercel](#-déploiement-sur-vercel)
5. [Architecture Backend : Supabase & React Query](#-architecture-backend--supabase--react-query)
6. [Guide des Migrations & Base de Données Supabase](#-guide-des-migrations--base-de-données-supabase)
7. [Structure du Projet](#-structure-du-projet)

---

## 🛠 Stack Technique

- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion.
- **Gestion d'État & Cache Asynchrone** : TanStack React Query v5.
- **Cartographie & Navigation** : Google Maps Platform (`@vis.gl/react-google-maps`, Routes API, Advanced Markers).
- **Backend & Base de Données** : Supabase (PostgreSQL 15+, Row Level Security, Realtime, Auth, Storage, Edge Functions).
- **Paiements** : FedaPay (MTN Mobile Money, Moov Money Bénin, Carte bancaire).
- **Mode Hybride** : Fonctionne avec une base Supabase réelle connectée, ou en mode démonstration local (`localDb.ts`) si les clés ne sont pas encore configurées.

---

## ⚡ Commandes & Démarrage Rapide

### 1. Prérequis
- [Node.js](https://nodejs.org/) v18 ou supérieur (ou [Bun](https://bun.sh/)).
- Git.

### 2. Cloner le projet et installer les dépendances
```bash
# Cloner le dépôt
git clone <URL_DU_REPO>
cd <NOM_DU_DOSSIER>

# Installer les dépendances
npm install
# ou avec bun :
# bun install
```

### 3. Configurer l'environnement
Copiez le fichier d'exemple et renseignez vos clés :
```bash
cp .env.example .env
```

### 4. Lancer le serveur de développement local
```bash
npm run dev
```
L'application sera accessible sur `http://localhost:3000` (ou le port indiqué dans le terminal).

### 5. Compiler pour la production
```bash
npm run build
```
Les fichiers statiques optimisés sont générés dans le dossier `dist/`.

### 6. Vérifier les types TypeScript et le code
```bash
npm run lint
```

---

## 🔑 Guide d'obtention des Clés API

Créez ou éditez le fichier `.env` à la racine du projet avec les variables suivantes :

```env
# Supabase (Client public)
VITE_SUPABASE_URL="https://votre-projet.supabase.co"
VITE_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5c..."

# Google Maps Platform
VITE_GOOGLE_MAPS_API_KEY="AIzaSy..."

# FedaPay Bénin (Paiement Mobile Money)
FEDAPAY_PUBLIC_KEY="pk_sandbox_..."
FEDAPAY_SECRET_KEY="sk_sandbox_..."
FEDAPAY_ENVIRONMENT="sandbox" # ou "live" pour la production

# Supabase Service Role (Optionnel, uniquement pour Edge Functions / Backend)
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5c..."

# Gemini AI (Optionnel pour fonctionnalités d'assistance intelligente)
GEMINI_API_KEY="AIzaSy..."
```

---

### 1. Supabase (`VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`)
1. Rendez-vous sur [supabase.com](https://supabase.com) et créez un compte gratuit.
2. Cliquez sur **"New project"**, choisissez un nom (ex: `livo-benin`), un mot de passe sécurisé pour la BDD et sélectionnez la région la plus proche (ex: `eu-central-1` Francfort ou `eu-west-3` Paris).
3. Une fois le projet prêt, rendez-vous dans le menu **Settings** (icône roue crantée) > **API**.
4. Copiez les valeurs suivantes :
   - **Project URL** ➔ à mettre dans `VITE_SUPABASE_URL`.
   - **Project API Keys > anon (public)** ➔ à mettre dans `VITE_SUPABASE_ANON_KEY`.
   - *(Optionnel pour les Edge Functions)* **service_role (secret)** ➔ à mettre dans `SUPABASE_SERVICE_ROLE_KEY`.

---

### 2. Google Maps Platform (`VITE_GOOGLE_MAPS_API_KEY`)

Vous avez **deux options** selon votre stade de développement :

#### Option A : Maps Demo Key (Rapide, Gratuit, Sans carte bancaire)
Idéal pour tester immédiatement sans configurer de compte Google Cloud avec facturation :
1. Accédez à la page [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key).
2. Générez une clé de démonstration en un clic.
3. Copiez-la dans `VITE_GOOGLE_MAPS_API_KEY`.

#### Option B : Clé Google Cloud Console (Pour la production)
1. Rendez-vous sur [Google Cloud Console](https://console.cloud.google.com/).
2. Créez un projet ou sélectionnez un projet existant.
3. Activez les 3 API nécessaires dans **APIs & Services > Library** :
   - **Maps JavaScript API** (affichage de la carte et marqueurs).
   - **Routes API** (calcul d'itinéraire deux-roues et voiture, tracé du trajet).
   - **Places API (New)** (recherche d'adresses et autocomplétion).
4. Allez dans **APIs & Services > Credentials** > **Create Credentials** > **API Key**.
5. **Recommandé pour la sécurité** : Restreignez la clé API :
   - *Application restrictions* : HTTP referrers (ajoutez votre domaine Vercel `https://votre-app.vercel.app/*` et `http://localhost:*`).
   - *API restrictions* : Restreignez aux 3 APIs activées ci-dessus.

---

### 3. FedaPay Bénin (`FEDAPAY_PUBLIC_KEY` & `FEDAPAY_SECRET_KEY`)
1. Inscrivez-vous sur [fedapay.com](https://fedapay.com) (ou [sandbox.fedapay.com](https://sandbox.fedapay.com) pour les tests).
2. Activez le mode **Test** (Sandbox).
3. Rendez-vous dans **Paramètres > Clés d'API**.
4. Copiez la clé publique (`pk_sandbox_...`) et la clé secrète (`sk_sandbox_...`).
5. Configurez le numéro de test MTN Bénin ou Moov Money pour valider les paiements fictifs.

---

## 🚀 Déploiement sur Vercel

Le projet est déjà pré-configuré pour un déploiement Vercel grâce au fichier `vercel.json` à la racine, qui gère les redirections SPA (pour éviter les erreurs 404 lors du rechargement de routes comme `/marketplace` ou `/driver/dashboard`).

### Méthode 1 : Via l'interface web Vercel (Recommandée)

1. Poussez votre code sur GitHub, GitLab ou Bitbucket.
2. Rendez-vous sur [vercel.com](https://vercel.com) et connectez-vous.
3. Cliquez sur **"Add New..."** > **"Project"**.
4. Importez votre dépôt Git.
5. Vercel détecte automatiquement **Vite** :
   - **Framework Preset** : `Vite`
   - **Build Command** : `npm run build`
   - **Output Directory** : `dist`
6. Dans la section **Environment Variables**, ajoutez les variables suivantes :
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_GOOGLE_MAPS_API_KEY`
   - `FEDAPAY_PUBLIC_KEY`
   - `FEDAPAY_ENVIRONMENT` (ex: `production` ou `sandbox`)
7. Cliquez sur **Deploy**. Votre application sera disponible en quelques secondes avec HTTPS automatique !

### Méthode 2 : Via la CLI Vercel

```bash
# Installer la CLI Vercel globalement
npm install -g vercel

# Se connecter à son compte
vercel login

# Lancer le déploiement de prévisualisation
vercel

# Déployer directement en production
vercel --prod
```

### Le fichier `vercel.json` inclus
```json
{
  "version": 2,
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```
Ce fichier garantit que toutes les requêtes d'URL sont dirigées vers `/index.html` pour que **React Router** prenne le relais côté client.

---

## 🔄 Architecture Backend : Supabase & React Query

LIVO utilise le pattern moderne **BaaS + Async Cache** :
- **Supabase** sert de backend : base PostgreSQL, authentification JWT, politiques de sécurité (RLS), stockage de fichiers (logos, photos produits) et diffusion en direct via WebSockets (Realtime).
- **TanStack React Query v5** gère tout le cycle de vie asynchrone côté client : mise en cache, déduplication, requêtage en arrière-plan et invalidation automatique.

### 1. Configuration du Client React Query (`src/main.tsx`)
Le fournisseur racine enveloppe l'application avec une configuration résiliente :
```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // Les données sont fraîches pendant 2 min
      gcTime: 1000 * 60 * 10,   // Les données inactives restent en mémoire 10 min
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
```

### 2. Comment créer et consommer une requête (`useQuery`)
Les hooks prêts à l'emploi sont centralisés dans `src/hooks/useSupabaseQueries.ts`.

Exemple : Récupération des boutiques avec cache intelligent :
```tsx
import { useQuery } from '@tanstack/react-query';
import { storeService } from '../services/storeService';

export function useStoresQuery() {
  return useQuery({
    queryKey: ['stores'],
    queryFn: () => storeService.getAllStores(),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}
```
Utilisation dans un composant :
```tsx
const { data: stores, isLoading, error } = useStoresQuery();

if (isLoading) return <Spinner />;
if (error) return <ErrorMessage message={error.message} />;

return (
  <div>
    {stores?.map((store) => (
      <StoreCard key={store.id} store={store} />
    ))}
  </div>
);
```

### 3. Mutations et Invalidation de Cache (`useMutation`)
Lors d'une action d'écriture (création de commande, mise à jour de statut de livraison), on utilise `useMutation` et on invalide la clé de requête pour forcer un rafraîchissement automatique sans rechargement de page :

```tsx
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { orderService } from '../services/orderService';

export function useCreateOrderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newOrderData) => orderService.createOrder(newOrderData),
    onSuccess: () => {
      // Invalide et actualise automatiquement la liste des commandes
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
    },
  });
}
```

### 4. Couplage Supabase Realtime + React Query
Pour le suivi en direct des livreurs et livraisons, le hook `useRealtimeDeliverySync` écoute les changements PostgreSQL et déclenche l'invalidation du cache React Query :

```tsx
export function useRealtimeDeliverySync(deliveryId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!deliveryId || !isSupabaseConfigured()) return;

    const channel = supabase
      .channel(`delivery_${deliveryId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deliveries',
          filter: `id=eq.${deliveryId}`,
        },
        () => {
          // Rafraîchit les composants abonnés en temps réel
          queryClient.invalidateQueries({ queryKey: ['delivery', deliveryId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [deliveryId, queryClient]);
}
```

---

## 🗄 Guide des Migrations & Base de Données Supabase

Le dossier `supabase/migrations/` contient 10 fichiers SQL ordonnés qui configurent l'intégralité du schéma de données, des types ENUM, des contraintes et des politiques de sécurité (RLS) :

| Fichier | Rôle |
| :--- | :--- |
| `00001_initial_schema.sql` | Extensions (`uuid-ossp`, `pgcrypto`) et ENUMs (rôles, statuts de commande, livraisons, paiements) |
| `00002_profiles.sql` | Table `profiles` liée à `auth.users` (client, vendeur, livreur, admin) |
| `00003_stores.sql` | Table `stores` (boutiques des vendeurs, adresses, logos, statuts) |
| `00004_products.sql` | Table `products` (catalogue marchand, prix en FCFA, stock, images) |
| `00005_deliveries.sql` | Table `deliveries` (courses express, coordonnées GPS départ/arrivée, OTP, frais) |
| `00006_orders.sql` | Tables `orders` et `order_items` (paniers et commandes marketplace) |
| `00007_driver_locations.sql` | Table `driver_locations` pour la position temps réel des motocyclistes |
| `00008_notifications.sql` | Table `notifications` (alertes push in-app pour chaque rôle) |
| `00009_delivery_settings_and_transactions.sql` | Table `delivery_settings` (tarifs au km) et `transactions` (FedaPay) |
| `00010_rls_and_rpc.sql` | Fonctions PostgreSQL stockées et politiques Row Level Security (RLS) |

---

### Méthode 1 : Déploiement direct via le tableau de bord Supabase (Sans CLI)

C'est la méthode la plus simple pour démarrer :
1. Connectez-vous sur votre tableau de bord Supabase.
2. Ouvrez le menu **SQL Editor** dans la barre latérale gauche.
3. Cliquez sur **"New query"**.
4. Copiez et collez le contenu des fichiers de migration dans l'ordre (de `00001_` à `00010_`), ou regroupez-les, puis cliquez sur **"Run"**.
5. *(Optionnel)* Exécutez le script de données de test situé dans `supabase/seed.sql` pour avoir des commerces et livreurs prêts à l'emploi.

---

### Méthode 2 : Déploiement professionnel avec la CLI Supabase

#### 1. Installer la CLI Supabase
```bash
npm install -g supabase
# ou sur macOS avec Homebrew :
# brew install supabase/tap/supabase
```

#### 2. Se connecter et lier son projet distant
```bash
# S'authentifier auprès de Supabase
supabase login

# Lier le projet local à votre projet Supabase en ligne
# (L'ID du projet se trouve dans l'URL de votre dashboard : https://supabase.com/dashboard/project/<PROJECT_ID>)
supabase link --project-ref <VOTRE_PROJECT_ID>
```

#### 3. Appliquer les migrations existantes
```bash
# Pousser toutes les migrations locales vers votre base de données Supabase
supabase db push
```

#### 4. Créer une nouvelle migration
Pour ajouter une nouvelle table ou modifier une colonne :
```bash
# Générer un nouveau fichier de migration horodaté
supabase migration new ajouter_systeme_de_pourboires
```
Cela crée un fichier `supabase/migrations/<timestamp>_ajouter_systeme_de_pourboires.sql`. Écrivez votre SQL, puis déployez-le :
```bash
supabase db push
```

#### 5. Développement local avec Docker (Optionnel)
Si vous disposez de Docker sur votre machine :
```bash
# Démarrer une instance locale complète de Supabase (BDD, Auth, Studio)
supabase start

# Réinitialiser la BDD locale et ré-exécuter toutes les migrations + le seed :
supabase db reset

# Ouvrir le dashboard local Supabase Studio
# Disponible sur http://localhost:54323
```

---

## 📁 Structure du Projet

```
├── public/                 # Assets statiques (icônes, manifest PWA)
├── src/
│   ├── components/         # Composants réutilisables
│   │   ├── auth/           # Formulaires de connexion / inscription
│   │   ├── layout/         # Navbar, Footer, MobileNav, CartDrawer
│   │   ├── map/            # MapView Google Maps (@vis.gl/react-google-maps)
│   │   ├── marketplace/    # StoreCard, ProductCard, Catégories
│   │   └── ui/             # Composants de base (boutons, badges, modales)
│   ├── contexts/           # Contextes React globaux (AuthContext, CartContext)
│   ├── hooks/              # Custom hooks (useSupabaseQueries, useDriverLocation, etc.)
│   ├── lib/                # Utilitaires (calcul de distance haversine, prix au km)
│   ├── pages/              # Vues complètes organisées par rôle
│   │   ├── public/         # Accueil, Marketplace, Suivi de colis, Course directe
│   │   ├── customer/       # Mes Commandes, Mes Livraisons
│   │   ├── seller/         # Dashboard Vendeur, Gestion Produits, Commandes
│   │   ├── driver/         # Dashboard Livreur, Radar de courses, Revenus
│   │   └── admin/          # Administration globale, Tarifs, Utilisateurs
│   ├── services/           # Services API Supabase & fallback localDb
│   │   ├── supabaseClient.ts # Initialisation Supabase Client
│   │   ├── storeService.ts
│   │   ├── productService.ts
│   │   ├── orderService.ts
│   │   ├── deliveryService.ts
│   │   ├── paymentService.ts # Intégration FedaPay
│   │   └── localDb.ts      # Données de démonstration hors-ligne
│   ├── types/              # Définitions TypeScript (database.types.ts, etc.)
│   ├── App.tsx             # Configuration des routes React Router
│   ├── main.tsx            # Point d'entrée avec QueryClientProvider
│   └── index.css           # Thème Tailwind CSS
├── supabase/
│   ├── migrations/         # Les 10 fichiers de migration SQL
│   ├── functions/          # Edge Functions (ex: fedapay-webhook)
│   ├── seed.sql            # Jeu de données d'essai pour le Bénin
│   └── config.toml         # Configuration locale Supabase CLI
├── vercel.json             # Configuration de déploiement et rewrites SPA Vercel
├── vite.config.ts          # Configuration Vite
├── package.json            # Dépendances et scripts npm
└── README.md               # Documentation du projet
```

---

## 🤝 Contribution & Bonnes Pratiques

1. **Variables secrètes** : Ne commitez jamais les fichiers `.env` contenant vos clés réelles.
2. **Clés publiques vs secrètes** : Seules les variables préfixées par `VITE_` sont accessibles dans le navigateur. Les clés comme `SUPABASE_SERVICE_ROLE_KEY` ou `FEDAPAY_SECRET_KEY` doivent être réservées aux Edge Functions ou serveurs sécurisés.
3. **Sécurité RLS** : Toute nouvelle table doit avoir la sécurité RLS activée (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) avec les politiques appropriées.

---

Développé pour moderniser et fiabiliser la logistique urbaine et le commerce de proximité à Cotonou et au Bénin.
