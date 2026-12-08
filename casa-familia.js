
(() => {
  'use strict';

  const KEY = 'viva_casa_familia_v1';
  const $ = (s, root = document) => root.querySelector(s);
  const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const today = () => new Date().toISOString().slice(0, 10);
  const money = n => Number(n || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  }[c]));

  const parsePrice = value => {
    if (typeof value === 'number') return value;
    const s = String(value || '').trim().replace(/R\$/gi, '').replace(/\s/g, '');
    if (!s) return 0;
    const normalized = s.includes(',')
      ? s.replace(/\./g, '').replace(',', '.')
      : s;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : 0;
  };

  const fresh = () => ({
    tasks: [],
    events: [],
    shopping: [],
    purchases: []
  });

  let data;
  try {
    data = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch (_) {
    data = fresh();
  }

  let tab = 'routine';
  let filter = 'all';
  let editingEventId = null;
  
  function save() {
  localStorage.setItem(KEY, JSON.stringify(data));

  const note = $('#casaSaveNote');
  if (note) note.textContent = 'Salvo neste dispositivo.';

  if (typeof window.vivaAgendarSyncNuvem === 'function') {
    window.vivaAgendarSyncNuvem();
  }
}

  function dateBR(value) {
    if (!value) return '—';
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }

  function nav() {
    const tabs = [
      ['routine', 'Rotina da casa'],
      ['family', 'Organização familiar'],
      ['week', 'Planejamento semanal'],
      ['lists', 'Listas'],
      ['shopping', 'Lista de compras']
    ];

    return `<div class="finance-tabs casa-tabs">
      ${tabs.map(([id, label]) => `
        <button type="button"
          class="secondary-btn ${tab === id ? 'selected' : ''}"
          data-casa-tab="${id}">${label}</button>
      `).join('')}
    </div>`;
  }

  function taskForm() {
    return `<form id="casaTaskForm" class="finance-form">
      <div class="form-field">
        <label class="field">Nome da tarefa</label>
        <input name="title" class="field" required maxlength="100"
          placeholder="Ex.: lavar roupa">
      </div>

      <div class="form-field">
        <label class="field">Frequência</label>
        <select name="frequency" class="field">
          <option value="daily">Diária</option>
          <option value="weekly">Semanal</option>
          <option value="monthly">Mensal</option>
          <option value="once">Data específica</option>
        </select>
      </div>

      <div class="form-field">
        <label class="field">Dia da semana (semanal)</label>
        <select name="weekday" class="field">
          <option value="1">Segunda-feira</option>
          <option value="2">Terça-feira</option>
          <option value="3">Quarta-feira</option>
          <option value="4">Quinta-feira</option>
          <option value="5">Sexta-feira</option>
          <option value="6">Sábado</option>
          <option value="0">Domingo</option>
        </select>
      </div>

      <div class="form-field">
        <label class="field">Data (mensal ou específica)</label>
        <input name="date" type="date" class="field">
      </div>

      <div class="finance-form-actions">
        <button class="primary-btn" type="submit">Adicionar tarefa</button>
      </div>
    </form>`;
  }

  function taskRows(tasks, showFrequency = true) {
    if (!tasks.length) {
      return '<p class="empty-note">Nenhuma tarefa cadastrada ainda.</p>';
    }

    const weekdays = [
      'domingo', 'segunda-feira', 'terça-feira',
      'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'
    ];

    return tasks.map(t => `
      <div class="item-row casa-item ${t.done ? 'is-done' : ''}">
        <label class="casa-check">
          <input type="checkbox" data-task-done="${t.id}" ${t.done ? 'checked' : ''}>
          <span>${esc(t.title)}</span>
        </label>

        ${showFrequency ? `<small>
          ${t.frequency === 'daily' ? 'Diária' :
            t.frequency === 'weekly' ? `Semanal · ${weekdays[Number(t.weekday)]}` :
            t.frequency === 'monthly' ? `Mensal${t.date ? ` · dia ${Number(t.date.slice(8, 10))}` : ''}` :
            `Data · ${dateBR(t.date)}`}
        </small>` : ''}

        <button type="button" class="delete-link"
          data-task-delete="${t.id}">Excluir</button>
      </div>
    `).join('');
  }

  function routinePanel() {
    const groups = [
      ['daily', 'Tarefas diárias'],
      ['weekly', 'Tarefas semanais'],
      ['monthly', 'Tarefas mensais'],
      ['once', 'Tarefas com data marcada']
    ];

    return `<section class="panel">
      <h2>Rotina da casa</h2>
      <p class="storage-note">
        Cadastre tarefas recorrentes ou com uma data específica.
        Marque quando concluir.
      </p>

      ${taskForm()}

      ${groups.map(([key, title]) => `
        <h3>${title}</h3>
        ${taskRows(data.tasks.filter(t => t.frequency === key))}
      `).join('')}
    </section>`;
  }

  
function eventPanel() {
  const events = [...data.events].sort((a, b) =>
    `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`)
  );

  const editing = data.events.find(e => e.id === editingEventId);

  const types = ['Compromisso', 'Consulta', 'Reunião', 'Data importante', 'Outro'];

  return `<section class="panel">
    <h2>Organização familiar</h2>
    <p class="storage-note">
      Registre consultas, compromissos, reuniões e datas importantes.
    </p>

    <form id="casaEventForm" class="finance-form">
      <div class="form-field">
        <label class="field">Compromisso</label>
        <input class="field" name="title" required maxlength="100"
          placeholder="Ex.: consulta médica"
          value="${esc(editing?.title || '')}">
      </div>

      <div class="form-field">
        <label class="field">Tipo</label>
        <select class="field" name="type">
          ${types.map(type => `
            <option ${editing?.type === type ? 'selected' : ''}>${type}</option>
          `).join('')}
        </select>
      </div>

      <div class="form-field">
        <label class="field">Data</label>
        <input class="field" name="date" type="date" required
          value="${esc(editing?.date || today())}">
      </div>

      <div class="form-field">
        <label class="field">Horário</label>
        <input class="field" name="time" type="time"
          value="${esc(editing?.time || '')}">
      </div>

      <div class="form-field">
        <label class="field">Observação</label>
        <input class="field" name="note" maxlength="180"
          placeholder="Local, documentos ou lembrete"
          value="${esc(editing?.note || '')}">
      </div>

      <div class="finance-form-actions">
        <button class="primary-btn" type="submit">
          ${editing ? 'Salvar alterações' : 'Adicionar compromisso'}
        </button>

        ${editing ? `
          <button class="secondary-btn" type="button" id="casaCancelEdit">
            Cancelar edição
          </button>
        ` : ''}
      </div>
    </form>

    <h3>Compromissos cadastrados</h3>

    ${events.length ? events.map(e => `
      <div class="item-row ${e.done ? 'is-done' : ''}">
        <div>
          <strong>${esc(e.title)}</strong>
          <small>
            ${esc(e.type)} · ${dateBR(e.date)}
            ${e.time ? ` às ${esc(e.time)}` : ''}
            ${e.note ? ` · ${esc(e.note)}` : ''}
          </small>
        </div>

        <label class="casa-check">
          <input type="checkbox" data-event-done="${e.id}"
            ${e.done ? 'checked' : ''}>
          <span>Concluído</span>
        </label>

        <button class="secondary-btn" type="button"
          data-event-edit="${e.id}">Editar</button>

        <button class="delete-link" type="button"
          data-event-delete="${e.id}">Excluir</button>
      </div>
    `).join('') : '<p class="empty-note">Nenhum compromisso cadastrado.</p>'}
  </section>`;
}

  
  function weekPanel() {
    const monday = new Date();
    const day = monday.getDay();
    monday.setDate(monday.getDate() + (day === 0 ? -6 : 1 - day));

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });

    const weekdayNames = [
      'domingo', 'segunda-feira', 'terça-feira',
      'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'
    ];

    return `<section class="panel">
      <h2>Planejamento semanal</h2>
      <p class="storage-note">
        Visão da semana atual, de
        ${dateBR(days[0].toISOString().slice(0, 10))} a
        ${dateBR(days[6].toISOString().slice(0, 10))}.
      </p>

      ${days.map(d => {
        const iso = d.toISOString().slice(0, 10);
        const wd = d.getDay();

        const tasks = data.tasks.filter(t =>
          t.frequency === 'daily' ||
          (t.frequency === 'weekly' && Number(t.weekday) === wd) ||
          (t.frequency === 'once' && t.date === iso) ||
          (t.frequency === 'monthly' && t.date &&
            Number(t.date.slice(8, 10)) === d.getDate())
        );

        const events = data.events.filter(e => e.date === iso);

        return `<div class="casa-day">
          <h3>${weekdayNames[wd]} · ${dateBR(iso)}</h3>
          ${tasks.length ? taskRows(tasks, false) :
            '<p class="empty-note">Sem tarefas previstas.</p>'}

          ${events.map(e => `
            <div class="item-row">
              <div>
                <strong>${esc(e.title)}</strong>
                <small>${esc(e.type)}${e.time ? ` · ${esc(e.time)}` : ''}</small>
              </div>
            </div>
          `).join('')}
        </div>`;
      }).join('')}
    </section>`;
  }

  function listsPanel() {
    const pending = data.tasks.filter(t => !t.done);
    const done = data.tasks.filter(t => t.done);

    return `<section class="panel">
      <h2>Listas de tarefas</h2>
      <p class="storage-note">
        Acompanhe o que está pendente e o que já foi concluído.
      </p>

      <h3>Pendentes (${pending.length})</h3>
      ${taskRows(pending)}

      <h3>Concluídas (${done.length})</h3>
      ${taskRows(done)}
    </section>`;
  }

  function shoppingPanel() {
    const visible = data.shopping.filter(p =>
      filter === 'all' ||
      (filter === 'pending' ? !p.bought : p.bought)
    );

    const estimated = data.shopping
      .filter(p => !p.bought)
      .reduce((s, p) => s + p.quantity * p.currentPrice, 0);

    const reference = data.shopping
      .filter(p => !p.bought)
      .reduce((s, p) => s + p.quantity * p.previousPrice, 0);

    const diff = estimated - reference;

    return `<section class="panel">
      <h2>Lista de compras</h2>
      <p class="storage-note">
        Anote o preço pago em uma compra. Na próxima,
        compare com o preço atual do mesmo produto.
      </p>

      <form id="casaShoppingForm" class="finance-form">
        <div class="form-field">
          <label class="field">Produto</label>
          <input class="field" name="name" required maxlength="90"
            placeholder="Ex.: arroz 5 kg">
        </div>

        <div class="form-field">
          <label class="field">Categoria</label>
          <select class="field" name="category">
            <option>Alimentos</option>
            <option>Limpeza</option>
            <option>Higiene</option>
            <option>Casa</option>
            <option>Outros</option>
          </select>
        </div>

        <div class="form-field">
          <label class="field">Quantidade</label>
          <input class="field" name="quantity" type="number"
            min="0.01" step="0.01" value="1" required>
        </div>

        <div class="form-field">
          <label class="field">Unidade</label>
          <input class="field" name="unit" maxlength="20"
            value="unidade" placeholder="kg, pacote, litro...">
        </div>

        <div class="form-field">
          <label class="field">Preço anterior (R$)</label>
          <input class="field" name="previousPrice"
            inputmode="decimal" placeholder="0,00">
        </div>

        <div class="form-field">
          <label class="field">Preço atual (R$)</label>
          <input class="field" name="currentPrice"
            inputmode="decimal" placeholder="0,00">
        </div>

        <div class="finance-form-actions">
          <button class="primary-btn" type="submit">Adicionar produto</button>
        </div>
      </form>

      <div class="finance-summary casa-summary">
        <div class="finance-metric">
          <small>Total estimado (pendentes)</small>
          <strong>${money(estimated)}</strong>
        </div>
        <div class="finance-metric">
          <small>Referência pelos preços anteriores</small>
          <strong>${money(reference)}</strong>
        </div>
        <div class="finance-metric">
          <small>Diferença</small>
          <strong>${diff > 0 ? '+' : ''}${money(diff)}</strong>
        </div>
      </div>

      <div class="finance-tabs">
        <button type="button"
          class="secondary-btn ${filter === 'all' ? 'selected' : ''}"
          data-shopping-filter="all">Todos</button>
        <button type="button"
          class="secondary-btn ${filter === 'pending' ? 'selected' : ''}"
          data-shopping-filter="pending">Pendentes</button>
        <button type="button"
          class="secondary-btn ${filter === 'bought' ? 'selected' : ''}"
          data-shopping-filter="bought">Comprados</button>
      </div>

      ${visible.length ? visible.map(p => `
        <div class="item-row casa-shopping ${p.bought ? 'is-done' : ''}">
          <div class="casa-shopping-main">
            <strong>${esc(p.name)}</strong>
            <small>
              ${esc(p.category)} · ${Number(p.quantity)} ${esc(p.unit || 'unidade')}
              · anterior: ${money(p.previousPrice)}
              · atual: ${money(p.currentPrice)}
              · subtotal: ${money(p.quantity * p.currentPrice)}
            </small>

            ${p.previousPrice && p.currentPrice ? `
              <small>
                Variação unitária:
                ${p.currentPrice - p.previousPrice > 0 ? '+' : ''}
                ${money(p.currentPrice - p.previousPrice)}
              </small>
            ` : ''}
          </div>

          <div class="casa-shopping-actions">
            <label>
              <input type="checkbox" data-shopping-bought="${p.id}"
                ${p.bought ? 'checked' : ''}>
              Comprado
            </label>

            <button type="button" class="secondary-btn"
              data-shopping-history="${p.id}">Histórico</button>

            <button type="button" class="delete-link"
              data-shopping-delete="${p.id}">Excluir</button>
          </div>
        </div>
      `).join('') : '<p class="empty-note">Nenhum produto nesta lista.</p>'}

      <div id="casaHistory" class="casa-history"></div>

      <p class="storage-note">
        Ao marcar um produto como comprado, o preço atual fica registrado
        no histórico e passa a ser a referência anterior para a próxima compra.
      </p>
    </section>`;
  }

  function panel() {
    if (tab === 'routine') return routinePanel();
    if (tab === 'family') return eventPanel();
    if (tab === 'week') return weekPanel();
    if (tab === 'lists') return listsPanel();
    return shoppingPanel();
  }

  function page() {
    return `<div class="module-page casa-module">
      <div class="module-heading">
        <h1>Casa e família</h1>
        <p>Rotina, compromissos, tarefas e compras em um só lugar.</p>
      </div>

      ${nav()}

      <div id="casaPanel">${panel()}</div>

      <p id="casaSaveNote" class="storage-note">
        Os dados ficam salvos neste dispositivo.
      </p>
    </div>`;
  }

  function render() {
    const host = $('#casaPanel');
    if (host) host.innerHTML = panel();

    const tabs = document.querySelectorAll('[data-casa-tab]');
    tabs.forEach(b => {
      b.classList.toggle('selected', b.dataset.casaTab === tab);
    });

    bindPanel();
  }

  function bindPanel() {
    const taskFormEl = $('#casaTaskForm');

    if (taskFormEl) taskFormEl.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(taskFormEl);

      data.tasks.push({
        id: uid(),
        title: String(f.get('title')).trim(),
        frequency: f.get('frequency'),
        weekday: f.get('weekday'),
        date: f.get('date'),
        done: false
      });

      save();
      render();
    });

    
const eventFormEl = $('#casaEventForm');

if (eventFormEl) eventFormEl.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(eventFormEl);

  const eventData = {
    title: String(f.get('title')).trim(),
    type: f.get('type'),
    date: f.get('date'),
    time: f.get('time'),
    note: String(f.get('note') || '').trim()
  };

  if (editingEventId) {
    const event = data.events.find(x => x.id === editingEventId);

    if (event) {
      Object.assign(event, eventData);
    }
  } else {
    data.events.push({
      id: uid(),
      ...eventData,
      done: false
    });
  }

  editingEventId = null;
  save();
  render();
});


    const shoppingFormEl = $('#casaShoppingForm');

    if (shoppingFormEl) shoppingFormEl.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(shoppingFormEl);

      data.shopping.push({
        id: uid(),
        name: String(f.get('name')).trim(),
        category: f.get('category'),
        quantity: Math.max(0.01, Number(f.get('quantity')) || 1),
        unit: String(f.get('unit') || 'unidade').trim(),
        previousPrice: parsePrice(f.get('previousPrice')),
        currentPrice: parsePrice(f.get('currentPrice')),
        bought: false
      });

      save();
      render();
    });

    document.querySelectorAll('[data-task-done]').forEach(el =>
      el.addEventListener('change', () => {
        const t = data.tasks.find(x => x.id === el.dataset.taskDone);
        if (t) {
          t.done = el.checked;
          save();
          render();
        }
      })
    );

    document.querySelectorAll('[data-task-delete]').forEach(el =>
      el.addEventListener('click', () => {
        data.tasks = data.tasks.filter(t => t.id !== el.dataset.taskDelete);
        save();
        render();
      })
    );

    document.querySelectorAll('[data-event-delete]').forEach(el =>
      el.addEventListener('click', () => {
        data.events = data.events.filter(x => x.id !== el.dataset.eventDelete);
        save();
        render();
      })
    );

    
document.querySelectorAll('[data-event-edit]').forEach(el =>
  el.addEventListener('click', () => {
    editingEventId = el.dataset.eventEdit;
    render();
  })
);

const cancelEdit = $('#casaCancelEdit');

if (cancelEdit) {
  cancelEdit.addEventListener('click', () => {
    editingEventId = null;
    render();
  });
}

    document.querySelectorAll('[data-event-done]').forEach(el =>
  el.addEventListener('change', () => {
    const event = data.events.find(x => x.id === el.dataset.eventDone);

    if (event) {
      event.done = el.checked;
      save();
      render();
    }
  })
);
    document.querySelectorAll('[data-shopping-filter]').forEach(el =>
      el.addEventListener('click', () => {
        filter = el.dataset.shoppingFilter;
        render();
      })
    );

    document.querySelectorAll('[data-shopping-delete]').forEach(el =>
      el.addEventListener('click', () => {
        data.shopping = data.shopping.filter(x => x.id !== el.dataset.shoppingDelete);
        save();
        render();
      })
    );

    document.querySelectorAll('[data-shopping-bought]').forEach(el =>
      el.addEventListener('change', () => {
        const p = data.shopping.find(x => x.id === el.dataset.shoppingBought);

        if (p && el.checked && !p.bought) {
          p.bought = true;

          data.purchases.push({
            id: uid(),
            productId: p.id,
            name: p.name,
            date: today(),
            quantity: p.quantity,
            unit: p.unit,
            unitPrice: p.currentPrice,
            total: p.quantity * p.currentPrice
          });

          p.previousPrice = p.currentPrice;
        } else if (p && !el.checked) {
          p.bought = false;
        }

        save();
        render();
      })
    );

    document.querySelectorAll('[data-shopping-history]').forEach(el =>
      el.addEventListener('click', () => {
        const p = data.shopping.find(x => x.id === el.dataset.shoppingHistory);

        const history = data.purchases
          .filter(x =>
            x.productId === el.dataset.shoppingHistory ||
            x.name.toLowerCase() === (p?.name || '').toLowerCase()
          )
          .sort((a, b) => b.date.localeCompare(a.date));

        const target = $('#casaHistory');

        if (target) {
          target.innerHTML = `
            <h3>Histórico: ${esc(p?.name || 'produto')}</h3>
            ${history.length ? history.map(h => `
              <div class="item-row">
                <span>
                  ${dateBR(h.date)} · ${Number(h.quantity)} ${esc(h.unit)}
                  · ${money(h.unitPrice)} por unidade
                </span>
                <strong>${money(h.total)}</strong>
              </div>
            `).join('') : '<p class="empty-note">Ainda não há compras registradas para este produto.</p>'}
          `;
        }
      })
    );
  }

  function bind() {
    document.querySelectorAll('[data-casa-tab]').forEach(el =>
      el.addEventListener('click', () => {
        tab = el.dataset.casaTab;
        render();
      })
    );

    bindPanel();
  }

  window.VivaCasa = { page, bind };
})();
