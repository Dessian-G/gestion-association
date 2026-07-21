# Gestion d'Associations — PWA White-Label

Implémentation de départ du système décrit dans `CLAUDE - Gestion Associations.md` (sur le Bureau) :
une PWA installable pour gérer une association (membres, cotisations, événements, annonces, galerie,
WhatsApp), personnalisable sans toucher au code via `src/config/brand.ts` + un panneau Paramètres.

## Stack

React 18 + Vite + TypeScript + Tailwind CSS v4 + Firebase (Auth + Firestore) + Cloudinary (photos) +
vite-plugin-pwa.

## Setup

```bash
npm install
cp .env.example .env      # renseigner les clés Firebase + Cloudinary
npm run dev
```

### 1. Projet Firebase

1. Crée un projet Firebase (ou réutilise-en un existant).
2. Active **Authentication → Email/Password**.
3. Active **Firestore Database**.
4. Déploie les règles de sécurité (`firestore.rules` à la racine) :
   ```bash
   firebase deploy --only firestore:rules
   ```
5. Copie la config web (Paramètres du projet → Général → Tes applications) dans `.env`.
6. Crée le tout premier compte **superadmin** manuellement : Authentication → Ajouter un utilisateur,
   puis dans Firestore, crée le document `users/{uid}` (uid = celui du compte créé) avec :
   ```json
   { "nom": "Ton nom", "email": "...", "role": "superadmin", "actif": true }
   ```
   (Les comptes suivants pourront être créés directement depuis l'écran Paramètres de l'app.)

### 2. Cloudinary

1. Crée un compte Cloudinary (gratuit).
2. Settings → Upload → **Add upload preset** → Signing Mode = **Unsigned** → note le nom du preset.
3. Renseigne `VITE_CLOUDINARY_CLOUD_NAME` et `VITE_CLOUDINARY_UPLOAD_PRESET` dans `.env`.

### 3. Déploiement (Vercel)

Connecte le repo GitHub à Vercel, renseigne les mêmes variables d'environnement (`VITE_FIREBASE_*`,
`VITE_CLOUDINARY_*`) dans les Project Settings de Vercel.

## Notes d'implémentation

- **Création de comptes** (`src/lib/adminCreateUser.ts`) passe par une instance Firebase secondaire
  pour ne pas déconnecter le super-admin (contrainte du plan Spark, sans Cloud Functions).
- **Photos** stockées sur Cloudinary (URL en Firestore), pas Firebase Storage — reste sur le plan gratuit.
- **WhatsApp** : liens `wa.me` uniquement (conforme aux CGU WhatsApp hors API officielle payante).
- Icônes PWA (`public/pwa-192x192.png`, `public/pwa-512x512.png`) et logo (`public/logo.png`) sont
  **à fournir** — ce sont des placeholders manquants pour l'instant, remplace-les par les visuels de
  l'association avant mise en production.
