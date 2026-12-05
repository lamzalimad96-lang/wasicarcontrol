// Gestion des appareils qui reçoivent les notifications (abonnement, désabonnement, test)
const { db, fail, requireUser, configurePush, subId, sendToSubs } = require("./_lib");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const user = await requireUser(req);
    const v = await configurePush();
    if (req.method === "GET") return res.status(200).json({ publicKey: v.publicKey });
    if (req.method !== "POST") throw fail(405, "Méthode non autorisée.");

    let b = req.body; if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
    const col = db().collection("pushSubs");

    if (b.action === "subscribe") {
      const s = b.subscription || {}, k = s.keys || {};
      if (typeof s.endpoint !== "string" || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 1000 || typeof k.p256dh !== "string" || typeof k.auth !== "string")
        throw fail(400, "Abonnement invalide.");
      await col.doc(subId(s.endpoint)).set({ uid: user.uid, email: user.email, subscription: { endpoint: s.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } }, createdAt: Date.now() });
      return res.status(200).json({ ok: true });
    }
    if (b.action === "unsubscribe") {
      if (typeof b.endpoint !== "string") throw fail(400, "Abonnement invalide.");
      const ref = col.doc(subId(b.endpoint)), d = await ref.get();
      if (d.exists && d.data().uid === user.uid) await ref.delete();
      return res.status(200).json({ ok: true });
    }
    if (b.action === "test") {
      const snap = await col.where("uid", "==", user.uid).get();
      if (snap.empty) throw fail(400, "Aucun appareil enregistré : touchez d’abord « Activer ».");
      const r = await sendToSubs(snap.docs, { title: "WASI CAR · Test", body: "Les notifications fonctionnent ✅", url: "/", tag: "test" });
      if (!r.sent) throw fail(502, "Envoi impossible. Désactivez puis réactivez les notifications sur cet appareil.");
      return res.status(200).json({ ok: true, ...r });
    }
    throw fail(400, "Action inconnue.");
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    console.error("push:", e && e.message);
    return res.status(500).json({ error: "Erreur serveur. Vérifiez FIREBASE_SERVICE_ACCOUNT dans Vercel." });
  }
};
