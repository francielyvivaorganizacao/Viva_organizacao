
window.VivaAuth = {
  async entrar(email, senha) {
    const { data, error } =
      await window.vivaSupabase.auth.signInWithPassword({
        email,
        password: senha
      });

    if (error) throw error;
    return data;
  },

  async criarConta(email, senha) {
    const { data, error } =
      await window.vivaSupabase.auth.signUp({
        email,
        password: senha
      });

    if (error) throw error;
    return data;
  },

  async sair() {
    const { error } = await window.vivaSupabase.auth.signOut();
    if (error) throw error;
  },

  async verificarSessao() {
    const { data, error } =
      await window.vivaSupabase.auth.getSession();

    if (error) throw error;
    return data.session;
  }
};
