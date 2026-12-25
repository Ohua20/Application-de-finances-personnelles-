# AniBudget

AniBudget est une application de finances personnelles qui aide à mieux
gérer son argent, simplement.

> AniBudget ne stocke pas d'argent et n'effectue aucun paiement. C'est un
> outil pour apprendre à épargner et à investir.

## Fonctionnalités

- **Budget mensuel** : salaire, dépenses par catégorie et épargne possible
- **Conseils d'économie** : « si tu réduis cette dépense, tu économises X par mois »
- **Objectifs** : un montant, une durée, des étapes à cocher et une progression
- **Historique** : tous les budgets, mois par mois, avec la répartition par catégorie
- **Notifications** : alertes budget, jalons d'objectifs, bilan et sécurité
- **Réinitialisation de mot de passe** par code à 6 chiffres envoyé par e-mail
- **Mode clair et sombre**

## Technologies

**Web** : Next.js, TypeScript, Tailwind CSS, PostgreSQL (Neon), Drizzle ORM,
Better Auth, déployé sur Vercel

**Mobile** : React Native (Expo) avec une API Laravel (Sanctum)

## Lancer le projet

1. Cloner le dépôt et installer les dépendances : `npm install`
2. Copier `.env.example` en `.env` et remplir les variables
3. Appliquer les migrations : `npm run db:migrate`
4. Lancer : `npm run dev`

## Configuration

`.env.example` liste toutes les variables nécessaires (`DATABASE_URL`,
`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, clés API optionnelles, SMTP pour les
e-mails). Garde `.env` privé : il est ignoré par Git.

## Schéma et migrations

Le schéma métier (`src/db/schema.ts`) couvre paramètres, catégories, budgets,
lignes budgétaires, projets, check-ins, notifications et recommandations.
L'authentification utilise Better Auth (`src/db/auth-schema.ts`).

Pour modifier le schéma : éditer les fichiers ci-dessus, générer une migration
avec `npm run db:generate`, relire le SQL sous `drizzle/`, puis appliquer avec
`npm run db:migrate`. N'utilise pas `drizzle-kit push` sur une base avec des
données.

## Déploiement Vercel

Configure `DATABASE_URL`, `BETTER_AUTH_SECRET` et `BETTER_AUTH_URL` dans les
variables d'environnement Vercel, puis applique les migrations sur la base Neon
de production avant de servir l'application.
