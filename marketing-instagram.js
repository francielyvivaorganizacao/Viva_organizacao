
(function () {
  const STORAGE_KEY = "viva_marketing_instagram_v1";

  let contents = loadContents();
  let filter = "Todos";
  let editingId = null;

  function loadContents() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch (e) {
      return [];
    }
  }

  function saveContents() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(contents));
    } catch (e) {
      alert("Não foi possível salvar os dados neste navegador.");
    }
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function formatDate(date) {
    if (!date) return "Sem data";
    return new Date(date + "T12:00:00").toLocaleDateString("pt-BR");
  }

  function page() {
    const formats = ["Reels", "Carrossel", "Post estático", "Stories"];
    const statuses = ["Ideia", "Em produção", "Pronto", "Agendado", "Publicado"];

    const visible = contents
      .filter(item => filter === "Todos" || item.status === filter)
      .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));

    const total = contents.length;
    const published = contents.filter(i => i.status === "Publicado").length;
    const production = contents.filter(i => i.status === "Em produção").length;
    const scheduled = contents.filter(i => i.status === "Agendado").length;

    return `
      <div class="notice">
        Organize aqui suas ideias e publicações profissionais.
        Os registros ficam salvos neste navegador e neste aparelho.
      </div>

      <div class="finance-summary">
        <div class="finance-metric">
          <span>Total de conteúdos</span>
          <strong>${total}</strong>
        </div>
        <div class="finance-metric">
          <span>Em produção</span>
          <strong>${production}</strong>
        </div>
        <div class="finance-metric">
          <span>Agendados</span>
          <strong>${scheduled}</strong>
        </div>
        <div class="finance-metric">
          <span>Publicados</span>
          <strong>${published}</strong>
        </div>
      </div>

      <section class="panel">
        <div class="panel-heading">
          <h2>${editingId ? "Editar conteúdo" : "Novo conteúdo ou ideia"}</h2>
          <small>MEU INSTAGRAM PROFISSIONAL</small>
        </div>

        <form id="marketingForm" class="finance-form">
          <label class="form-field">
            <span>Título ou tema</span>
            <input class="field" id="marketingTitle"
              maxlength="100"
              placeholder="Ex.: 3 erros que o MEI deve evitar"
              required>
          </label>

          <label class="form-field">
            <span>Formato</span>
            <select class="field" id="marketingFormat">
              ${formats.map(f => `<option>${f}</option>`).join("")}
            </select>
          </label>

          <label class="form-field">
            <span>Status</span>
            <select class="field" id="marketingStatus">
              ${statuses.map(s => `<option>${s}</option>`).join("")}
            </select>
          </label>

          <label class="form-field">
            <span>Data prevista</span>
            <input class="field" id="marketingDate" type="date">
          </label>

          <label class="form-field">
            <span>Legenda</span>
            <textarea class="field" id="marketingCaption"
              rows="4"
              placeholder="Escreva ou organize sua legenda..."></textarea>
          </label>

          <label class="form-field">
            <span>CTA — chamada para ação</span>
            <input class="field" id="marketingCta"
              maxlength="180"
              placeholder="Ex.: Salve este post para consultar depois.">
          </label>

          <div class="finance-form-actions">
            <button class="primary-btn" type="submit">
              ${editingId ? "Salvar alterações" : "Adicionar conteúdo"}
            </button>
            ${editingId ? `
              <button class="secondary-btn" type="button" id="cancelMarketing">
                Cancelar
              </button>` : ""}
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <h2>Meu calendário de conteúdo</h2>
          <small>${total} REGISTRO(S)</small>
        </div>

        <div class="finance-tabs">
          ${["Todos", ...statuses].map(s => `
            <button type="button"
              class="secondary-btn ${filter === s ? "selected" : ""}"
              data-marketing-filter="${s}">
              ${s}
            </button>
          `).join("")}
        </div>

        ${visible.length ? `
          <div class="finance-list">
            ${visible.map(item => `
              <article class="finance-row">
                <div class="finance-row-main">
                  <span class="finance-type income">${escapeHtml(item.format)}</span>
                  <strong>${escapeHtml(item.title)}</strong>
                  <small>
                    ${formatDate(item.date)} · ${escapeHtml(item.status)}
                  </small>
                  ${item.caption ? `
                    <p>${escapeHtml(item.caption)}</p>
                  ` : ""}
                  ${item.cta ? `
                    <small><strong>CTA:</strong> ${escapeHtml(item.cta)}</small>
                  ` : ""}
                </div>
                <div class="finance-row-value">
                  <button type="button" class="secondary-btn"
                    data-marketing-edit="${item.id}">Editar</button>
                  <button type="button" class="delete-link"
                    data-marketing-delete="${item.id}">Excluir</button>
                </div>
              </article>
            `).join("")}
          </div>
        ` : `
          <div class="empty-note">
            Nenhum conteúdo nesta categoria. Que tal cadastrar sua primeira ideia?
          </div>
        `}
      </section>

      <p class="storage-note">
        Os conteúdos são armazenados localmente neste navegador.
        Ainda não há integração com Instagram, publicação automática
        ou sincronização entre dispositivos.
      </p>
    `;
  }

  function bind() {
    const form = document.getElementById("marketingForm");

    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      const title = document.getElementById("marketingTitle").value.trim();

      if (!title) {
        alert("Informe o título ou tema do conteúdo.");
        return;
      }

      const data = {
        id: editingId || String(Date.now()),
        title,
        format: document.getElementById("marketingFormat").value,
        status: document.getElementById("marketingStatus").value,
        date: document.getElementById("marketingDate").value,
        caption: document.getElementById("marketingCaption").value.trim(),
        cta: document.getElementById("marketingCta").value.trim()
      };

      if (editingId) {
        contents = contents.map(item =>
          item.id === editingId ? data : item
        );
      } else {
        contents.push(data);
      }

      editingId = null;
      saveContents();
      window.VivaMarketing.refresh();
    });

    document.querySelectorAll("[data-marketing-filter]").forEach(button => {
      button.addEventListener("click", function () {
        filter = this.dataset.marketingFilter;
        window.VivaMarketing.refresh();
      });
    });

    document.querySelectorAll("[data-marketing-edit]").forEach(button => {
      button.addEventListener("click", function () {
        const item = contents.find(i => i.id === this.dataset.marketingEdit);
        if (!item) return;

        editingId = item.id;
        window.VivaMarketing.refresh();

        document.getElementById("marketingTitle").value = item.title;
        document.getElementById("marketingFormat").value = item.format;
        document.getElementById("marketingStatus").value = item.status;
        document.getElementById("marketingDate").value = item.date || "";
        document.getElementById("marketingCaption").value = item.caption || "";
        document.getElementById("marketingCta").value = item.cta || "";

        document.getElementById("marketingTitle").focus();
      });
    });

    document.querySelectorAll("[data-marketing-delete]").forEach(button => {
      button.addEventListener("click", function () {
        if (!confirm("Deseja excluir este conteúdo?")) return;

        contents = contents.filter(
          item => item.id !== this.dataset.marketingDelete
        );

        saveContents();
        window.VivaMarketing.refresh();
      });
    });

    const cancel = document.getElementById("cancelMarketing");

    if (cancel) {
      cancel.addEventListener("click", function () {
        editingId = null;
        window.VivaMarketing.refresh();
      });
    }
  }

  window.VivaMarketing = {
    page,
    bind,
    refresh: function () {
      const area = document.getElementById("pageContent");
      if (!area) return;

      area.innerHTML = page();
      bind();
    }
  };
})();
