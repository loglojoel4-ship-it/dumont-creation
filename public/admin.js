let adminPassword = sessionStorage.getItem("adminPassword") || "";

const loginBox = document.getElementById("loginBox");
const uploadBox = document.getElementById("uploadBox");
const listBox = document.getElementById("listBox");

document.getElementById("isFree").addEventListener("change", (e) => {
  document.getElementById("priceRow").classList.toggle("hidden", e.target.value === "true");
});

document.getElementById("loginBtn").addEventListener("click", async () => {
  const password = document.getElementById("password").value;
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = await res.json();
  const msg = document.getElementById("loginMsg");

  if (data.ok) {
    adminPassword = password;
    sessionStorage.setItem("adminPassword", password);
    showAdminPanel();
  } else {
    msg.textContent = "Mot de passe incorrect.";
    msg.className = "msg error";
  }
});

function showAdminPanel() {
  loginBox.classList.add("hidden");
  uploadBox.classList.remove("hidden");
  listBox.classList.remove("hidden");
  loadAdminList();
}

document.getElementById("uploadBtn").addEventListener("click", async () => {
  const title = document.getElementById("title").value.trim();
  const description = document.getElementById("description").value.trim();
  const isFree = document.getElementById("isFree").value;
  const priceDollars = parseFloat(document.getElementById("price").value || "0");
  const psdFile = document.getElementById("psdFile").files[0];
  const previewFile = document.getElementById("previewFile").files[0];
  const msg = document.getElementById("uploadMsg");

  if (!title || !psdFile) {
    msg.textContent = "Titre et fichier PSD obligatoires.";
    msg.className = "msg error";
    return;
  }

  const formData = new FormData();
  formData.append("title", title);
  formData.append("description", description);
  formData.append("is_free", isFree);
  formData.append("price_cents", Math.round(priceDollars * 100));
  formData.append("psd", psdFile);
  if (previewFile) formData.append("preview", previewFile);

  msg.textContent = "Envoi en cours...";
  msg.className = "msg";

  const res = await fetch("/api/admin/upload", {
    method: "POST",
    headers: { "x-admin-password": adminPassword },
    body: formData,
  });
  const data = await res.json();

  if (data.ok) {
    msg.textContent = "Fichier publié avec succès !";
    msg.className = "msg success";
    document.getElementById("title").value = "";
    document.getElementById("description").value = "";
    document.getElementById("price").value = "";
    document.getElementById("psdFile").value = "";
    document.getElementById("previewFile").value = "";
    loadAdminList();
  } else {
    msg.textContent = data.error || "Erreur lors de la publication.";
    msg.className = "msg error";
  }
});

async function loadAdminList() {
  const res = await fetch("/api/files");
  const files = await res.json();
  const container = document.getElementById("adminList");

  if (files.length === 0) {
    container.innerHTML = "<p>Aucun fichier publié pour l'instant.</p>";
    return;
  }

  container.innerHTML = files
    .map(
      (f) => `
      <div class="admin-list-item">
        <span>${escapeHtml(f.title)} — ${f.is_free ? "Gratuit" : "$" + (f.price_cents / 100).toFixed(2)}</span>
        <button data-id="${f.id}">Supprimer</button>
      </div>
    `
    )
    .join("");

  container.querySelectorAll("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Supprimer ce fichier définitivement ?")) return;
      await fetch(`/api/admin/files/${btn.dataset.id}`, {
        method: "DELETE",
        headers: { "x-admin-password": adminPassword },
      });
      loadAdminList();
    });
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

if (adminPassword) {
  showAdminPanel();
}
