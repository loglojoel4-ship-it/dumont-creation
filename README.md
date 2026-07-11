# PSD Market — Ton site de vente/partage de fichiers PSD

Un site simple où tu publies tes fichiers PSD (gratuits ou payants) et où les infographes viennent les télécharger.

## Ce que contient le projet

- `server.js` — le serveur (gère l'upload, la liste, les téléchargements, les paiements)
- `db.js` — la base de données (SQLite, un simple fichier, pas de serveur à gérer)
- `public/` — le site que voient les visiteurs (`index.html` = galerie, `admin.html` = ton espace privé)
- `uploads/` — où sont stockés physiquement tes fichiers PSD et leurs images de prévisualisation

## 1. Tester en local sur ton ordinateur (avant de mettre en ligne)

Il te faut [Node.js](https://nodejs.org) installé (version 18 ou plus).

```bash
cd psd-market
npm install
cp .env.example .env
```

Ouvre le fichier `.env` et change au minimum :
```
ADMIN_PASSWORD=mets_un_vrai_mot_de_passe_ici
```

Puis lance le serveur :
```bash
node server.js
```

Ouvre ton navigateur sur **http://localhost:3000** → tu verras la galerie (vide au début).
Va sur **http://localhost:3000/admin.html** pour te connecter avec ton mot de passe et publier ton premier fichier.

## 2. Mettre le site en ligne (hébergement gratuit pour démarrer)

Comme tu n'as pas encore d'hébergement, la solution la plus simple et gratuite pour démarrer est **Render.com**.

### Étapes :
1. Crée un compte sur [render.com](https://render.com) (gratuit)
2. Mets ton code sur GitHub (crée un compte gratuit sur [github.com](https://github.com) si besoin, puis crée un nouveau repository et envoie ce dossier dedans)
3. Sur Render, clique sur **New +** → **Web Service**, connecte ton repository GitHub
4. Configure :
   - **Build Command** : `npm install`
   - **Start Command** : `node server.js`
5. Dans l'onglet **Environment**, ajoute tes variables (les mêmes que dans `.env`) :
   - `ADMIN_PASSWORD` → ton mot de passe
   - `BASE_URL` → l'adresse que Render te donnera (ex : `https://ton-site.onrender.com`)
   - `STRIPE_SECRET_KEY` → si tu actives les paiements (voir plus bas)

⚠️ **Important à savoir** : sur le plan gratuit de Render, les fichiers uploadés peuvent être effacés si le service redémarre (stockage "éphémère"). Pour un usage sérieux avec beaucoup de fichiers, il faudra à terme brancher un stockage cloud (ex : Cloudinary ou AWS S3, gratuits pour commencer). On pourra faire cette évolution ensemble plus tard si le site prend de l'ampleur.

## 3. Activer les paiements (Stripe)

Pour vendre tes PSD payants :
1. Crée un compte sur [stripe.com](https://stripe.com) (gratuit, aucun frais tant que tu ne vends rien)
2. Une fois connecté, va dans **Développeurs → Clés API**, copie ta **clé secrète** (elle commence par `sk_test_...` en mode test, puis `sk_live_...` une fois prêt à recevoir de vrais paiements)
3. Colle-la dans la variable `STRIPE_SECRET_KEY` (en local dans `.env`, en ligne dans les variables d'environnement de Render)
4. Stripe prélève une petite commission sur chaque vente (environ 2,9% + 0,30$ aux USA — vérifie les taux pour le Togo/l'Afrique de l'Ouest sur leur site, la disponibilité de Stripe varie selon les pays)

**Si Stripe n'est pas disponible dans ton pays**, il existe des alternatives à explorer plus tard : Paystack ou Flutterwave, plus répandus en Afrique de l'Ouest — on pourra adapter le code pour l'un d'eux si besoin.

## 4. Comment publier un fichier

1. Va sur `/admin.html`, connecte-toi avec ton mot de passe
2. Remplis le titre, la description
3. Choisis "Gratuit" ou "Payant" (+ le prix si payant)
4. Sélectionne ton fichier `.psd` et, si tu veux, une image d'aperçu (JPG/PNG) qui sera affichée sur la galerie
5. Clique sur "Publier" — le fichier apparaît immédiatement sur la page d'accueil

## 5. Prochaines améliorations possibles (quand tu seras prêt)

- Comptes utilisateurs pour que les visiteurs créent un profil et retrouvent leurs achats
- Catégories/filtres (flyers, cartes de visite, réseaux sociaux...)
- Recherche par mot-clé
- Statistiques de téléchargement par fichier
- Migration vers un stockage cloud pour plus de fiabilité

N'hésite pas à revenir vers moi pour n'importe laquelle de ces évolutions.
