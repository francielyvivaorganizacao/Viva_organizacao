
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

  const mensagem = document.querySelector("#loginMensagem");
  const botao = document.querySelector("#loginButton");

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
        return;
      }

      if (resultado.recebidos.length > 0) {
        mensagem.textContent = "Dados atualizados. Abrindo o VIVA...";
        window.location.reload();
        return;
      }

      tela.remove();
      app.style.display = "";

    } catch (erro) {
      console.error("Erro na preparação do VIVA:", erro);

      mensagem.textContent =
        "Não foi possível conferir os dados. " +
        "Sua área permanece protegida. Tente novamente.";
      botao.textContent = "Tentar novamente";
      botao.disabled = false;
    }
  }

  try {
    const sessao = await window.VivaAuth.verificarSessao();

    if (sessao) {
      await prepararAcesso();
    }
  } catch (erro) {
    mensagem.textContent =
      "Não foi possível verificar o acesso. Atualize a página.";
  }

  document.querySelector("#loginForm").addEventListener(
    "submit",
    async (evento) => {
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
    }
  );
});
