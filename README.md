# Livo

Livraison express et marketplace de proximité pour Cotonou, Calavi et Porto-Novo.

Un client commande chez un commerçant ou envoie un colis d'un point A à un point B. Un livreur validé prend la course, le destinataire suit son colis avec un code `LIV-XXXXXXX`, et Livo prélève une commission sur chaque livraison.

## Espaces

| Espace | Ce qu'on y fait |
|---|---|
| Public | Marketplace, envoi d'un colis, réception avec code, suivi public d'une livraison |
| Client | Panier, paiement à la livraison ou Mobile Money, suivi des commandes et des colis |
| Commerçant | Boutique, catalogue, commandes (accepter, préparer, marquer prête), livraison liée à chaque commande |
| Livreur | Mise en ligne, courses disponibles, avancement de la course, partage de position, gains |
| Administration | Chiffres clés, validation des boutiques et des livreurs, affectation manuelle d'un livreur, commandes, livraisons, rôles, tarifs et commission, paiements |

## Circuit d'une commande

1. Le client commande. Les prix et les frais de livraison sont calculés par la base de données, jamais par le navigateur.
2. Le commerçant accepte, prépare, puis marque la commande prête. Une commande Mobile Money ne peut être acceptée qu'une fois payée.
3. La livraison passe en recherche de livreur et les livreurs disponibles sont notifiés.
4. Un livreur validé prend la course (3 courses actives au maximum), récupère le colis puis le remet.
5. À la remise, la commission Livo et le gain du livreur sont figés sur la livraison.

## Démarrage

```bash
bun install        # ou npm install
cp .env.example .env
bun run dev        # http://localhost:3000
```

Sans clés Supabase, Livo tourne en **mode démonstration** : les données restent dans le navigateur et le premier compte créé devient administrateur.

## Mise en production

1. **Supabase** : créez un projet, puis appliquez les migrations de `supabase/migrations/` dans l'ordre (la dernière, `00011_security_and_workflow.sql`, contient les règles de sécurité et le circuit de livraison). Exécutez `supabase/seed.sql`.
2. **Premier administrateur** : créez un compte depuis l'application, puis dans l'éditeur SQL :
   ```sql
   UPDATE public.profiles SET role = 'superadmin' WHERE email = 'vous@exemple.com';
   ```
   Il n'existe aucun moyen de devenir administrateur depuis l'application.
3. **Variables du site** (Vercel) : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_MAPS_API_KEY`.
4. **Edge Functions** :
   ```bash
   supabase secrets set APP_URL=https://votre-domaine FEDAPAY_SECRET_KEY=... FEDAPAY_ENVIRONMENT=live FEDAPAY_WEBHOOK_SECRET=...
   supabase functions deploy fedapay-create-transaction
   supabase functions deploy fedapay-webhook --no-verify-jwt
   ```
   Dans FedaPay, pointez le webhook vers `https://<projet>.supabase.co/functions/v1/fedapay-webhook`. Il vérifie la signature et relit le statut auprès de FedaPay avant de marquer une commande payée.
5. Ne placez jamais `FEDAPAY_SECRET_KEY` ni `SUPABASE_SERVICE_ROLE_KEY` dans une variable `VITE_`.

## Sécurité

- Les clients n'écrivent jamais directement dans `orders`, `order_items`, `deliveries` ni `transactions` : tout passe par des fonctions SQL qui contrôlent le rôle et les transitions.
- Un utilisateur ne peut pas modifier son propre rôle, sa validation livreur ni le statut de sa boutique.
- Un livreur non validé ne voit aucune course. Une boutique en attente n'apparaît pas sur la marketplace.
- Le suivi public passe par `track_delivery(code)` et n'expose ni identifiants internes ni téléphones de l'expéditeur ou du destinataire (seuls le nom et le téléphone du livreur sont visibles, pour le contact).

## Tests

```bash
bun run test:db    # 77 vérifications sur une vraie base Postgres (PGlite)
bun run lint       # TypeScript
bun run build
```

Les tests couvrent les tentatives d'élévation de privilèges, la visibilité par rôle, le calcul des prix côté serveur, le circuit commande → livraison → gains, le suivi public et les actions d'administration.

## Ce qui demande vos clés

Le paiement FedaPay réel et la carte Google Maps ne peuvent pas être testés sans vos propres clés. Le code est branché, le mode démonstration simule le paiement.

## Identité visuelle

Jaune zémidjan sur vert nuit. Logo : un « L » tracé comme un itinéraire, de l'anneau de départ au point d'arrivée. Typographies Bricolage Grotesque (titres) et Instrument Sans (texte). Les couleurs sont définies dans `src/index.css`.
