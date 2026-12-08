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
- **Hors ligne** : cache Firestore persistant (IndexedDB) + photos Cloudinary mises en cache par le
  service worker. Un bandeau signale l'absence de connexion ; les boutons d'enregistrement sont alors
  désactivés.
- **Téléphones** : stockés au format international `+<indicatif><numéro>`. Un numéro saisi sans `+`
  reçoit l'indicatif par défaut de l'association (Paramètres → Indicatif téléphonique).
- **Cotisations** : un statut « Impayé » compte 0 encaissé ; « Marquer payé » confirme la réception
  d'un impayé/partiel. Le point de la période liste les membres actifs à jour et en retard.
- **WhatsApp** : `{prenom}` / `{nom}` dans le message sont personnalisés ; sélection rapide des
  membres en retard de cotisation pour les relances.
- **Vercel** : `vercel.json` renvoie toutes les routes vers `index.html` (sinon 404 au rechargement
  d'une page comme `/membres`). `VITE_CLOUDINARY_UPLOAD_PRESET` doit aussi être défini sur Vercel.
- Icônes PWA, favicon et `public/logo.jpg` générés depuis le logo ADEG (`Bureau/ADEG.jpg`). Pour
  une autre association : remplacer ces fichiers et les couleurs de `src/config/brand.ts`.

## Portail membre (phase 2)

- **Rôles** : `superadmin` (président) gère tout ; `bureau` gère les données et ouvre les accès
  **membres** uniquement ; `membre` voit en lecture seule sa fiche, ses cotisations, le total de la
  caisse (`stats/caisse`), la liste des membres, les annonces, les événements et la galerie.
- **Connexion par téléphone, sans SMS** : Firebase Auth exige un email ; on utilise
  `<numéro>.vN@tel.invalid` (domaine réservé, personne ne peut le posséder). `logins/{numéro}`
  indique le compte actuel d'un numéro (lisible avant connexion, `get` seulement).
- **Redonner un mot de passe** sans serveur : un nouveau compte (`vN+1`) est créé, `logins/` pointe
  dessus et l'ancien est désactivé (`actif: false`, `remplacePar`). Même numéro pour le membre.
- **Chacun change son propre mot de passe** dans « Mon compte ».
- **Règles Firestore** : `firestore.rules` (à publier dans la console : Firestore → Règles).

### Cotisations : outils de la trésorerie

- **Appel de cotisations** : crée en une fois la cotisation impayée de tous les membres actifs pour un
  type + une période. Les membres qui l'ont déjà (payée ou non) sont ignorés : relancer ne crée aucun doublon.
- **Imprimer le bilan** : le navigateur imprime (ou enregistre en PDF) le point de la période filtrée,
  sans menu ni formulaires, avec le nom de l'association et la date.
- **Enregistré par** : colonne du tableau et de l'export CSV (qui a saisi chaque paiement).
- **Relances WhatsApp** : `{prenom}`, `{nom}` et `{reste}` (reste à payer du membre) dans le message.

### Tests

```bash
npm test             # tests unitaires (calculs, numéros, formats) — aucun réseau
npm run test:rules   # règles Firestore sur l'émulateur (Java requis)
```

Parcours complet dans Edge, sur les émulateurs (jamais la vraie base : les requêtes vers
*.googleapis.com sont bloquées par le test, qui remet les émulateurs à zéro au départ) :

```bash
# terminal 1 — émulateurs Auth (9099) + Firestore (8089), Java requis
npx firebase-tools emulators:start --only firestore,auth --project gestion-associations-app
# terminal 2 — l'app branchée sur les émulateurs
VITE_USE_EMULATORS=1 npx vite --port 5199
# terminal 3 — captures dans test-results/
npm run test:e2e
```

`VITE_USE_EMULATORS` n'agit qu'en développement (`import.meta.env.DEV`), jamais en production.
