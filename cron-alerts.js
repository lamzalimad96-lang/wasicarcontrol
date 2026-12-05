// Appelée chaque matin par Vercel Cron (voir vercel.json). Protégée par CRON_SECRET.
const { runAlerts } = require("./_lib");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret || (req.headers.authorization || "") !== "Bearer " + secret) return res.status(401).json({ error: "Non autorisé." });
  try {
    const r = await runAlerts({ force: req.query && req.query.force === "1" });
    return res.status(200).json(r);
  } catch (e) {
    console.error("cron-alerts:", e && e.message);
    return res.status(500).json({ error: "Erreur serveur." });
  }
};
