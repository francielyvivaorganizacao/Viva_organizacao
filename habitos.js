
(function () {
  const STORAGE_KEY = "viva_habits_v1";

  function today() {
    const d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  }

  function loadData() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
      return Array.isArray(saved.habits) ? saved.habits : [];
    } catch (error) {
      return [];
    }
  }

  let habits = loadData();
let selectedDate = today();
let selectedMonth = today().slice(0, 7);
let editingId = null;

  function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ habits }));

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

  function formatDate(value) {
    return new Date(value + "T12:00:00").toLocaleDateString("pt-BR");
  }

  function isCompleted(habit, date) {
    return (habit.completedDates || []).includes(date);
  }

  function getStreak(habit) {
    let count = 0;
    const date = new Date(today() + "T12:00:00");

    while (isCompleted(habit, [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-"))) {
      count++;
      date.setDate(date.getDate() - 1);
    }

    return count;
  }

  function page() {
    const completed = habits.filter(h => isCompleted(h, selectedDate)).length;
    const total = habits.length;
    const percentage = total ? Math.round(completed / total * 100) : 0;

    const history = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today() + "T12:00:00");
      date.setDate(date.getDate() - i);

      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
      ].join("-");

            const count = habits.filter(h => isCompleted(h, key)).length;
      history.push({ key, count });
    }

    const [year, month] = selectedMonth.split("-").map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDay = (new Date(year, month - 1, 1).getDay() + 6) % 7;

    const monthDays = [];
    let monthlyCompleted = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const key = [
        year,
        String(month).padStart(2, "0"),
        String(day).padStart(2, "0")
      ].join("-");

      const count = habits.filter(h => isCompleted(h, key)).length;
      monthlyCompleted += count;
      monthDays.push({ key, day, count });
    }

    const possibleCompletions = habits.length * daysInMonth;
    const monthlyPercentage = possibleCompletions
      ? Math.round(monthlyCompleted / possibleCompletions * 100)
      : 0;

    const monthName = new Date(year, month - 1, 1)
      .toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    
    return `
      <div class="notice">
        Cuide da sua rotina um dia de cada vez. Marque cada hábito quando concluir.
        Seus registros ficam salvos neste navegador.
      </div>
      <section class="panel">
        <div class="panel-heading">
          <h2>Meu mês</h2>
          <small>VISÃO MENSAL</small>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px;">
          <button class="secondary-btn" type="button" data-month-prev>Anterior</button>
          <strong style="text-transform:capitalize;">${monthName}</strong>
          <button class="secondary-btn" type="button" data-month-next>Próximo</button>
        </div>

        <div class="finance-summary">
          <div class="finance-metric">
            <span>Conclusões no mês</span>
            <strong>${monthlyCompleted}</strong>
          </div>
          <div class="finance-metric">
            <span>Progresso mensal</span>
            <strong>${monthlyPercentage}%</strong>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;text-align:center;margin-top:18px;">
          ${["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d => `
            <strong style="font-size:12px;padding:6px 0;">${d}</strong>
          `).join("")}

          ${Array.from({length:firstDay}, () => `<span></span>`).join("")}

          ${monthDays.map(day => `
            <button type="button"
              data-month-day="${day.key}"
              class="secondary-btn"
              style="min-width:0;padding:9px 2px;display:flex;flex-direction:column;align-items:center;gap:4px;${day.count ? "background:#eaf6f0;border-color:#4b9a79;" : ""}">
              <span>${day.day}</span>
              <small style="font-size:10px;">${day.count ? day.count + " ✓" : "·"}</small>
            </button>
          `).join("")}
        </div>

        <p class="storage-note" style="margin-top:14px;">
          Os dias destacados indicam que pelo menos um hábito foi concluído.
          Clique em um dia para consultar seus registros.
        </p>
      </section>
      <section class="panel">
        <div class="panel-heading">
          <h2>Meu dia</h2>
          <small>ACOMPANHAMENTO DIÁRIO</small>
        </div>

        <div class="finance-summary">
          <div class="finance-metric">
            <span>Hábitos concluídos</span>
            <strong>${completed} de ${total}</strong>
          </div>
          <div class="finance-metric">
            <span>Progresso do dia</span>
            <strong>${percentage}%</strong>
          </div>
        </div>

        <div class="progress">
          <div style="width:${percentage}%;"></div>
        </div>

        <div class="finance-form">
          <label class="form-field">
            <span>Consultar data</span>
            <input class="field" type="date" id="habitDate" value="${selectedDate}">
          </label>
        </div>

        <div class="finance-list">
          ${habits.length ? habits.map(habit => {
            const done = isCompleted(habit, selectedDate);
            return `
              <div class="item-row">
                <label style="display:flex;align-items:center;gap:12px;flex:1;cursor:pointer;">
                  <input
                    type="checkbox"
                    data-habit-check="${esc(habit.id)}"
                    ${done ? "checked" : ""}
                    style="width:20px;height:20px;"
                  >
                  <span>
                    <strong style="${done ? "text-decoration:line-through;opacity:.65;" : ""}">
                      ${esc(habit.name)}
                    </strong>
                    <small>${esc(habit.category || "Pessoal")}</small>
                  </span>
                </label>
                <div>
                  <button class="secondary-btn" type="button" data-habit-edit="${esc(habit.id)}">Editar</button>
                  <button class="delete-link" type="button" data-habit-delete="${esc(habit.id)}">Excluir</button>
                </div>
              </div>
            `;
          }).join("") : '<div class="empty-note">Você ainda não cadastrou hábitos. Comece adicionando o primeiro abaixo.</div>'}
        </div>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <h2>${editingId ? "Editar hábito" : "Cadastrar hábito"}</h2>
          <small>NOVA ROTINA</small>
        </div>

        <form id="habitForm" class="finance-form">
          <label class="form-field">
            <span>Nome do hábito</span>
            <input class="field" id="habitName" maxlength="80" required
              placeholder="Ex.: Ler por 20 minutos">
          </label>

          <label class="form-field">
            <span>Categoria</span>
            <select class="field" id="habitCategory">
              <option>Pessoal</option>
              <option>Saúde</option>
              <option>Estudos</option>
              <option>Fé e espiritualidade</option>
              <option>Trabalho</option>
              <option>Casa e família</option>
              <option>Outros</option>
            </select>
          </label>

          <div class="finance-form-actions">
            <button class="primary-btn" type="submit">
              ${editingId ? "Salvar alterações" : "Adicionar hábito"}
            </button>
            ${editingId ? '<button class="secondary-btn" type="button" id="habitCancel">Cancelar</button>' : ""}
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <h2>Últimos 7 dias</h2>
          <small>HISTÓRICO</small>
        </div>

        ${history.map(day => `
          <div class="item-row">
            <div>
              <strong>${formatDate(day.key)}</strong>
              <small>${day.count} hábito(s) concluído(s)</small>
            </div>
          </div>
        `).join("")}
      </section>

      <section class="panel">
        <div class="panel-heading">
          <h2>Sequência de hábitos</h2>
          <small>CONSTÂNCIA</small>
        </div>

        ${habits.length ? habits.map(habit => `
          <div class="item-row">
            <div>
              <strong>${esc(habit.name)}</strong>
              <small>Sequência atual: ${getStreak(habit)} dia(s)</small>
            </div>
          </div>
        `).join("") : '<div class="empty-note">Cadastre hábitos para acompanhar sua sequência.</div>'}
      </section>

      <p class="storage-note">
        Os dados ficam salvos somente neste navegador e aparelho.
        Ainda não há sincronização ou backup em nuvem.
      </p>
    `;
  }

  function bind() {
    const dateInput = document.querySelector("#habitDate");

    if (dateInput) {
      dateInput.onchange = () => {
        selectedDate = dateInput.value || today();
        refresh();
      };
    }

    document.querySelectorAll("[data-habit-check]").forEach(input => {
      input.onchange = () => {
        const habit = habits.find(h => String(h.id) === input.dataset.habitCheck);
        if (!habit) return;

        habit.completedDates = habit.completedDates || [];

        if (input.checked) {
          if (!habit.completedDates.includes(selectedDate)) {
            habit.completedDates.push(selectedDate);
          }
        } else {
          habit.completedDates = habit.completedDates.filter(d => d !== selectedDate);
        }

        save();
        refresh();
      };
    });
    document.querySelectorAll("[data-month-prev]").forEach(button => {
      button.onclick = () => {
        const [year, month] = selectedMonth.split("-").map(Number);
        const date = new Date(year, month - 2, 1);
        selectedMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        refresh();
      };
    });

    document.querySelectorAll("[data-month-next]").forEach(button => {
      button.onclick = () => {
        const [year, month] = selectedMonth.split("-").map(Number);
        const date = new Date(year, month, 1);
        selectedMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        refresh();
      };
    });

    document.querySelectorAll("[data-month-day]").forEach(button => {
      button.onclick = () => {
        selectedDate = button.dataset.monthDay;
        refresh();
      };
    });
    const form = document.querySelector("#habitForm");

    if (form) {
      if (editingId) {
        const habit = habits.find(h => String(h.id) === String(editingId));
        if (habit) {
          document.querySelector("#habitName").value = habit.name;
          document.querySelector("#habitCategory").value = habit.category || "Pessoal";
        }
      }

      form.onsubmit = event => {
        event.preventDefault();

        const name = document.querySelector("#habitName").value.trim();
        const category = document.querySelector("#habitCategory").value;

        if (!name) return;

        if (editingId) {
          const habit = habits.find(h => String(h.id) === String(editingId));
          if (habit) {
            habit.name = name;
            habit.category = category;
          }
          editingId = null;
        } else {
          habits.push({
            id: String(Date.now()),
            name,
            category,
            completedDates: []
          });
        }

        save();
        refresh();
      };
    }

    document.querySelectorAll("[data-habit-edit]").forEach(button => {
      button.onclick = () => {
        editingId = button.dataset.habitEdit;
        refresh();
        document.querySelector("#habitName")?.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      };
    });

    document.querySelectorAll("[data-habit-delete]").forEach(button => {
      button.onclick = () => {
        if (!confirm("Deseja excluir este hábito e seu histórico?")) return;

        habits = habits.filter(h => String(h.id) !== button.dataset.habitDelete);
        if (String(editingId) === button.dataset.habitDelete) editingId = null;

        save();
        refresh();
      };
    });

    const cancel = document.querySelector("#habitCancel");
    if (cancel) {
      cancel.onclick = () => {
        editingId = null;
        refresh();
      };
    }
  }

  function refresh() {
    const content = document.querySelector("#pageContent");
    if (content) {
      content.innerHTML = page();
      bind();
    }
  }

  window.VivaHabits = { page, bind, refresh };
})();
