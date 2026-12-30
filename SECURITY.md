# Sécurité avant publication

## Configuration

- Définir `BETTER_AUTH_URL` à l’origine HTTPS publique exacte de chaque application.
- Utiliser deux secrets `BETTER_AUTH_SECRET` distincts et aléatoires, d’au moins 32 caractères. Leur rotation invalide les sessions et codes concernés.
- Configurer SMTP pour l’administration et SMTP ou Resend pour les utilisateurs. Les codes ne sont jamais écrits dans les journaux.
- Les utilisateurs doivent vérifier leur adresse e-mail avant de se connecter. Le lien doit être ouvert dans le navigateur utilisé pour l’inscription ou la connexion. Les comptes existants non vérifiés devront se reconnecter pour recevoir ce lien.
- Si une adresse a déjà été inscrite par une autre personne, son propriétaire peut utiliser « Mot de passe oublié » puis se connecter pour vérifier son adresse.
- Masquer les paramètres de requête des journaux du proxy, notamment les jetons des liens de vérification.
- Sur Vercel, l’application utilise l’en-tête IP de la plateforme. Sur un autre hébergement, définir `TRUSTED_CLIENT_IP_HEADER` uniquement si le proxy remplace cet en-tête et bloque l’accès direct à l’application. Sans cet en-tête, les limites IP sont partagées entre les visiteurs.
- Appliquer les migrations web avec `npm run db:migrate`. Les deux rôles doivent disposer de SELECT, INSERT, UPDATE et DELETE sur `public.security_rate_limits`. L’administration doit également conserver les droits nécessaires sur ses tables.
- Exécuter `node scripts/check-security-config.mjs` dans chaque application avec son environnement configuré. Le script vérifie les droits en lecture seule et masque les secrets.

## Vérifications

Dans chaque application, exécuter `npm ci`, `npm audit` et `npm run build`. Pour les contrôles HTTP locaux sans compte, démarrer les serveurs de test avec leur `BETTER_AUTH_URL` correspondant, puis lancer depuis le dossier web `node scripts/smoke-security.mjs http://localhost:3100` ou `node scripts/smoke-security.mjs http://localhost:3101 admin`.

Les conseils IA transmettent les montants et libellés des catégories au fournisseur configuré. Informer les utilisateurs et vérifier les conditions de traitement avant activation.

La politique CSP autorise encore les scripts et styles intégrés requis par la configuration actuelle de Next.js. Une politique à nonce et un test sur un environnement de préproduction sont des améliorations possibles. Compléter ces contrôles par un test d’intrusion autorisé sur un environnement de préproduction, avec des comptes dédiés et les configurations réelles du proxy et de l’hébergement.
