// VIVA — tela de login (auth-ui.js)
// Arquivo novo do branch Desenvolvimento/modulo-clientes-financeiro.
// Liga o formulário #loginForm (no index.html) ao Supabase Auth via supabase.js.
//
// Corrige o erro visto no site no ar:
//   "auth-ui.js:86 Cannot read properties of null (reading 'addEventListener')"
// Na versão do site no ar, o código removia a tela de login (tela.remove())
// quando a sessão já existia e, logo depois, tentava dar addEventListener no
// formulário que já não estava mais no DOM — #loginForm voltava null.
// Aqui: (1) a tela de login fica no index.html e só muda de visível/invisível,
// nunca é removida; (2) todo acesso a elemento passa pelo helper `on()`, que
// só chama addEventListener se o elemento existir; (3) os listeners são
// ligados antes de qualquer remoção/mudança de tela.
//
// Ordem dos scripts no index.html (final do <body>):
//   CDN do Supabase, supabase.js, auth-ui.js, módulos, app.js
(function () {
  // Liga um evento só se o elemento existir. Sem isso, um id errado ou um
  // script carregado antes do DOM quebra o arquivo inteiro com TypeError.
  function on(id, event, fn) {
    const el = document.getElementById(id);
    if (!el) {
      console.warn("VIVA: elemento #" + id + " não encontrado no index.html; evento '" + event + "' não ligado.");
      return false;
    }
    el.addEventListener(event, fn);
    return true;
  }

  function showError(msg) {
    const el = document.getElementById("loginError");
    if (el) el.textContent = msg;
  }

  function setLoading(loading) {
    const btn = document.getElementById("loginSubmit");
    if (btn) {
      btn.disabled = loading;
      btn.textContent = loading ? "Entrando..." : "Entrar";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    // Se o supabase.js não carregou, não adianta tentar logar: avisa na tela.
    if (typeof window.vivaLogin !== "function" || typeof window.vivaRequireAuth !== "function") {
      showError("O arquivo supabase.js não carregou. Confira a ordem dos scripts no index.html (CDN, supabase.js, auth-ui.js, app.js) e se a chave anon foi colada no supabase.js.");
      return;
    }

    on("loginForm", "submit", async function (e) {
      e.preventDefault();
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;
      if (!email || !password) { showError("Informe e-mail e senha."); return; }
      setLoading(true);
      showError("");
      try {
        await window.vivaLogin(email, password);
        location.reload();
      } catch (err) {
        console.error("VIVA: erro no login.", err);
        showError(err && err.message && err.message.indexOf("Supabase") === 0 ? err.message : "E-mail ou senha incorretos. Confira e tente novamente.");
        setLoading(false);
      }
    });

    on("signupBtn", "click", async function () {
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;
      if (!email || !password) { showError("Informe e-mail e senha para criar a conta."); return; }
      showError("");
      try {
        const user = await window.vivaSignup(email, password);
        if (user) {
          showError("Conta criada. Se pedir confirmação por e-mail, confirme e depois entre com e-mail e senha.");
          location.reload();
        } else {
          showError("Conta criada. Confira seu e-mail para confirmar e depois entre com e-mail e senha.");
        }
      } catch (err) {
        console.error("VIVA: erro ao criar conta.", err);
        showError("Não foi possível criar a conta: " + (err && err.message ? err.message : "tente novamente."));
      }
    });

    on("logoutBtn", "click", async function () {
      try {
        await window.vivaLogout();
      } catch (err) {
        console.error("VIVA: erro ao sair.", err);
        location.reload();
      }
    });
  });
})();
