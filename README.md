# Gestion des congés du personnel

Application web de gestion des congés destinée à une administration publique. Elle permet aux agents de soumettre leurs demandes de congé, aux chefs de service de les examiner et aux responsables RH d'assurer leur validation finale et leur suivi.

## 1. Choix techniques

Le projet repose sur les technologies suivantes :

**Backend**
- NestJS : framework Node.js pour la création de l'API REST.
- PostgreSQL : système de gestion de base de données relationnelle.
- Prisma : ORM pour l'accès aux données et la gestion des migrations.
- JWT : authentification et sécurisation des accès.
- Swagger : documentation et test des endpoints de l'API.

**Frontend**
- React : création de l'interface utilisateur.
- TypeScript : typage statique du code.
- Vite : environnement de développement et outil de build.
- Bootstrap et CSS : mise en forme et conception de l'interface.
- Axios : communication avec l'API.

**Environnement**
- Docker Compose : démarrage et gestion de PostgreSQL.
- npm : installation des dépendances et exécution des scripts.

## 2. Fonctionnalités

### Gestion des agents
- Authentification et accès sécurisé selon le rôle.
- Consultation du solde de congés.
- Création et suivi des demandes de congé.
- Annulation d'une demande selon son état.
- Consultation de l'historique des décisions.

### Gestion des chefs de service
- Consultation des demandes des agents de leur service.
- Acceptation ou refus des demandes avec motif.
- Consultation du planning des absences du service.
- Désignation d'un remplaçant appartenant au même service.

### Gestion des ressources humaines
- Validation finale ou refus des demandes.
- Consultation et suivi des congés.
- Interruption d'un congé déjà approuvé.
- Consultation de l'historique des décisions.

### Règles de gestion
- Gestion des congés annuels, exceptionnels et des demi-journées (matin et après-midi).
- Calcul des soldes annuels et des jours reportés.
- Contrôle des chevauchements de demandes.
- Vérification de la disponibilité des agents et de la limite de 50 % d'absences simultanées dans un même service.

## 3. Hypothèses et règles de gestion retenues

Les règles suivantes ont été retenues pour préciser le fonctionnement de l'application :

- Le droit annuel est fixé à 25 jours ouvrés par année.
- Les jours non utilisés peuvent être reportés dans la limite de 10 jours.
- Les jours reportés sont utilisables jusqu'au 31 mars de l'année suivante.
- Les jours reportés sont consommés avant les jours du nouveau droit annuel.
- Les congés exceptionnels sont limités à 10 jours par année et ne sont pas déduits du solde annuel.
- Les jours ouvrés correspondent aux jours du lundi au vendredi.
- Les demandes de congé annuel doivent être déposées au moins 5 jours ouvrés avant leur début.
- Les congés exceptionnels peuvent être demandés le jour même.
- Un agent ne peut pas avoir deux demandes de congé qui se chevauchent.
- La validation suit deux niveaux : chef de service, puis responsable RH.
- Les demandes du chef de service sont directement transmises aux RH.
- Le responsable RH ne peut pas valider sa propre demande.
- Au maximum 50 % des agents d'un même service peuvent être absents simultanément.
- Le remplaçant doit appartenir au même service que l'agent concerné.
- L'annulation d'un congé avant son début entraîne la restitution des jours concernés.
- En cas d'interruption d'un congé en cours, seuls les jours effectivement pris sont décomptés.
- Les décisions et changements de statut sont conservés dans l'historique des demandes.

## 4. Prérequis

Avant de démarrer le projet, il faut disposer de :

- Node.js 22.12 ou supérieur.
- npm.
- Docker Desktop avec Docker Compose, démarré.
- Les ports 3000 et 5173 disponibles.

## 5. Configuration

Depuis la racine du projet, créez le fichier d'environnement du backend à partir du modèle fourni :

```powershell
Copy-Item backend\.env.example backend\.env
```

Ouvrez ensuite `backend/.env` et configurez les variables suivantes :

```dotenv
DATABASE_URL=postgresql://conges_user:conges_dev@localhost:5432/gestion_conges
JWT_SECRET=remplacer-par-le-token-généré
JWT_EXPIRES_IN=1d

DEMO_PASSWORD_AGENT=choisir-votre-mot-de-passe
DEMO_PASSWORD_CHIEF=choisir-votre-mot-de-passe
DEMO_PASSWORD_HR=choisir-votre-mot-de-passe
```

Pour générer un secret JWT aléatoire avec Node.js :

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Remplacez la valeur de `JWT_SECRET` par le résultat obtenu et choisissez les mots de passe des comptes de démonstration.

Le seed conserve les données et les mots de passe des comptes de démonstration déjà présents. La variable `DEMO_RESET_PASSWORDS` est définie à `false` au démarrage.

## 6. Installation

Depuis la racine du projet, installez les dépendances :

```powershell
npm install
npm install --prefix backend
npm install --prefix frontend
```

## 7. Démarrage de l'application

Démarrez Docker Desktop, puis exécutez depuis la racine du projet :

```powershell
npm run dev
```

Cette commande permet de :

1. Démarrer PostgreSQL avec Docker Compose.
2. Attendre que la base de données soit disponible.
3. Appliquer les migrations Prisma.
4. Initialiser les données de démonstration sans modifier les mots de passe des comptes existants.
5. Démarrer le backend et le frontend dans le même terminal.

Pour arrêter les serveurs, utilisez `Ctrl + C`. Le conteneur PostgreSQL reste démarré dans Docker.

### Accès à l'application

- Frontend : http://localhost:5173
- Backend : http://localhost:3000/api
- Documentation Swagger : http://localhost:3000/api/docs

## 8. Comptes de démonstration

Après l'exécution du seed, les comptes suivants sont disponibles :

| Rôle | Adresse e-mail |
|---|---|
| Agent | agent.demo@administration.test |
| Chef de service | chef.demo@administration.test |
| Responsable RH | rh.demo@administration.test |

Les mots de passe initiaux sont ceux définis dans les variables `DEMO_PASSWORD_AGENT`, `DEMO_PASSWORD_CHIEF` et `DEMO_PASSWORD_HR` du fichier `backend/.env`.

Pour réinitialiser volontairement les mots de passe des comptes de démonstration, définissez `DEMO_RESET_PASSWORDS=true`, puis exécutez le seed manuellement depuis le dossier `backend`, en utilisant le script prévu: `npm run seed`.

## 4. Tests automatisés

Le backend dispose de tests automatisés écrits avec Vitest.

Les tests sont situés dans les fichiers `*.spec.ts`, principalement dans `backend/src/`.

Pour exécuter les tests, utilisez les commandes suivantes depuis le dossier `backend` :

```powershell
npm test
```

## 10. Crédits du thème frontend

Le frontend utilise le thème **Spark Admin**, conçu par Spark Admin Dev et son équipe, distribué par ThemeWagon et annoncé sous licence MIT dans son dépôt d'origine.

Site officiel : https://themewagon.com/themes/spark/
