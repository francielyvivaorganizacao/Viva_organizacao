
document.addEventListener("DOMContentLoaded", async () => {
  const app = document.querySelector(".app-shell");

  if (!app) return;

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
        <p id="loginMensagem" role="alert"></p>
      </form>
    </div>
  `;

  document.body.appendChild(tela);

  const liberarAcesso = () => {
    tela.remove();
    app.style.display = "";
  };

  try {
    const sessao = await window.VivaAuth.verificarSessao();
    if (sessao) liberarAcesso();
  } catch (erro) {
    document.querySelector("#loginMensagem").textContent =
      "Não foi possível verificar o acesso. Atualize a página.";
  }

  document.querySelector("#loginForm").addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const email = document.querySelector("#loginEmail").value.trim();
    const senha = document.querySelector("#loginSenha").value;
    const mensagem = document.querySelector("#loginMensagem");
    const botao = document.querySelector("#loginButton");

    botao.disabled = true;
    botao.textContent = "Entrando...";
    mensagem.textContent = "";

    try {
      await window.VivaAuth.entrar(email, senha);
      liberarAcesso();
    } catch (erro) {
      mensagem.textContent = "E-mail ou senha incorretos. Confira e tente novamente.";
    } finally {
      botao.disabled = false;
      botao.textContent = "Entrar";
    }
  });
});
