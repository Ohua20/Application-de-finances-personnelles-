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
- **Mode clair et sombre**

## Technologies

**Web** : Next.js, TypeScript, Tailwind CSS, PostgreSQL (Neon), Drizzle ORM,
Better Auth, déployé sur Vercel

**Mobile** : React Native (Expo) avec une API Laravel (Sanctum)

## Lancer le projet

1. Cloner le dépôt et installer les dépendances : `npm install`
2. Copier `.env.example` en `.env` et remplir les variables
3. Lancer : `npm run dev`
