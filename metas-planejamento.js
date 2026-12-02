
(() => {
  const KEYS = {
    personal: "viva_goals_personal_v1",
    professional: "viva_goals_professional_v1"
  };

  let editing = { personal: null, professional: null };

  function load(type) {
    try {
      return JSON.parse(localStorage.getItem(KEYS[type]) || "[]");
    } catch (e) {
      return [];
    }
  }

  function save(type, goals) {
    try {
      localStorage.setItem(KEYS[type], JSON.stringify(goals));
    } catch (e) {
      alert("Não foi possível salvar as metas neste navegador.");
    }
  }

  function money(value) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function progress(goal) {
    if (goal.targetAmount > 0) {
      return Math.min(100, Math.round(
        (goal.currentAmount / goal.targetAmount) * 100
      ));
    }
    return Math.min(100, Math.max(0, Number(goal.progress || 0)));
  }

  function goalCard(goal, type) {
    const percent = progress(goal);
    const completed = goal.status === "completed";

    return `
      <article class="goal-card ${completed ? "goal-completed" : ""}">
        <div class="goal-card-top">
          <div>
            <strong>${escapeHtml(goal.title)}</strong>
            <small>${goal.dueDate
              ? "Prazo: " + new Date(goal.dueDate + "T12:00:00").toLocaleDateString("pt-BR")
              : "Sem prazo definido"}</small>
          </div>
          <span class="goal-status">${completed ? "Concluída" : "Em andamento"}</span>
        </div>

        ${goal.description
          ? `<p class="goal-description">${escapeHtml(goal.description)}</p>`
          : ""}

        ${goal.targetAmount > 0 ? `
          <div class="goal-money">
            <span>Alcançado: <strong>${money(goal.currentAmount)}</strong></span>
            <span>Meta: <strong>${money(goal.targetAmount)}</strong></span>
          </div>
        ` : ""}

        <div class="goal-progress-label">
          <span>Progresso</span>
          <strong>${percent}%</strong>
        </div>
        <div class="progress goal-progress">
          <span style="width:${percent}%"></span>
        </div>

        <div class="goal-actions">
          <button class="secondary-btn" data-goal-edit="${goal.id}" data-goal-type="${type}">Editar</button>
          <button class="secondary-btn" data-goal-toggle="${goal.id}" data-goal-type="${type}">
            ${completed ? "Reabrir" : "Concluir"}
          </button>
          <button class="delete-link" data-goal-delete="${goal.id}" data-goal-type="${type}">Excluir</button>
        </div>
      </article>
    `;
  }

  function panel(type, title, description) {
    const goals = load(type);
    const active = goals.filter(g => g.status !== "completed").length;
    const completed = goals.filter(g => g.status === "completed").length;
    const editingGoal = goals.find(g => g.id === editing[type]);

    return `
      <section class="panel goals-panel" id="${type}GoalsPanel">
        <div class="panel-heading">
          <h2>${title}</h2>
          <small>${active} EM ANDAMENTO · ${completed} CONCLUÍDAS</small>
        </div>

        <p class="goals-intro">${description}</p>

        <form class="goals-form" data-goal-form="${type}">
          <label class="form-field full">
            <span>Qual é a sua meta?</span>
            <input class="field" name="title" maxlength="90"
              placeholder="Ex.: Fazer um curso, ampliar o escritório..."
              required value="${escapeHtml(editingGoal?.title || "")}">
          </label>

          <label class="form-field full">
            <span>Descrição (opcional)</span>
            <textarea class="field" name="description" rows="2"
              maxlength="250"
              placeholder="Descreva o que deseja alcançar...">${escapeHtml(editingGoal?.description || "")}</textarea>
          </label>

          <label class="form-field">
            <span>Prazo</span>
            <input class="field" name="dueDate" type="date"
              value="${editingGoal?.dueDate || ""}">
          </label>

          <label class="form-field">
            <span>Progresso (%) — metas sem valor financeiro</span>
            <input class="field" name="progress" type="number"
              min="0" max="100" step="1"
              value="${editingGoal?.progress ?? 0}">
          </label>

          <div class="goal-finance-fields full">
            <strong>Acompanhamento financeiro (opcional)</strong>
            <div class="goal-finance-grid">
              <label class="form-field">
                <span>Valor desejado (R$)</span>
                <input class="field" name="targetAmount" inputmode="decimal"
                  placeholder="0,00"
                  value="${editingGoal?.targetAmount ? editingGoal.targetAmount.toLocaleString("pt-BR", {minimumFractionDigits: 2}) : ""}">
              </label>
              <label class="form-field">
                <span>Valor alcançado (R$)</span>
                <input class="field" name="currentAmount" inputmode="decimal"
                  placeholder="0,00"
                  value="${editingGoal?.currentAmount ? editingGoal.currentAmount.toLocaleString("pt-BR", {minimumFractionDigits: 2}) : ""}">
              </label>
            </div>
          </div>

          <div class="finance-form-actions full">
            <button class="primary-btn" type="submit">
              ${editingGoal ? "Salvar alterações" : "Cadastrar meta"}
            </button>
            ${editingGoal ? `
              <button class="secondary-btn" type="button" data-goal-cancel="${type}">
                Cancelar edição
              </button>
            ` : ""}
          </div>
        </form>

        <div class="goals-list">
          <h3>Minhas metas</h3>
          ${goals.length
            ? goals.map(goal => goalCard(goal, type)).join("")
            : '<div class="empty-note">Nenhuma meta cadastrada nesta área. Comece adicionando seu primeiro objetivo.</div>'}
        </div>
      </section>
    `;
  }

  function parseAmount(value) {
    if (!value.trim()) return 0;
    return Number(value.trim().replace(/\./g, "").replace(",", "."));
  }

  function page() {
    return `
      <div class="notice">
        Organize seus objetivos em espaços independentes. As metas pessoais e profissionais possuem cadastros e acompanhamentos separados.
      </div>

      <div class="goals-layout">
        ${panel(
          "personal",
          "Metas pessoais",
          "Seus objetivos individuais, projetos e conquistas."
        )}

        ${panel(
          "professional",
          "Metas profissionais",
          "Objetivos do trabalho, carreira e crescimento profissional."
        )}
      </div>

      <p class="storage-note">
        Os registros ficam salvos neste navegador e aparelho. Ainda não há sincronização entre dispositivos nem backup em nuvem.
      </p>
    `;
  }

  function bind() {
    document.querySelectorAll("[data-goal-form]").forEach(form => {
      form.addEventListener("submit", event => {
        event.preventDefault();

        const type = form.dataset.goalForm;
        const data = new FormData(form);
        const title = String(data.get("title") || "").trim();
        const targetAmount = parseAmount(String(data.get("targetAmount") || ""));
        const currentAmount = parseAmount(String(data.get("currentAmount") || ""));
        const progressValue = Number(data.get("progress") || 0);

        if (!title) {
          alert("Informe o nome da meta.");
          return;
        }

        if (
          !Number.isFinite(targetAmount) ||
          !Number.isFinite(currentAmount) ||
          targetAmount < 0 ||
          currentAmount < 0
        ) {
          alert("Confira os valores financeiros informados.");
          return;
        }

        if (!Number.isFinite(progressValue) || progressValue < 0 || progressValue > 100) {
          alert("O progresso deve estar entre 0 e 100.");
          return;
        }

        const goals = load(type);
        const existing = goals.find(g => g.id === editing[type]);

        const goal = {
          id: existing?.id || `goal-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          title,
          description: String(data.get("description") || "").trim(),
          dueDate: String(data.get("dueDate") || ""),
          progress: progressValue,
          targetAmount,
          currentAmount,
          status: existing?.status || "active"
        };

        if (existing) {
          const index = goals.findIndex(g => g.id === existing.id);
          goals[index] = goal;
        } else {
          goals.push(goal);
        }

        save(type, goals);
        editing[type] = null;
        window.VivaGoals.refresh();
      });
    });

    document.querySelectorAll("[data-goal-edit]").forEach(button => {
      button.addEventListener("click", () => {
        const type = button.dataset.goalType;
        editing[type] = button.dataset.goalEdit;
        window.VivaGoals.refresh();
      });
    });

    document.querySelectorAll("[data-goal-cancel]").forEach(button => {
      button.addEventListener("click", () => {
        editing[button.dataset.goalCancel] = null;
        window.VivaGoals.refresh();
      });
    });

    document.querySelectorAll("[data-goal-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        const type = button.dataset.goalType;
        const goals = load(type);
        const goal = goals.find(g => g.id === button.dataset.goalToggle);
        if (!goal) return;

        goal.status = goal.status === "completed" ? "active" : "completed";
        save(type, goals);
        window.VivaGoals.refresh();
      });
    });

    document.querySelectorAll("[data-goal-delete]").forEach(button => {
      button.addEventListener("click", () => {
        if (!confirm("Deseja realmente excluir esta meta?")) return;

        const type = button.dataset.goalType;
        const id = button.dataset.goalDelete;
        save(type, load(type).filter(g => g.id !== id));

        if (editing[type] === id) editing[type] = null;
        window.VivaGoals.refresh();
      });
    });
  }

  window.VivaGoals = {
    page,
    bind,
    refresh() {
      const content = document.querySelector("#pageContent");
      if (!content) return;
      content.innerHTML = page();
      bind();
    }
  };
})();
