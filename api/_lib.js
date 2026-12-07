// Fonctions communes aux API (fichier non exposé : préfixe « _ »)
const admin = require("firebase-admin");
const webpush = require("web-push");
const crypto = require("crypto");

const BOOT_ADMINS = (process.env.ADMIN_EMAILS || "lamzalimad18@gmail.com,wasicar@wasicar.app")
  .split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
const DEFAULT_DAYS = [30, 15, 5, 1, 0];
const FIELDS = [["insuranceExpiry", "Assurance"], ["inspectionExpiry", "Visite technique"]];

function fail(status, message) { const e = new Error(message); e.status = status; return e; }

function db() {
  if (!admin.apps.length) {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw fail(500, "Serveur non configuré : variable FIREBASE_SERVICE_ACCOUNT manquante sur Vercel.");
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  }
  return admin.firestore();
}

// Utilisateur connecté (jeton Firebase) et autorisé à utiliser l'application
async function requireUser(req) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) throw fail(401, "Non connecté.");
  const firestore = db();
  let dec; try { dec = await admin.auth().verifyIdToken(token); } catch (e) { throw fail(401, "Session expirée : reconnectez-vous."); }
  const boot = BOOT_ADMINS.includes(String(dec.email || "").toLowerCase());
  const snap = await firestore.doc("users/" + dec.uid).get(), p = snap.exists ? snap.data() : null;
  const active = !!p && p.active !== false;
  if (!boot && !active) throw fail(403, "Ce compte n’a pas accès à l’application.");
  return { uid: dec.uid, email: dec.email || "", isAdmin: boot || (active && p.role === "admin") };
}

// Clés VAPID : générées automatiquement au premier usage et stockées côté serveur (collection inaccessible depuis le navigateur)
async function configurePush() {
  const ref = db().doc("serverConfig/vapid");
  let snap = await ref.get(), v = snap.exists ? snap.data() : null;
  if (!v) {
    const k = webpush.generateVAPIDKeys();
    try { await ref.create({ publicKey: k.publicKey, privateKey: k.privateKey, createdAt: Date.now() }); v = k; }
    catch (e) { snap = await ref.get(); v = snap.data(); }
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:" + BOOT_ADMINS[0], v.publicKey, v.privateKey);
  return v;
}

const subId = endpoint => crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 40);

async function sendToSubs(docs, payload) {
  let sent = 0, removed = 0, failed = 0;
  await Promise.all(docs.map(async d => {
    try { await webpush.sendNotification(d.data().subscription, JSON.stringify(payload), { TTL: 86400, urgency: "high" }); sent++; }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { try { await d.ref.delete(); } catch (x) {} removed++; }
      else { failed++; console.error("push", e.statusCode, e.body || e.message); }
    }
  }));
  return { sent, removed, failed };
}

const casablancaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca" }).format(new Date());
const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5);
const fmtD = d => String(d).split("-").reverse().join("/");

// Vérifie les échéances et envoie les notifications du jour
async function runAlerts({ force } = {}) {
  const firestore = db(), today = casablancaToday();
  const runRef = firestore.doc("serverConfig/lastAlertRun");
  if (!force) { const r = await runRef.get(); if (r.exists && r.data().date === today) return { skipped: true, date: today }; }
  await configurePush();

  const st = await firestore.doc("meta/settings").get();
  let days = st.exists && Array.isArray(st.data().remindDays) ? st.data().remindDays.map(Number).filter(x => Number.isFinite(x) && x >= 0) : [];
  if (!days.length) days = DEFAULT_DAYS;

  const vs = await firestore.collection("vehicles").get(), items = [];
  vs.forEach(d => {
    const v = d.data(); if (!v || v._stub) return;
    FIELDS.forEach(([f, label]) => {
      const date = v[f]; if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return;
      const left = daysBetween(today, date);
      if (days.includes(left)) items.push({ label, left, date, name: `${v.brand || ""} ${v.model || ""}`.trim() + (v.plate ? ` (${v.plate})` : "") });
    });
  });

  if (items.length) {
    const us = await firestore.collection("users").get(), ok = new Set();
    us.forEach(d => { const u = d.data(); if (u.active !== false && (u.role === "admin" || (u.access || []).some(a => a === "flotte" || a === "vehicules"))) ok.add(d.id); });
    const subs = (await firestore.collection("pushSubs").get()).docs.filter(d => ok.has(d.data().uid));
    const when = i => i.left === 0 ? "expire AUJOURD’HUI" : i.left === 1 ? "expire DEMAIN" : `expire dans ${i.left} jours (${fmtD(i.date)})`;
    const msgs = items.length <= 4
      ? items.map(i => ({ title: `⚠️ ${i.label} · WASI CAR`, body: `${i.name} : ${when(i)}`, url: "/#flotte", tag: `${i.label}-${i.name}-${i.left}` }))
      : [{ title: "⚠️ Échéances à surveiller · WASI CAR", body: `${items.length} échéances (assurance / visite technique) : ouvrez l’application pour le détail.`, url: "/#dashboard", tag: "echeances-" + today }];
    for (const m of msgs) await sendToSubs(subs, m);
    await runRef.set({ date: today, items: items.length, at: Date.now() });
    return { date: today, items: items.length, devices: subs.length };
  }
  await runRef.set({ date: today, items: 0, at: Date.now() });
  return { date: today, items: 0 };
}

module.exports = { db, fail, requireUser, configurePush, subId, sendToSubs, runAlerts };
