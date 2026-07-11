require("dotenv").config();
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const db = require("./db");

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "changeme";
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "";
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

const stripe = STRIPE_SECRET_KEY ? require("stripe")(STRIPE_SECRET_KEY) : null;

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- Stockage des fichiers uploadés ---
const psdDir = path.join(__dirname, "uploads", "psd");
const previewDir = path.join(__dirname, "uploads", "previews");
fs.mkdirSync(psdDir, { recursive: true });
fs.mkdirSync(previewDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === "psd") cb(null, psdDir);
    else cb(null, previewDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 }, // 200 Mo max par fichier
});

// --- Middleware simple d'authentification admin ---
function requireAdmin(req, res, next) {
  const password = req.headers["x-admin-password"];
  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Mot de passe admin invalide." });
  }
  next();
}

// --- Vérifier le mot de passe admin (pour le login côté front) ---
app.post("/api/admin/login", (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    return res.json({ ok: true });
  }
  res.status(401).json({ ok: false, error: "Mot de passe incorrect." });
});

// --- Liste publique des fichiers ---
app.get("/api/files", (req, res) => {
  const files = db
    .prepare(
      "SELECT id, title, description, price_cents, is_free, preview_filename, created_at FROM files ORDER BY created_at DESC"
    )
    .all();
  res.json(files);
});

// --- Upload d'un nouveau PSD (admin uniquement) ---
app.post(
  "/api/admin/upload",
  requireAdmin,
  upload.fields([
    { name: "psd", maxCount: 1 },
    { name: "preview", maxCount: 1 },
  ]),
  (req, res) => {
    const { title, description, is_free, price_cents } = req.body;
    const psdFile = req.files?.psd?.[0];
    const previewFile = req.files?.preview?.[0];

    if (!title || !psdFile) {
      return res.status(400).json({ error: "Titre et fichier PSD requis." });
    }

    const id = uuidv4();
    const freeFlag = is_free === "true" || is_free === true ? 1 : 0;
    const price = freeFlag ? 0 : parseInt(price_cents, 10) || 0;

    db.prepare(
      `INSERT INTO files (id, title, description, price_cents, is_free, psd_filename, preview_filename)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      title,
      description || "",
      price,
      freeFlag,
      psdFile.filename,
      previewFile ? previewFile.filename : null
    );

    res.json({ ok: true, id });
  }
);

// --- Supprimer un fichier (admin uniquement) ---
app.delete("/api/admin/files/:id", requireAdmin, (req, res) => {
  const file = db.prepare("SELECT * FROM files WHERE id = ?").get(req.params.id);
  if (!file) return res.status(404).json({ error: "Fichier introuvable." });

  db.prepare("DELETE FROM files WHERE id = ?").run(req.params.id);
  try {
    fs.unlinkSync(path.join(psdDir, file.psd_filename));
    if (file.preview_filename) fs.unlinkSync(path.join(previewDir, file.preview_filename));
  } catch (e) {
    // fichier déjà absent, on ignore
  }
  res.json({ ok: true });
});

// --- Servir les images de preview publiquement ---
app.use("/previews", express.static(previewDir));

// --- Téléchargement direct (fichiers gratuits) ---
app.get("/api/download/:id", (req, res) => {
  const file = db.prepare("SELECT * FROM files WHERE id = ?").get(req.params.id);
  if (!file) return res.status(404).send("Fichier introuvable.");
  if (!file.is_free) return res.status(403).send("Ce fichier est payant.");

  const filePath = path.join(psdDir, file.psd_filename);
  res.download(filePath, `${file.title}.psd`);
});

// --- Créer une session de paiement Stripe (fichiers payants) ---
app.post("/api/checkout/:id", async (req, res) => {
  if (!stripe) {
    return res.status(500).json({ error: "Paiement non configuré (clé Stripe manquante)." });
  }
  const file = db.prepare("SELECT * FROM files WHERE id = ?").get(req.params.id);
  if (!file) return res.status(404).json({ error: "Fichier introuvable." });
  if (file.is_free) return res.status(400).json({ error: "Ce fichier est gratuit." });

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: file.title },
            unit_amount: file.price_cents,
          },
          quantity: 1,
        },
      ],
      success_url: `${BASE_URL}/download.html?session_id={CHECKOUT_SESSION_ID}&file_id=${file.id}`,
      cancel_url: `${BASE_URL}/?canceled=true`,
    });
    res.json({ url: session.url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Vérifier le paiement et livrer le fichier payant ---
app.get("/api/download-paid", async (req, res) => {
  if (!stripe) return res.status(500).send("Paiement non configuré.");
  const { session_id, file_id } = req.query;
  if (!session_id || !file_id) return res.status(400).send("Paramètres manquants.");

  try {
    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.payment_status !== "paid") {
      return res.status(403).send("Paiement non confirmé.");
    }
    const file = db.prepare("SELECT * FROM files WHERE id = ?").get(file_id);
    if (!file) return res.status(404).send("Fichier introuvable.");

    const filePath = path.join(psdDir, file.psd_filename);
    res.download(filePath, `${file.title}.psd`);
  } catch (err) {
    res.status(500).send("Erreur de vérification du paiement.");
  }
});

app.listen(PORT, () => {
  console.log(`Serveur démarré sur ${BASE_URL}`);
});
