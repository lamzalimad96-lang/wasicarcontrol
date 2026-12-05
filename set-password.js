// Vercel Serverless Function : permet à un ADMINISTRATEUR de changer le mot de passe d'un utilisateur.
// Nécessite la variable d'environnement FIREBASE_SERVICE_ACCOUNT (clé de compte de service, JSON complet).
const admin = require("firebase-admin");

const BOOT_ADMINS = (process.env.ADMIN_EMAILS || "lamzalimad18@gmail.com,wasicar@wasicar.app")
  .split(",").map(x => x.trim().toLowerCase()).filter(Boolean);

function init() {
  if (admin.apps.length) return;
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({ credential: admin.credential.cert(sa) });
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });

  if (!process.env.FIREBASE_SERVICE_ACCOUNT)
    return res.status(500).json({ error: "Serveur non configuré : variable FIREBASE_SERVICE_ACCOUNT manquante sur Vercel." });

  try {
    init();

    // 1) Qui appelle ? (jeton Firebase de l'utilisateur connecté)
    const h = req.headers.authorization || "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : "";
    if (!token) return res.status(401).json({ error: "Non connecté." });
    const caller = await admin.auth().verifyIdToken(token);

    // 2) Est-il administrateur ?
    let isAdmin = BOOT_ADMINS.includes(String(caller.email || "").toLowerCase());
    if (!isAdmin) {
      const snap = await admin.firestore().doc("users/" + caller.uid).get();
      const d = snap.exists ? snap.data() : null;
      isAdmin = !!d && d.role === "admin" && d.active !== false;
    }
    if (!isAdmin) return res.status(403).json({ error: "Réservé aux administrateurs." });

    // 3) Données saisies
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
    const { uid, password } = body || {};
    if (typeof uid !== "string" || !uid || uid.length > 128) return res.status(400).json({ error: "Utilisateur invalide." });
    if (typeof password !== "string" || password.length < 6 || password.length > 128)
      return res.status(400).json({ error: "Mot de passe : 6 caractères minimum." });

    // 4) Changement du mot de passe ; on déconnecte l'utilisateur ciblé (sauf soi-même)
    await admin.auth().updateUser(uid, { password });
    if (uid !== caller.uid) await admin.auth().revokeRefreshTokens(uid);

    return res.status(200).json({ ok: true });
  } catch (e) {
    const code = (e && e.code) || "";
    console.error("set-password:", code, e && e.message);
    if (code === "auth/user-not-found") return res.status(404).json({ error: "Ce compte n’existe pas dans Firebase Authentication." });
    if (code === "auth/invalid-password") return res.status(400).json({ error: "Mot de passe refusé par Firebase." });
    if (code.startsWith("auth/id-token") || code === "auth/argument-error") return res.status(401).json({ error: "Session expirée : reconnectez-vous." });
    return res.status(500).json({ error: "Erreur serveur. Vérifiez FIREBASE_SERVICE_ACCOUNT dans Vercel." });
  }
};
