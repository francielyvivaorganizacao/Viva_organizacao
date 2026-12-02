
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

(function () {
  const KEYS = {
    pessoal: "viva_goals_personal_v1",
    profissional: "viva_goals_professional_v1"
  };

  let areaAtiva = "pessoal";
  let editingId = null;

  function load(area) {
    try {
      return JSON.parse(localStorage.getItem(KEYS[area]) || "[]");
    } catch (e) {
      return [];
    }
  }

  function save(area, goals) {
    try {
      localStorage.setItem(KEYS[area], JSON.stringify(goals));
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
    return String(value || "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function progressOf(goal) {
    if (goal.target > 0) {
      return Math.min(100, Math.round((goal.current / goal.target) * 100));
    }
    return Math.min(100, Math.max(0, Number(goal.progress || 0)));
  }

  function page() {
    const goals = load(areaAtiva);
    const completed = goals.filter(g => g.done).length;
    const active = goals.filter(g => !g.done).length;

    return `
      <div class="notice">
        Organize seus objetivos, acompanhe seu progresso e registre suas conquistas.
        As metas pessoais e profissionais ficam separadas.
      </div>

      <div class="finance-tabs">
        <button class="secondary-btn ${areaAtiva === "pessoal" ? "selected" : ""}"
          id="goalsPersonal">Metas pessoais</button>
        <button class="secondary-btn ${areaAtiva === "profissional" ? "selected" : ""}"
          id="goalsProfessional">Metas profissionais</button>
      </div>

      <div class="finance-summary">
        <div class="finance-metric">
          <span>Total de metas</span>
          <strong>${goals.length}</strong>
        </div>
        <div class="finance-metric">
          <span>Em andamento</span>
          <strong>${active}</strong>
        </div>
        <div class="finance-metric">
          <span>Concluídas</span>
          <strong>${completed}</strong>
        </div>
      </div>

      <section class="panel">
        <div class="panel-heading">
          <h2>${editingId ? "Editar meta" : "Cadastrar nova meta"}</h2>
          <small>${areaAtiva === "pessoal" ? "PESSOAL" : "PROFISSIONAL"}</small>
        </div>

        <form id="goalForm" class="finance-form">
          <label class="form-field">
            <span>Nome da meta</span>
            <input class="field" id="goalTitle" maxlength="90"
              placeholder="Ex.: Montar minha reserva financeira" required>
          </label>

          <label class="form-field">
            <span>Prazo</span>
            <input class="field" id="goalDate" type="date">
          </label>

          <label class="form-field full">
            <span>Descrição ou etapas</span>
            <textarea class="field" id="goalDescription" rows="3"
              placeholder="Descreva o que deseja alcançar e como pretende fazer."></textarea>
          </label>

          <label class="form-field">
            <span>Valor desejado (R$) — opcional</span>
            <input class="field" id="goalTarget" inputmode="decimal"
              placeholder="Ex.: 5000,00">
          </label>

          <label class="form-field">
            <span>Valor alcançado (R$) — opcional</span>
            <input class="field" id="goalCurrent" inputmode="decimal"
              placeholder="Ex.: 1500,00">
          </label>

          <label class="form-field full">
            <span>Progresso (%) — usado quando não houver meta financeira</span>
            <input class="field" id="goalProgress" type="number"
              min="0" max="100" value="0">
          </label>

          <div class="finance-form-actions">
            <button class="primary-btn" type="submit">
              ${editingId ? "Salvar alterações" : "Adicionar meta"}
            </button>
            ${editingId ? `
              <button class="secondary-btn" type="button" id="cancelGoalEdit">
                Cancelar
              </button>` : ""}
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <h2>${areaAtiva === "pessoal" ? "Minhas metas pessoais" : "Minhas metas profissionais"}</h2>
          <small>ACOMPANHAMENTO</small>
        </div>

        ${goals.length ? `
          <div class="finance-list">
            ${goals.map(goal => {
              const progress = progressOf(goal);
              return `
                <article class="item-row" style="display:block;padding:16px 0;">
                  <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
                    <div>
                      <strong>${escapeHtml(goal.title)}</strong>
                      ${goal.description ? `<small>${escapeHtml(goal.description)}</small>` : ""}
                      ${goal.date ? `<small>Prazo: ${new Date(goal.date + "T12:00:00").toLocaleDateString("pt-BR")}</small>` : ""}
                    </div>
                    <strong>${goal.done ? "Concluída" : progress + "%"}</strong>
                  </div>

                  <div class="progress" style="margin:12px 0;">
                    <span style="width:${goal.done ? 100 : progress}%"></span>
                  </div>

                  ${goal.target > 0 ? `
                    <small>
                      ${money(goal.current)} de ${money(goal.target)}
                    </small>
                  ` : ""}

                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                    <button class="secondary-btn" type="button" data-goal-edit="${goal.id}">
                      Editar
                    </button>
                    <button class="secondary-btn" type="button" data-goal-done="${goal.id}">
                      ${goal.done ? "Reabrir meta" : "Concluir meta"}
                    </button>
                    <button class="delete-link" type="button" data-goal-delete="${goal.id}">
                      Excluir
                    </button>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="empty-note">
            Você ainda não cadastrou nenhuma meta nesta área.
            Comece adicionando seu primeiro objetivo.
          </div>
        `}
      </section>

      <p class="storage-note">
        As metas ficam salvas neste navegador e aparelho.
        Ainda não há sincronização entre dispositivos nem backup em nuvem.
        Não utilize informações confidenciais nesta versão.
      </p>
    `;
  }

  function bind() {
    const personal = document.getElementById("goalsPersonal");
    const professional = document.getElementById("goalsProfessional");

    personal.onclick = () => {
      areaAtiva = "pessoal";
      editingId = null;
      window.VivaGoals.refresh();
    };

    professional.onclick = () => {
      areaAtiva = "profissional";
      editingId = null;
      window.VivaGoals.refresh();
    };

    const form = document.getElementById("goalForm");

    form.onsubmit = event => {
      event.preventDefault();

      const title = document.getElementById("goalTitle").value.trim();
      const target = parseMoney(document.getElementById("goalTarget").value);
      const current = parseMoney(document.getElementById("goalCurrent").value);
      const progress = Number(document.getElementById("goalProgress").value || 0);

      if (!title) return;

      if (!Number.isFinite(target) || !Number.isFinite(current) ||
          target < 0 || current < 0) {
        alert("Confira os valores financeiros informados.");
        return;
      }

      if (!Number.isFinite(progress) || progress < 0 || progress > 100) {
        alert("O progresso deve ficar entre 0 e 100.");
        return;
      }

      const goals = load(areaAtiva);
      const data = {
        id: editingId || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        title,
        description: document.getElementById("goalDescription").value.trim(),
        date: document.getElementById("goalDate").value,
        target,
        current,
        progress,
        done: false
      };

      if (editingId) {
        const index = goals.findIndex(g => g.id === editingId);
        if (index >= 0) {
          data.done = goals[index].done;
          goals[index] = data;
        }
      } else {
        goals.push(data);
      }

      save(areaAtiva, goals);
      editingId = null;
      window.VivaGoals.refresh();
    };

    const cancel = document.getElementById("cancelGoalEdit");
    if (cancel) {
      cancel.onclick = () => {
        editingId = null;
        window.VivaGoals.refresh();
      };
    }

    document.querySelectorAll("[data-goal-edit]").forEach(button => {
      button.onclick = () => {
        const goal = load(areaAtiva).find(g => g.id === button.dataset.goalEdit);
        if (!goal) return;

        editingId = goal.id;
        window.VivaGoals.refresh();

        document.getElementById("goalTitle").value = goal.title;
        document.getElementById("goalDescription").value = goal.description || "";
        document.getElementById("goalDate").value = goal.date || "";
        document.getElementById("goalTarget").value = goal.target || "";
        document.getElementById("goalCurrent").value = goal.current || "";
        document.getElementById("goalProgress").value = goal.progress || 0;
      };
    });

    document.querySelectorAll("[data-goal-done]").forEach(button => {
      button.onclick = () => {
        const goals = load(areaAtiva);
        const goal = goals.find(g => g.id === button.dataset.goalDone);
        if (!goal) return;
        goal.done = !goal.done;
        save(areaAtiva, goals);
        window.VivaGoals.refresh();
      };
    });

    document.querySelectorAll("[data-goal-delete]").forEach(button => {
      button.onclick = () => {
        if (!confirm("Deseja realmente excluir esta meta?")) return;
        const goals = load(areaAtiva).filter(g => g.id !== button.dataset.goalDelete);
        save(areaAtiva, goals);
        window.VivaGoals.refresh();
      };
    });
  }

  function parseMoney(value) {
    if (!String(value).trim()) return 0;
    return Number(String(value).trim().replace(/\./g, "").replace(",", "."));
  }

  window.VivaGoals = {
    page,
    bind,
    refresh: function () {
      const content = document.getElementById("pageContent");
      if (!content) return;
      content.innerHTML = page();
      bind();
    }
  };
})();
