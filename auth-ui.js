// VIVA — tela de login (MAIN, corrigida)
// Corrige o erro visto no site no ar:
//   "auth-ui.js:86 Cannot read properties of null (reading 'addEventListener')"
// Causa exata, confirmada lendo o arquivo da main: quando a sessão já
// existia e não havia nada para sincronizar, prepararAcesso() fazia
// tela.remove() e, logo depois, o código tentava dar addEventListener no
// #loginForm que já tinha saído do DOM — null -> TypeError.
// Aqui: (1) a tela de login NUNCA é removida, só some e aparece
// (style.display); (2) o listener do formulário é ligado logo depois de
// a tela ser criada, ANTES de qualquer verificação de sessão, e só se o
// elemento existir (helper on()); (3) se a sincronização falhar (ex.:
// tabela viva_sync_data ainda não criada), a usuária não fica presa na
// tela de login: aparece "Entrar sem sincronizar" e o botão vira
// "Tentar novamente" (tenta a sincronização de novo, sem relogar).
// Também adiciona: botão "Criar conta" (VivaAuth.criarConta) e botão
// "Sair" no topbar (#logoutBtn, no index.html).
//
// Ordem dos scripts no index.html (final do <body>):
//   módulos, CDN do Supabase, supabase-config.js, supabase.js, auth.js,
//   supabase-sync.js, auth-ui.js, app.js (por último).

document.addEventListener("DOMContentLoaded", async () => {
  const app = document.querySelector(".app-shell");
  if (!app) return;

  // Liga um evento só se o elemento existir. Sem isso, um id errado ou um
  // script carregado antes do DOM quebra o arquivo inteiro com TypeError.
  function on(id, event, fn) {
    const el = document.getElementById(id);
    if (!el) {
      console.warn("VIVA: elemento #" + id + " não encontrado; evento '" + event + "' não ligado.");
      return false;
    }
    el.addEventListener(event, fn);
    return true;
  }

  function mostrarApp() {
    const tela = document.querySelector("#viva-login");
    if (tela) tela.style.display = "none";
    app.style.display = "";
  }

  function mostrarLogin() {
    const tela = document.querySelector("#viva-login");
    if (tela) tela.style.display = "flex";
    app.style.display = "none";
  }

  app.style.display = "none";

  const tela = document.createElement("div");
  tela.id = "viva-login";

  tela.innerHTML = `
    <div class="login-card">
      <div class="login-logo">VIVA</div>
      <h1>Bem-vinda ao VIVA</h1>
      <p>Entre com seu e-mail e senha para acessar seu espaço.</p>

      <form id="loginForm">
        <label for="loginEmail">E-mail</label>
        <input id="loginEmail" type="email" required
          placeholder="Seu e-mail">

        <label for="loginSenha">Senha</label>
        <input id="loginSenha" type="password" required
          placeholder="Sua senha">

        <button type="submit" id="loginButton">Entrar</button>
        <button type="button" id="signupButton" class="secondary-btn" style="width:100%;margin-top:8px">Criar conta</button>
        <button type="button" id="entrarSemSync" class="secondary-btn" style="width:100%;margin-top:8px;display:none">Entrar sem sincronizar</button>
        <p id="loginMensagem" role="alert"></p>
      </form>
    </div>
  `;

  document.body.appendChild(tela);

  const mensagem = document.querySelector("#loginMensagem");
  const botao = document.querySelector("#loginButton");
  const entrarSemSyncBtn = document.querySelector("#entrarSemSync");

  // Se o Supabase não carregou (CDN fora ou config ausente), avisa na tela
  // em vez de quebrar com erro no console.
  if (typeof window.VivaAuth === "undefined" || typeof window.VivaSync === "undefined") {
    mensagem.textContent =
      "Não foi possível carregar o login. Confira a conexão e atualize a página.";
    console.error("VIVA: VivaAuth ou VivaSync não carregaram. Confira a ordem dos scripts no index.html.");
  }

  async function prepararAcesso() {
    botao.disabled = true;
    botao.textContent = "Verificando dados...";
    mensagem.textContent = "Aguarde, estamos conferindo seus dados.";

    try {
      const resultado = await window.VivaSync.sincronizar();

      if (resultado.conflitos.length > 0) {
        mensagem.textContent =
          "Encontramos dados diferentes entre este aparelho e a nuvem. " +
          "Por segurança, não liberamos a sincronização automática. " +
          "Seus dados não foram alterados.";
        botao.textContent = "Tentar novamente";
        botao.disabled = false;
        botao.type = "button";
        botao.onclick = () => { botao.type = "submit"; botao.onclick = null; prepararAcesso(); };
        entrarSemSyncBtn.style.display = "";
        return;
      }

      if (resultado.recebidos.length > 0) {
        mensagem.textContent = "Dados atualizados. Abrindo o VIVA...";
        window.location.reload();
        return;
      }

      // A tela some, mas NÃO é removida do DOM — é ela que o formulário
      // usa, e removê-la quebrava o listener (o erro da linha 86).
      mostrarApp();

    } catch (erro) {
      console.error("Erro na preparação do VIVA:", erro);

      mensagem.textContent =
        "Não foi possível conferir os dados com a nuvem. " +
        "Seus dados neste aparelho não foram alterados — você pode entrar " +
        "mesmo assim, ou tentar sincronizar de novo.";
      botao.textContent = "Tentar novamente";
      botao.disabled = false;
      // "Tentar novamente" tenta só a sincronização, sem pedir login de novo
      // (a sessão já existe); "Entrar sem sincronizar" abre o app com os
      // dados locais, e a sincronização tenta de novo no próximo save/login.
      botao.type = "button";
      botao.onclick = () => { botao.type = "submit"; botao.onclick = null; prepararAcesso(); };
      entrarSemSyncBtn.style.display = "";
    }
  }

  // Listener do formulário ligado AGORA, logo depois de a tela ser criada
  // e antes de qualquer verificação de sessão — nunca depois de esconder
  // ou remover a tela. O helper on() garante que não quebra se o
  // formulário não existir.
  on("loginForm", "submit", async (evento) => {
    evento.preventDefault();

    const email = document.querySelector("#loginEmail").value.trim();
    const senha = document.querySelector("#loginSenha").value;

    botao.disabled = true;
    botao.textContent = "Entrando...";
    mensagem.textContent = "";

    try {
      await window.VivaAuth.entrar(email, senha);
      await prepararAcesso();

    } catch (erro) {
      console.error("Erro no login:", erro);
      mensagem.textContent =
        "E-mail ou senha incorretos. Confira e tente novamente.";
      botao.disabled = false;
      botao.textContent = "Entrar";
    }
  });

  on("signupButton", "click", async () => {
    const email = document.querySelector("#loginEmail").value.trim();
    const senha = document.querySelector("#loginSenha").value;
    if (!email || !senha) {
      mensagem.textContent = "Informe e-mail e senha para criar a conta.";
      return;
    }
    botao.disabled = true;
    mensagem.textContent = "Criando sua conta...";
    try {
      await window.VivaAuth.criarConta(email, senha);
      mensagem.textContent = "Conta criada. Se pedir confirmação por e-mail, confirme e depois entre com e-mail e senha.";
      botao.disabled = false;
    } catch (erro) {
      console.error("Erro ao criar conta:", erro);
      mensagem.textContent = "Não foi possível criar a conta: " + (erro && erro.message ? erro.message : "tente novamente.");
      botao.disabled = false;
    }
  });

  on("entrarSemSync", "click", () => {
    mostrarApp();
  });

  on("logoutBtn", "click", async () => {
    try {
      await window.VivaAuth.sair();
    } catch (erro) {
      console.error("Erro ao sair:", erro);
    }
    window.location.reload();
  });

  try {
    const sessao = await window.VivaAuth.verificarSessao();

    if (sessao) {
      await prepararAcesso();
    }
  } catch (erro) {
    mensagem.textContent =
      "Não foi possível verificar o acesso. Atualize a página.";
  }
});
