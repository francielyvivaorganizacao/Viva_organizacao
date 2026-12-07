// VIVA + Supabase — funções de login e backup (versão MAIN)
// Adaptado do branch Desenvolvimento/modulo-clientes-financeiro para a main.
//
// DIFERENÇA IMPORTANTE em relação ao branch de desenvolvimento:
// na main o cliente Supabase JÁ é criado por supabase-config.js
// (window.vivaSupabase, com a chave já colada pela usuária) e o backup
// JÁ existe por supabase-sync.js (VivaSync, tabela viva_sync_data, que
// sincroniza TODAS as chaves locais — agenda, finanças, clientes, casa,
// metas, marketing e hábitos). Por isso este arquivo NÃO cria outro
// cliente, NÃO tem chave nenhuma e NÃO duplica o backup por tabelas:
// ele só dá nomes (vivaLogin, vivaRequireAuth, vivaMigrarLocalParaNuvem...)
// para o que a main já faz, para o app.js e o console usarem.
//
// Ordem dos scripts no index.html (final do <body>):
//   CDN do Supabase, supabase-config.js, supabase.js, auth.js,
//   supabase-sync.js, auth-ui.js, módulos, app.js (por último).

// Marcador para testar no console: digite window.__vivaSupabaseLoaded
// Se der true, este arquivo carregou. Se der undefined, ele não chegou na página.
window.__vivaSupabaseLoaded = true;

function vivaNeedClient() {
  if (!window.vivaSupabase) throw new Error("Supabase não está pronto: confira se o CDN carregou e se o supabase-config.js está antes do supabase.js no index.html.");
  return window.vivaSupabase;
}

function vivaReadLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch (e) { return fallback; }
}

// ---------- Login (usa o cliente criado por supabase-config.js) ----------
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
  if (window.vivaSupabase) await window.vivaSupabase.auth.signOut();
  location.reload();
}

async function vivaCurrentUser() {
  if (!window.vivaSupabase) return null;
  const { data } = await window.vivaSupabase.auth.getUser();
  return data.user || null;
}

// Esconde o app até logar. Na main a tela de login é a #viva-login, criada
// pelo auth-ui.js, e o app é o .app-shell (o auth-ui.js também os controla;
// aqui só garantimos que nada do app apareça sem sessão).
// Se a tela de login ainda não foi criada (app.js roda antes do
// DOMContentLoaded), só escondemos o app — o auth-ui.js mostra a tela.
async function vivaRequireAuth() {
  const loginScreen = document.querySelector("#viva-login") || document.querySelector("#loginScreen");
  const app = document.querySelector(".app-shell") || document.querySelector("#app");
  let user = null;
  try {
    user = await vivaCurrentUser();
  } catch (e) {
    console.error("VIVA: não foi possível verificar a sessão.", e);
  }
  if (!user) {
    if (loginScreen) loginScreen.style.display = "flex";
    if (app) app.style.display = "none";
    return null;
  }
  if (loginScreen) loginScreen.style.display = "none";
  if (app) app.style.display = "";
  return user;
}

// ---------- Backup em nuvem (usa o VivaSync da main) ----------
// Agenda, financeiro do escritório e financeiro pessoal — e todos os outros
// módulos — são sincronizados pelo VivaSync.sincronizar(), que compara o
// localStorage com a tabela viva_sync_data e envia/recebe o que mudou.
// Chamar isso depois de cada save deixa o backup acontecer ao salvar,
// e não só ao entrar no app.
let vivaSyncTimer = null;
function vivaAgendarSyncNuvem() {
  if (vivaSyncTimer) clearTimeout(vivaSyncTimer);
  vivaSyncTimer = setTimeout(async () => {
    vivaSyncTimer = null;
    try {
      const user = await vivaCurrentUser();
      if (!user) return; // sem login não há para onde sincronizar
      if (typeof window.VivaSync === "undefined" || typeof window.VivaSync.sincronizar !== "function") return;
      await window.VivaSync.sincronizar();
    } catch (e) {
      // A nuvem falhou: a cópia local foi mantida, nada se perde.
      console.error("VIVA: sincronização com a nuvem falhou. A cópia local foi mantida.", e);
    }
  }, 1500);
}

// ---------- Migração do que já está no navegador ----------
// Na main, migrar = primeira sincronização: o VivaSync envia para a nuvem
// as chaves locais que a nuvem ainda não tem (viva_agenda_v1,
// viva_office_finance_v1, viva_personal_finance_v1 e as dos outros módulos)
// e recebe as que só existem na nuvem. Rodar de novo não duplica nada.
// O app.js chama esta função 1 vez após o login (e marca
// viva_migrado_nuvem_v1). Também pode rodar manualmente no console:
//   await vivaMigrarLocalParaNuvem()
async function vivaMigrarLocalParaNuvem() {
  const user = await vivaCurrentUser();
  if (!user) throw new Error("Faça login antes de migrar.");
  if (typeof window.VivaSync === "undefined" || typeof window.VivaSync.sincronizar !== "function") {
    throw new Error("Sincronização (supabase-sync.js) não carregou.");
  }
  const resultado = await window.VivaSync.sincronizar();
  const enviados = resultado.enviados || [];
  const recebidos = resultado.recebidos || [];
  const counts = { agenda: 0, office: 0, personal: 0, accounts: 0 };
  // Contagem por área: quantos itens locais havia nas chaves enviadas.
  // As contas pessoais vivem dentro de viva_personal_finance_v1.
  if (enviados.includes("viva_agenda_v1")) counts.agenda = vivaReadLocal("viva_agenda_v1", []).length;
  if (enviados.includes("viva_office_finance_v1")) counts.office = (vivaReadLocal("viva_office_finance_v1", { transactions: [] }).transactions || []).length;
  if (enviados.includes("viva_personal_finance_v1")) {
    const pf = vivaReadLocal("viva_personal_finance_v1", { accounts: [], transactions: [] });
    counts.personal = (pf.transactions || []).length;
    counts.accounts = (pf.accounts || []).length;
  }
  return { ...counts, enviados, recebidos, conflitos: resultado.conflitos || [], sincronizado: resultado.sincronizado };
}

window.vivaLogin = vivaLogin;
window.vivaSignup = vivaSignup;
window.vivaLogout = vivaLogout;
window.vivaCurrentUser = vivaCurrentUser;
window.vivaRequireAuth = vivaRequireAuth;
window.vivaAgendarSyncNuvem = vivaAgendarSyncNuvem;
window.vivaMigrarLocalParaNuvem = vivaMigrarLocalParaNuvem;
