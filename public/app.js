async function loadFiles() {
  const res = await fetch("/api/files");
  const files = await res.json();
  const grid = document.getElementById("grid");
  const empty = document.getElementById("empty");

  if (files.length === 0) {
    empty.classList.remove("hidden");
    return;
  }

  grid.innerHTML = files.map(renderCard).join("");

  files.forEach((f) => {
    if (!f.is_free) {
      const btn = document.getElementById(`buy-${f.id}`);
      if (btn) btn.addEventListener("click", () => buyFile(f.id));
    }
  });
}

function renderCard(f) {
  const price = (f.price_cents / 100).toFixed(2);
  const preview = f.preview_filename
    ? `/previews/${f.preview_filename}`
    : "https://placehold.co/400x300?text=PSD";

  const actionHtml = f.is_free
    ? `<a class="btn" href="/api/download/${f.id}">Télécharger gratuitement</a>`
    : `<button class="btn paid-btn" id="buy-${f.id}">Acheter — $${price}</button>`;

  return `
    <div class="card">
      <img src="${preview}" alt="${escapeHtml(f.title)}" />
      <div class="card-body">
        <span class="badge ${f.is_free ? "free" : "paid"}">${f.is_free ? "Gratuit" : "Premium"}</span>
        <h3>${escapeHtml(f.title)}</h3>
        <p>${escapeHtml(f.description || "")}</p>
        ${actionHtml}
      </div>
    </div>
  `;
}

async function buyFile(id) {
  const res = await fetch(`/api/checkout/${id}`, { method: "POST" });
  const data = await res.json();
  if (data.url) {
    window.location.href = data.url;
  } else {
    alert(data.error || "Erreur lors du paiement.");
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

loadFiles();
