# AniBudget Web

Interface web en Next.js et TypeScript, base PostgreSQL sur Neon et accès aux données avec Drizzle ORM. Les pages s’inspirent des écrans mobiles du projet `C:\PROJET BUDGET`, sans réutiliser son interface React Native ni son backend Laravel.

## Configuration locale

1. Duplique `.env.example` vers `.env` et renseigne les variables. `DATABASE_URL` doit être l’URL de connexion Neon avec SSL activé. Pour générer les conseils personnalisés, ajoute une clé API OpenAI dans `OPENAI_API_KEY`; `OPENAI_MODEL` est facultatif. Garde `.env` privé; il est ignoré par Git.
2. Installe les dépendances avec `npm install`.
3. Applique les migrations avec `npm run db:migrate`.
4. Lance l’interface avec `npm run dev`.

## Schéma et migrations

Le schéma métier s’appuie sur les migrations mobiles : paramètres, catégories, budgets mensuels, lignes par catégorie, projets, périodes, notifications et recommandations. L’authentification web utilise Better Auth.

Pour modifier le schéma, édite `src/db/schema.ts` ou `src/db/auth-schema.ts`, puis crée une migration avec `npm run db:generate`. Relis le SQL sous `drizzle/` avant de l’appliquer avec `npm run db:migrate`. N’utilise pas `drizzle-kit push` sur une base avec des données.

La page racine présente l’écran de démarrage AniBudget quand la personne n’est pas connectée. Après connexion, elle ouvre le tableau de bord. Les pages Budget, Projets, Historique et Profil lisent les données du compte connecté. Inscription et Connexion utilisent Better Auth; budgets, catégories, projets, périodes et préférences sont enregistrés dans Neon.

## Déploiement Vercel

Configure `DATABASE_URL`, `BETTER_AUTH_SECRET` et `BETTER_AUTH_URL` dans les variables d’environnement Vercel avant le déploiement. Applique les migrations à la base Neon de production avant de servir l’application.
