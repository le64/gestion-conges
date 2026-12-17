# Gestion des congés du personnel

Application web de gestion des congés pour une administration publique. Le backend utilise NestJS, PostgreSQL et Prisma ; le frontend utilise React, Vite, Bootstrap et du CSS classique.

## Prérequis

- Node.js 22.12 ou supérieur
- npm
- Docker Desktop avec Docker Compose, démarré
- Les ports 3000 et 5173 doivent être libres pour le backend et le frontend

## Configuration

Créez `backend/.env` et définissez les variables requises :

Commande : Copy-Item backend\.env.example backend\.env. Et veillez a remplacer les valeurs fictives par vos propres paramètres.

```dotenv
DATABASE_URL=postgresql://conges_user:conges_dev@localhost:5432/gestion_conges
JWT_SECRET= remplacer-par-votre-propre-token
JWT_EXPIRES_IN=1d
DEMO_PASSWORD_AGENT= choisir-votre-mot-de-passe
DEMO_PASSWORD_CHIEF= choisir-votre-mot-de-passe
DEMO_PASSWORD_HR= choisir-votre-mot-de-passe
```

Commande pour générer le token: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

Le seed conserve les données et les mots de passe des comptes de démonstration déjà présents. Au démarrage, `DEMO_RESET_PASSWORDS` est à `false`.

## Installation

Depuis la racine du projet, installez les dépendances une première fois :

```powershell
npm install
npm install --prefix backend
npm install --prefix frontend
```

## Démarrage

Depuis la racine, démarrez Docker Desktop puis exécutez :

```powershell
npm run dev
```

Cette commande démarre PostgreSQL et attend son état « healthy », applique les migrations, initialise les données de démonstration sans modifier les comptes déjà existants, puis lance le backend et le frontend dans le même terminal. Pour arrêter les deux serveurs: `Ctrl+C` ; PostgreSQL reste démarré dans Docker.

Frontend : `http://localhost:5173`  
Backend : `http://localhost:3000/api`  
Documentation Swagger : `http://localhost:3000/api/docs`

## Comptes de démonstration

Après exécution du seed :

- Agent : `agent.demo@administration.test`
- Chef de service : `chef.demo@administration.test`
- Responsable RH : `rh.demo@administration.test`

Lors de la création d'un compte, son mot de passe vient de la variable `DEMO_PASSWORD_...` correspondante. Pour un compte existant, le seed conserve le mot de passe déjà enregistré.

Pour réinitialiser volontairement les mots de passe, définissez `DEMO_RESET_PASSWORDS=true` puis exécutez le seed manuellement depuis `backend` avec: 'run seed'

## Fonctionnalités

- Authentification JWT et protection des routes privées
- Soldes annuels, reportés et exceptionnels
- Demi-journées matin/après-midi
- Demandes annuelles et exceptionnelles
- Validation chef de service puis RH
- Gestion des refus et motifs obligatoires
- Interruption des congés approuvés
- Planning du service
- Désignation de remplaçants
- Historique des décisions
- Contrôle des chevauchements et de la limite de 50 % d’absences

## Crédits du thème frontend

Le frontend utilise le thème Spark Admin, conçu et codé par Spark Admin Dev et son équipe, distribué par ThemeWagon et annoncé sous licence MIT dans le dépôt d'origine. Lien: https://themewagon.com/themes/spark/