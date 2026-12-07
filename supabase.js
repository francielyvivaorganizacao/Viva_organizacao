// VIVA + Supabase — login e backup em nuvem
// Arquivo: supabase.js — colocar na mesma pasta do index.html do VIVA.
// No index.html, no FINAL do <body>, nesta ordem:
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
//   <script src="supabase.js"></script>
//   <script src="auth-ui.js"></script>
//   <script src="app.js"></script>  (app.js por último, depois dos módulos)
//
// 1) Cole a chave anon aqui. Ela está em Supabase > Settings > API > Project API keys > anon public.
//    É a chave PÚBLICA. Nunca cole a service_role aqui.
const SUPABASE_URL = "https://mhmlyqxmydjclkazggfl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_7hPZbWz6qxPEZS8mPjfZ6w_82ggxtIb";

// Marcador para testar no console: digite window.__vivaSupabaseLoaded
// Se der true, este arquivo carregou. Se der undefined, ele não chegou na página.
window.__vivaSupabaseLoaded = true;

let supabaseClient = null;
if (typeof window.supabase === "undefined") {
  console.error("VIVA: o script do Supabase (CDN) não carregou. Confira a tag <script src=\"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2\"> no index.html, antes de supabase.js.");
} else if (!SUPABASE_ANON_KEY || SUPABASE_ANON_KEY === "COLE_AQUI_SUA_CHAVE_ANON") {
  console.error("VIVA: cole sua chave anon em SUPABASE_ANON_KEY no supabase.js (Supabase > Settings > API > anon public).");
} else {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
window.vivaSupabase = supabaseClient;

function vivaNeedClient() {
  if (!supabaseClient) throw new Error("Supabase não está pronto: confira se o CDN carregou e se a chave anon foi colada no supabase.js.");
  return supabaseClient;
}

function vivaIsUuid(v) {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// Erro de coluna/tabela que ainda não existe no banco (ex.: ALTER ainda não rodado).
// Nesses casos o código tenta de novo sem o campo novo, e a cópia local é mantida.
function vivaIsMissingColumnOrTable(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "42703" || code === "42P01" || code === "PGRST204" ||
    /column .* does not exist/i.test(msg) || /relation .* does not exist/i.test(msg);
}

function vivaReadLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch (e) { return fallback; }
}

// ---------- Login ----------
async function vivaLogin(email, password) {
  const { data, error } = await vivaNeedClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

async function vivaSignup(email, password) {
  const { data, error } = await vivaNeedClient().auth.signUp({ email, password });
  if (error) throw error;
  return data.user;
}

async function vivaLogout() {
  if (supabaseClient) await supabaseClient.auth.signOut();
  location.reload();
}

async function vivaCurrentUser() {
  if (!supabaseClient) return null;
  const { data } = await supabaseClient.auth.getUser();
  return data.user || null;
}

// Esconde o app até logar. Exige #loginScreen e #app no index.html.
// Se o Supabase não estiver configurado, mostra a tela de login com o erro,
// em vez de quebrar o app com ReferenceError.
async function vivaRequireAuth() {
  const loginScreen = document.querySelector("#loginScreen");
  const app = document.querySelector("#app");
  const loginError = document.querySelector("#loginError");
  let user = null;
  try {
    user = await vivaCurrentUser();
  } catch (e) {
    console.error("VIVA: não foi possível verificar a sessão.", e);
    if (loginError) loginError.textContent = "Não foi possível conectar ao Supabase. Confira a chave anon no supabase.js e atualize a página.";
  }
  if (!supabaseClient && loginError) loginError.textContent = "Falta colar a chave anon no supabase.js (Supabase > Settings > API > anon public).";
  if (!user) {
    if (loginScreen) loginScreen.style.display = "flex";
    if (app) app.style.display = "none";
    return null;
  }
  if (loginScreen) loginScreen.style.display = "none";
  if (app) app.style.display = "block";
  return user;
}

// ---------- Agenda ----------
// Tabela agenda: titulo, descricao, data, hora, tipo (+ done, repeat, priority
// depois de rodar supabase-login-backup.sql no SQL Editor).
// No app, agendaItems usa: title, date, time, category, repeat, priority, done.
// Enquanto as colunas novas não existirem, done/repeat/priority são mesclados
// da cópia local pelo id, para não se perderem na carga da nuvem.
async function vivaLoadAgenda(userId) {
  const { data, error } = await vivaNeedClient()
    .from("agenda").select("*").eq("user_id", userId).order("data", { ascending: true });
  if (error) throw error;
  const localById = {};
  vivaReadLocal("viva_agenda_v1", []).forEach((i) => { if (i && i.id) localById[i.id] = i; });
  return (data || []).map((r) => {
    const local = localById[r.id] || {};
    return {
      id: r.id, title: r.titulo, date: r.data, time: r.hora || "",
      category: r.tipo || "Pessoal",
      done: typeof r.done === "boolean" ? r.done : !!local.done,
      repeat: r.repeat || local.repeat || "none",
      priority: typeof r.priority === "boolean" ? r.priority : !!local.priority,
    };
  });
}

async function vivaSaveAgendaItem(userId, item) {
  const base = { user_id: userId, titulo: item.title, data: item.date, hora: item.time || null, tipo: item.category || "Pessoal" };
  const full = { ...base, done: !!item.done, repeat: item.repeat || "none", priority: !!item.priority };
  try {
    return await vivaUpsert("agenda", full, item);
  } catch (e) {
    if (!vivaIsMissingColumnOrTable(e)) throw e;
    console.warn("VIVA: colunas done/repeat/priority ainda não existem na tabela agenda. Salvando só os campos básicos — rode supabase-login-backup.sql no SQL Editor.");
    return await vivaUpsert("agenda", base, item);
  }
}

async function vivaDeleteAgendaItem(id) {
  const { error } = await vivaNeedClient().from("agenda").delete().eq("id", id);
  if (error) throw error;
}

// Upsert por id: se o id já é um uuid da nuvem, atualiza; senão insere e devolve o uuid novo.
async function vivaUpsert(table, row, item) {
  if (item && vivaIsUuid(item.id)) {
    const { error } = await vivaNeedClient().from(table).update(row).eq("id", item.id);
    if (error) throw error;
    return item.id;
  }
  const { data, error } = await vivaNeedClient().from(table).insert(row).select("id").single();
  if (error) throw error;
  return data.id;
}

// ---------- Financeiro do escritório ----------
// Tabela financeiro_escritorio: descricao, valor, data, categoria, tipo, status, cliente_id
// (+ cliente_nome depois de rodar supabase-login-backup.sql).
// No app: type income/expense, description, amount, date, category, client (texto), status paid/pending.
// Mapeamento: income -> tipo 'receita', expense -> 'despesa'; paid -> 'recebido'/'pago', pending -> 'pendente'.
async function vivaLoadOfficeFinance(userId) {
  const { data, error } = await vivaNeedClient()
    .from("financeiro_escritorio").select("*").eq("user_id", userId).order("data", { ascending: false });
  if (error) throw error;
  return {
    transactions: (data || []).map((r) => ({
      id: r.id,
      type: r.tipo === "receita" ? "income" : "expense",
      description: r.descricao, amount: Number(r.valor), date: r.data,
      category: r.categoria || "Outras", client: r.cliente_nome || "",
      status: r.status === "pendente" ? "pending" : "paid",
    })),
  };
}

async function vivaSaveOfficeTransaction(userId, t) {
  const base = {
    user_id: userId, descricao: t.description, valor: t.amount, data: t.date,
    categoria: t.category, tipo: t.type === "income" ? "receita" : "despesa",
    status: t.status === "pending" ? "pendente" : (t.type === "income" ? "recebido" : "pago"),
  };
  const full = { ...base, cliente_nome: t.client || null };
  try {
    return await vivaUpsert("financeiro_escritorio", full, t);
  } catch (e) {
    if (!vivaIsMissingColumnOrTable(e)) throw e;
    console.warn("VIVA: coluna cliente_nome ainda não existe em financeiro_escritorio. Salvando sem o nome do cliente — rode supabase-login-backup.sql no SQL Editor.");
    return await vivaUpsert("financeiro_escritorio", base, t);
  }
}

async function vivaDeleteOfficeTransaction(id) {
  const { error } = await vivaNeedClient().from("financeiro_escritorio").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Financeiro pessoal ----------
// Tabela financeiro_pessoal: descricao, valor, data, categoria, tipo, status.
// Tabela contas_pessoais (opcional, criada por supabase-login-backup.sql): nome, banco, saldo_inicial, tipo.
// No app, personalFinance = { accounts: [], transactions: [] }.
// O vínculo lançamento <-> conta (accountId) só existe no navegador: a nuvem não tem
// coluna para ele, então ele é mesclado da cópia local pelo id ao carregar.
async function vivaLoadPersonalFinance(userId) {
  const { data, error } = await vivaNeedClient()
    .from("financeiro_pessoal").select("*").eq("user_id", userId).order("data", { ascending: false });
  if (error) throw error;
  const local = vivaReadLocal("viva_personal_finance_v1", { accounts: [], transactions: [] });
  const localTxById = {};
  (local.transactions || []).forEach((t) => { if (t && t.id) localTxById[t.id] = t; });
  const localAccById = {};
  (local.accounts || []).forEach((a) => { if (a && a.id) localAccById[a.id] = a; });
  let accounts = [];
  try {
    const acc = await vivaNeedClient().from("contas_pessoais").select("*").eq("user_id", userId).order("nome", { ascending: true });
    if (acc.error) throw acc.error;
    accounts = (acc.data || []).map((r) => ({
      id: r.id, name: r.nome, bank: r.banco || "", opening: Number(r.saldo_inicial || 0), kind: r.tipo || "Conta corrente",
    }));
  } catch (e) {
    // Tabela ainda não criada: contas ficam só na cópia local (sem perder nada).
    console.warn("VIVA: tabela contas_pessoais ainda não existe. Contas ficam só neste navegador — rode supabase-login-backup.sql no SQL Editor.");
    accounts = local.accounts || [];
  }
  return {
    accounts,
    transactions: (data || []).map((r) => ({
      id: r.id,
      type: r.tipo === "receita" ? "income" : "expense",
      description: r.descricao, amount: Number(r.valor), date: r.data,
      category: r.categoria || "Outros",
      accountId: (localTxById[r.id] && localTxById[r.id].accountId) || "",
      status: r.status === "pendente" ? "pending" : "paid",
    })),
  };
}

async function vivaSavePersonalTransaction(userId, t) {
  const row = {
    user_id: userId, descricao: t.description, valor: t.amount, data: t.date,
    categoria: t.category, tipo: t.type === "income" ? "receita" : "despesa",
    status: t.status === "pending" ? "pendente" : (t.type === "income" ? "recebido" : "pago"),
  };
  return await vivaUpsert("financeiro_pessoal", row, t);
}

async function vivaDeletePersonalTransaction(id) {
  const { error } = await vivaNeedClient().from("financeiro_pessoal").delete().eq("id", id);
  if (error) throw error;
}

async function vivaSavePersonalAccount(userId, a) {
  const row = {
    user_id: userId, nome: a.name, banco: a.bank || null,
    saldo_inicial: a.opening || 0, tipo: a.kind || "Conta corrente",
  };
  try {
    return await vivaUpsert("contas_pessoais", row, a);
  } catch (e) {
    if (!vivaIsMissingColumnOrTable(e)) throw e;
    console.warn("VIVA: tabela contas_pessoais ainda não existe. Conta salva só neste navegador.");
    return null;
  }
}

async function vivaDeletePersonalAccount(id) {
  try {
    const { error } = await vivaNeedClient().from("contas_pessoais").delete().eq("id", id);
    if (error) throw error;
  } catch (e) {
    console.warn("VIVA: não foi possível excluir a conta na nuvem (tabela pode não existir).", e);
  }
}

// ---------- Migração do que já está no navegador ----------
// Lê viva_agenda_v1, viva_office_finance_v1 e viva_personal_finance_v1 do
// localStorage e envia para o Supabase, com o user_id do usuário logado.
// Só envia itens com id local (não-uuid): itens que já têm uuid já estão na
// nuvem, então rodar de novo não duplica. Depois de enviar, atualiza o id
// local para o uuid da nuvem. O app.js chama esta função 1 vez após o login
// (e marca viva_migrado_nuvem_v1). Também pode rodar manualmente no console:
//   await vivaMigrarLocalParaNuvem()
async function vivaMigrarLocalParaNuvem() {
  const user = await vivaCurrentUser();
  if (!user) throw new Error("Faça login antes de migrar.");
  const counts = { agenda: 0, office: 0, personal: 0, accounts: 0 };
  const agenda = vivaReadLocal("viva_agenda_v1", []);
  for (const item of agenda) {
    if (vivaIsUuid(item.id)) continue;
    const newId = await vivaSaveAgendaItem(user.id, item);
    if (newId) item.id = newId;
    counts.agenda++;
  }
  try { localStorage.setItem("viva_agenda_v1", JSON.stringify(agenda)); } catch (e) {}
  const office = vivaReadLocal("viva_office_finance_v1", { transactions: [] });
  for (const t of office.transactions || []) {
    if (vivaIsUuid(t.id)) continue;
    const newId = await vivaSaveOfficeTransaction(user.id, t);
    if (newId) t.id = newId;
    counts.office++;
  }
  try { localStorage.setItem("viva_office_finance_v1", JSON.stringify(office)); } catch (e) {}
  const personal = vivaReadLocal("viva_personal_finance_v1", { accounts: [], transactions: [] });
  for (const t of personal.transactions || []) {
    if (vivaIsUuid(t.id)) continue;
    const newId = await vivaSavePersonalTransaction(user.id, t);
    if (newId) t.id = newId;
    counts.personal++;
  }
  for (const a of personal.accounts || []) {
    if (vivaIsUuid(a.id)) continue;
    const newId = await vivaSavePersonalAccount(user.id, a);
    if (newId) { a.id = newId; counts.accounts++; }
  }
  try { localStorage.setItem("viva_personal_finance_v1", JSON.stringify(personal)); } catch (e) {}
  return counts;
}

window.vivaLogin = vivaLogin;
window.vivaSignup = vivaSignup;
window.vivaLogout = vivaLogout;
window.vivaCurrentUser = vivaCurrentUser;
window.vivaRequireAuth = vivaRequireAuth;
window.vivaLoadAgenda = vivaLoadAgenda;
window.vivaSaveAgendaItem = vivaSaveAgendaItem;
window.vivaDeleteAgendaItem = vivaDeleteAgendaItem;
window.vivaLoadOfficeFinance = vivaLoadOfficeFinance;
window.vivaSaveOfficeTransaction = vivaSaveOfficeTransaction;
window.vivaDeleteOfficeTransaction = vivaDeleteOfficeTransaction;
window.vivaLoadPersonalFinance = vivaLoadPersonalFinance;
window.vivaSavePersonalTransaction = vivaSavePersonalTransaction;
window.vivaDeletePersonalTransaction = vivaDeletePersonalTransaction;
window.vivaSavePersonalAccount = vivaSavePersonalAccount;
window.vivaDeletePersonalAccount = vivaDeletePersonalAccount;
window.vivaMigrarLocalParaNuvem = vivaMigrarLocalParaNuvem;
window.vivaIsUuid = vivaIsUuid;
