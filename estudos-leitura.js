(function () {
  const STORAGE_KEY = "viva_studies_v1";

  function loadData() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
      return {
        ...stored,
        books: Array.isArray(stored.books) ? stored.books : [],
        studies: Array.isArray(stored.studies) ? stored.studies : [],
        goals: {
          daily: 30,
          weekly: 300,
          ...(stored.goals || {})
        }
      };
    } catch (error) {
      return {
        books: [],
        studies: [],
        goals: { daily: 30, weekly: 300 }
      };
    }
  }

  let data = loadData();

  function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

  if (typeof window.vivaAgendarSyncNuvem === "function") {
    window.vivaAgendarSyncNuvem();
  }
}

  function esc(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function today() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatDate(value) {
    if (!value) return "Não informada";
    return new Date(value + "T12:00:00").toLocaleDateString("pt-BR");
  }

  function page() {
    const completed = data.books.filter(
      book => book.status === "completed"
    ).length;

    return `
      <div class="notice">
        Organize seus livros, acompanhe suas leituras e mantenha seu histórico em um só lugar.
        Seus registros ficam salvos neste navegador.
      </div>

      <div class="finance-summary">
        <div class="finance-metric">
          <span>Livros cadastrados</span>
          <strong>${data.books.length}</strong>
        </div>
        <div class="finance-metric">
          <span>Livros concluídos</span>
          <strong>${completed}</strong>
        </div>
      </div>

      <section class="panel">
        <div class="panel-heading">
          <h2>Minha biblioteca</h2>
          <small>LIVROS</small>
        </div>

        <form id="studyBookForm" class="finance-form">
          <label class="form-field">
            <span>Nome do livro</span>
            <input class="field" id="bookTitle" maxlength="100" required>
          </label>

          <label class="form-field">
            <span>Autor</span>
            <input class="field" id="bookAuthor" maxlength="80">
          </label>

          <label class="form-field">
            <span>Categoria</span>
            <select class="field" id="bookCategory">
              <option>Desenvolvimento pessoal</option>
              <option>Finanças</option>
              <option>Ficção</option>
              <option>Religião e espiritualidade</option>
              <option>Profissional</option>
              <option>História</option>
              <option>Outros</option>
            </select>
          </label>

          <label class="form-field">
            <span>Situação da leitura</span>
            <select class="field" id="bookStatus">
              <option value="not_started">Não iniciado</option>
              <option value="reading">Em andamento</option>
              <option value="completed">Concluído</option>
            </select>
          </label>

          <label class="form-field">
            <span>Data de início</span>
            <input class="field" id="bookStart" type="date">
          </label>

          <label class="form-field">
            <span>Data de conclusão</span>
            <input class="field" id="bookEnd" type="date">
          </label>

          <div class="finance-form-actions">
            <button class="primary-btn" type="submit">Cadastrar livro</button>
          </div>
        </form>

        <div class="finance-list">
          ${data.books.length ? data.books.map(book => `
            <div class="finance-row">
              <div class="finance-row-main">
                <strong>${esc(book.title)}</strong>
                <small>${esc(book.author || "Autor não informado")} · ${esc(book.category || "Outros")}</small>
                <small>
                  ${book.status === "completed" ? "Concluído" :
                    book.status === "reading" ? "Em andamento" : "Não iniciado"}
                  · Início: ${formatDate(book.startDate)}
                  ${book.status === "completed" ? " · Conclusão: " + formatDate(book.endDate) : ""}
                </small>
              </div>
              <div class="finance-row-value">
                <button class="secondary-btn" type="button" data-book-edit="${esc(book.id)}">Editar</button>
                <button class="delete-link" type="button" data-book-delete="${esc(book.id)}">Excluir</button>
              </div>
            </div>
          `).join("") : '<div class="empty-note">Sua biblioteca ainda está vazia.</div>'}
        </div>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <h2>Histórico de leitura</h2>
          <small>LIVROS CONCLUÍDOS</small>
        </div>

        ${completed ?
          data.books.filter(book => book.status === "completed").map(book => `
            <div class="item-row">
              <div>
                <strong>${esc(book.title)}</strong>
                <small>${esc(book.author || "Autor não informado")} · Concluído em ${formatDate(book.endDate)}</small>
              </div>
            </div>
          `).join("") :
          '<div class="empty-note">Os livros concluídos aparecerão aqui.</div>'}
      </section>

      <p class="storage-note">
        Os dados ficam salvos somente neste navegador e aparelho.
        Ainda não há sincronização ou backup em nuvem.
      </p>
    `;
  }

  function bind() {
    const bookForm = document.querySelector("#studyBookForm");
    let editingBookId = null;

    if (bookForm) {
      bookForm.onsubmit = event => {
        event.preventDefault();

        const status = document.querySelector("#bookStatus").value;
        const startDate = document.querySelector("#bookStart").value;
        let endDate = document.querySelector("#bookEnd").value;

        if (status === "completed" && !endDate) {
          endDate = today();
        }

        const bookData = {
          title: document.querySelector("#bookTitle").value.trim(),
          author: document.querySelector("#bookAuthor").value.trim(),
          category: document.querySelector("#bookCategory").value,
          status,
          startDate,
          endDate
        };

        if (editingBookId) {
          const book = data.books.find(
            item => String(item.id) === String(editingBookId)
          );

          if (book) {
            Object.assign(book, bookData);
          }

          editingBookId = null;
          bookForm.querySelector('button[type="submit"]').textContent = "Cadastrar livro";
        } else {
          data.books.push({
            id: String(Date.now()),
            ...bookData
          });
        }

        saveData();
        window.VivaStudies.refresh();
      };
    }

    document.querySelectorAll("[data-book-edit]").forEach(button => {
      button.onclick = () => {
        const book = data.books.find(
          item => String(item.id) === button.dataset.bookEdit
        );

        if (!book || !bookForm) return;

        editingBookId = book.id;

        document.querySelector("#bookTitle").value = book.title || "";
        document.querySelector("#bookAuthor").value = book.author || "";
        document.querySelector("#bookCategory").value = book.category || "Outros";
        document.querySelector("#bookStatus").value = book.status || "not_started";
        document.querySelector("#bookStart").value = book.startDate || "";
        document.querySelector("#bookEnd").value = book.endDate || "";

        bookForm.querySelector('button[type="submit"]').textContent = "Salvar alterações";

        bookForm.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      };
    });

    document.querySelectorAll("[data-book-delete]").forEach(button => {
      button.onclick = () => {
        if (confirm("Excluir este livro da biblioteca?")) {
          data.books = data.books.filter(
            book => String(book.id) !== button.dataset.bookDelete
          );

          saveData();
          window.VivaStudies.refresh();
        }
      };
    });
  }

  window.VivaStudies = {
    page,
    bind,
    refresh: function () {
      const content = document.querySelector("#pageContent");

      if (content) {
        content.innerHTML = page();
        bind();
      }
    }
  };
})();
