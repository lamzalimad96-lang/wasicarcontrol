# WASI CAR CONTROL — Nouvelle installation (Firebase + GitHub + Vercel)

## Contenu du dossier
| Fichier | Rôle |
|---|---|
| `index.html` | L'application complète (config Firebase à remplir) |
| `logo.png`, `favicon.png`, `favicon.ico`, `apple-touch-icon.png`, `icons/` (dont icônes Android « maskable ») | Logo WASI CAR (site, iPhone, application installable) |
| `manifest.webmanifest`, `sw.js` | Application installable (PWA) |
| `vercel.json` | Configuration Vercel |
| `api/set-password.js`, `package.json` | Changement de mot de passe d'un utilisateur par l'admin (fonction Vercel) |
| `api/push.js`, `api/cron-alerts.js`, `api/_lib.js` | Notifications téléphone : enregistrement des appareils + envoi automatique chaque matin |
| `firestore.rules`, `firebase.json` | Règles de sécurité Firestore |

---

## 1. Créer le nouveau projet Firebase
1. https://console.firebase.google.com → **Ajouter un projet** (nom au choix, Analytics facultatif).
2. **Authentication** → *Commencer* → onglet **Sign-in method** → activer **E-mail/Mot de passe**.
3. **Authentication → Users → Ajouter un utilisateur** :
   - E-mail : `wasicar@wasicar.app`
   - Mot de passe : celui de votre choix (6 caractères minimum)
   Ce compte devient l'administrateur. On se connecte ensuite avec l'identifiant `wasicar` (ou l'e-mail complet).
4. **Firestore Database** → *Créer une base de données* → mode **Production** → choisir la région (ex. `eur3` / Europe).
5. **Firestore → onglet Règles** → effacer le contenu, coller celui de `firestore.rules` → **Publier**.
6. **Paramètres du projet (roue dentée) → Vos applications → icône Web `</>`** → enregistrer l'app → copier l'objet `firebaseConfig`.

## 2. Coller la config dans `index.html`
Ouvrez `index.html`, cherchez `const firebaseConfig` (vers la ligne 307, dans le bloc `<script type="module">`) et remplacez les 7 valeurs `COLLER_...` par celles de votre nouveau projet :

```js
const firebaseConfig = {
  apiKey: "...",
  authDomain: "...firebaseapp.com",
  projectId: "...",
  storageBucket: "...firebasestorage.app",
  messagingSenderId: "...",
  appId: "...",
  measurementId: "..."
};
```

> Si vous utilisez un autre e-mail administrateur que `wasicar@wasicar.app`, changez-le aux deux endroits : `ADMIN_EMAILS` dans `index.html` **et** `isBootAdmin()` dans `firestore.rules`.

## 3. Nouveau dépôt GitHub
Supprimez ou archivez l'ancien dépôt si vous voulez repartir de zéro, puis :
```bash
cd wasicar
git init
git add .
git commit -m "WASI CAR - nouvelle installation"
git branch -M main
git remote add origin https://github.com/VOTRE_COMPTE/NOUVEAU_DEPOT.git
git push -u origin main
```
(Ou glissez-déposez tous les fichiers via *Add file → Upload files* sur github.com, en gardant le dossier `icons/`.)

## 4. Redéployer sur Vercel
1. https://vercel.com → **Add New… → Project** → importer le nouveau dépôt GitHub.
2. **Framework Preset : Other** — laisser *Build Command* et *Output Directory* **vides**.
3. **Deploy**. Vous obtenez une URL du type `https://nouveau-projet.vercel.app`.

(Si l'ancien projet Vercel existe encore avec le même nom, supprimez-le d'abord dans *Settings → Delete Project*, ou choisissez un nouveau nom.)

## 5. Autoriser le domaine Vercel dans Firebase  ⚠️ indispensable
**Authentication → Settings → Domaines autorisés → Ajouter un domaine** : `nouveau-projet.vercel.app` (et votre domaine personnalisé s'il y en a un).
Sans cela, la connexion échoue.

## 6. Première connexion
1. Ouvrez le site, connectez-vous avec `wasicar` + le mot de passe créé à l'étape 1.3.
2. À la première connexion de l'admin, l'application crée automatiquement les collections Firestore (véhicules, clients, réservations, paiements, journal…) et le profil administrateur.
3. Menu **Utilisateurs** : créez ensuite les comptes de vos employés.

> Départ « propre » : la base est initialisée à partir des données locales du navigateur utilisé pour la 1ʳᵉ connexion admin. Utilisez une **fenêtre privée** (ou videz les données du site) pour ne pas réimporter d'anciennes données de test. Si au contraire vous voulez récupérer vos anciennes données, utilisez la sauvegarde (export) de l'ancien site puis l'import sur le nouveau.

## 7. Activer le changement de mot de passe (admin)
Le bouton **🔑 Changer le mot de passe** (page Utilisateurs) appelle `api/set-password.js`. Il faut lui donner une clé de compte de service :
1. Firebase → ⚙️ **Paramètres du projet → Comptes de service → Générer une nouvelle clé privée** → un fichier `.json` est téléchargé.
2. Vercel → votre projet → **Settings → Environment Variables** → ajouter :
   - Nom : `FIREBASE_SERVICE_ACCOUNT`
   - Valeur : **tout le contenu** du fichier `.json` (copier-coller)
   - Environnements : Production, Preview et Development.
3. (Facultatif) `ADMIN_EMAILS` = `lamzalimad18@gmail.com,wasicar@wasicar.app` si vous changez d'e-mail admin.
4. **Deployments → ⋯ → Redeploy** pour que la variable soit prise en compte.

⚠️ Ne mettez jamais ce fichier `.json` sur GitHub ni dans `index.html` : il donne un accès total à votre projet Firebase.

## 8. Activer les notifications d'échéance (assurance, visite technique)
Chaque matin vers 8 h (heure du Maroc), le serveur regarde la **fin d'assurance** et la **fin de visite technique** de chaque véhicule et envoie une notification sur les téléphones enregistrés lorsqu'il reste 30, 15, 5, 1 ou 0 jour(s) (réglable dans **Paramètres → Alertes d'échéance**).
Exemple : assurance qui finit le 06/06/2027 → notification le 01/06/2027 (5 jours avant), puis le 05/06 et le 06/06.

**Configuration (une seule fois) :**
1. Avoir fait l'étape 7 (`FIREBASE_SERVICE_ACCOUNT`).
2. Vercel → **Settings → Environment Variables** → ajouter `CRON_SECRET` avec une longue valeur aléatoire (ex. 32 caractères quelconques). Vercel l'utilise automatiquement pour sécuriser l'appel du matin.
3. Pousser les nouveaux fichiers sur GitHub (dont `package.json`, `vercel.json`, `sw.js`, dossier `api/`) puis **Redeploy**.
4. Sur chaque téléphone : ouvrir le site, toucher le bouton **🔔** (en bas à droite) → **Activer** → autoriser les notifications → **Envoyer un test**.

**Qui reçoit les alertes ?** Les administrateurs et les utilisateurs ayant accès à « Flotte » ou « Véhicules ».

**iPhone / iPad :** iOS 16.4 minimum. Il faut d'abord ouvrir le site dans Safari → Partager → **Sur l'écran d'accueil**, puis ouvrir l'application depuis cette icône et toucher 🔔.

**Limites :** sur l'offre gratuite de Vercel (Hobby), la tâche du matin s'exécute une fois par jour, à l'heure près. Les règles Firestore ne changent pas.

## Sections « Dépenses » et « Rentabilité »
Ce sont deux sections distinctes. Dans **Utilisateurs → Ajouter / Modifier**, cochez l'une, l'autre, les deux ou aucune.

## Dépannage
| Message | Solution |
|---|---|
| « Firestore refuse l'accès… » | Règles non publiées (étape 1.5) |
| « La connexion par e-mail n'est pas activée » | Étape 1.2 |
| « Clé Firebase refusée pour ce site » | Domaine non autorisé (étape 5) ou restriction de la clé API dans Google Cloud → *Identifiants* |
| « Identifiant ou mot de passe incorrect » | Compte admin non créé (étape 1.3) ou mauvais mot de passe |
