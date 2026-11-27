# La Boîte à Envies

Application familiale de gestion des cadeaux : une boîte à idées ouverte toute l'année, des événements (Noël, anniversaires, autres), et des réservations visibles par toute la famille… sauf par la personne qui reçoit le cadeau.

**Stack** : Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Drizzle ORM · PostgreSQL (Neon) · sessions signées (jose) · codes personnels hachés (bcrypt).

---

## Déployer sur Vercel

### 1. Pousser le code sur GitHub

```bash
git init && git add . && git commit -m "La Boîte à Envies"
gh repo create la-boite-a-envies --private --source=. --push
```

### 2. Importer le projet dans Vercel

Vercel → **Add New… → Project** → choisir le dépôt `la-boite-a-envies`. Next.js est détecté tout seul, il n'y a rien à changer.

### 3. Ajouter la base de données

Dans le projet Vercel : **Storage → Create Database → Neon (Postgres)** et la connecter au projet. Vercel crée automatiquement `DATABASE_URL` et `DATABASE_URL_UNPOOLED`.

### 4. Ajouter les deux variables secrètes

**Settings → Environment Variables** :

| Variable | Valeur |
|---|---|
| `FAMILY_PASSWORD` | le mot de passe commun que tu donneras à la famille |
| `SESSION_SECRET` | une chaîne aléatoire d'au moins 32 caractères (`openssl rand -base64 32`) |

### 5. Créer les tables (une seule fois)

Depuis ton poste, dans le dossier du projet :

```bash
npm install
npx vercel link            # relie le dossier au projet Vercel
npx vercel env pull .env.local
npm run db:push            # crée les tables dans la base Neon
```

### 6. Redéployer

**Deployments → … → Redeploy** (pour que les variables ajoutées soient prises en compte). C'est en ligne.

---

## Première utilisation

1. Ouvre le site et entre le mot de passe de la famille.
2. Tape les prénoms séparés par des virgules → **Créer la famille**.
3. Clique sur ton prénom et choisis ton **code personnel** (4 à 8 chiffres).
4. Envoie le lien et le mot de passe familial aux autres : chacun choisit son prénom et crée son propre code.

Les enfants trop petits n'ont pas besoin de se connecter : leur profil (tailles, envies, date de naissance) est tenu par les parents.

## Comment les surprises restent secrètes

Tout se joue côté serveur (`src/app/api/state/route.ts`) :

- une idée créée par quelqu'un d'autre **pour toi** n'est jamais envoyée à ton navigateur tant qu'elle n'est pas « Offert » ;
- sur les idées de **ta propre liste**, le serveur retire le statut, le réservataire et les participants ;
- les actions (réserver, participer, acheté…) sont vérifiées sur le serveur, avec un verrou optimiste pour éviter que deux personnes réservent le même cadeau au même moment.

Le code personnel empêche de se faire passer pour quelqu'un d'autre. Il est stocké haché (bcrypt).

## Développer en local

```bash
cp .env.example .env.local   # puis remplir les valeurs (une base Postgres locale ou Neon)
npm install
npm run db:push
npm run dev
```

## Questions pratiques

- **Quelqu'un a oublié son code** : dans la console Neon (onglet *Tables*) ou avec `npx drizzle-kit studio`, vider la colonne `pin_hash` de sa ligne dans `people`. Il en choisira un nouveau à sa prochaine connexion.
- **Changer le mot de passe familial** : modifier `FAMILY_PASSWORD` dans Vercel puis redéployer. Les sessions déjà ouvertes restent valides ; change aussi `SESSION_SECRET` pour déconnecter tout le monde.
- **Mise à jour en direct** : la page se rafraîchit toutes les 20 secondes et quand on revient sur l'onglet.

## Structure

```
src/
  app/
    page.tsx            → redirige vers /login sans session, sinon affiche l'appli
    login/page.tsx      → mot de passe familial
    api/state           → toutes les données, filtrées selon qui regarde
    api/ideas           → créer / modifier / réserver / supprimer une idée
    api/people          → membres de la famille
    api/events          → événements créés à la main
    api/me, login, logout → identité et session
  components/App.tsx    → interface (idées, événements, mes achats, famille)
  lib/schema.ts         → tables Drizzle
  lib/events.ts         → Noël et anniversaires calculés automatiquement
```

## Pistes pour la suite

- Rappels par email avant un anniversaire si rien n'est encore réservé (Vercel Cron + Resend).
- Photo d'une idée (Vercel Blob).
- Plusieurs familles sur la même instance (une table `families` et un `familyId` partout).
# laboiteaenvies
