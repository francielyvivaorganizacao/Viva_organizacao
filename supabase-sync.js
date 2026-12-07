
window.VivaSync = (() => {
  const TABLE = "viva_sync_data";
  const BASELINE_KEY = "viva_sync_baseline_v1";

  const DATA_KEYS = [
    "viva_agenda_v1",
    "viva_personal_finance_v1",
    "viva_office_finance_v1",
    "viva_clients_v1",
    "viva_contracts_v1",
    "viva_charges_v1",
    "viva_fiscal_v1",
    "viva_studies_v1",
    "viva_casa_familia_v1",
    "viva_goals_personal_v1",
    "viva_goals_professional_v1",
    "viva_marketing_instagram_v1",
    "viva_habits_v1"
  ];

  function normalizar(valor) {
    if (Array.isArray(valor)) {
      return valor.map(normalizar);
    }

    if (valor && typeof valor === "object") {
      return Object.keys(valor).sort().reduce((obj, chave) => {
        obj[chave] = normalizar(valor[chave]);
        return obj;
      }, {});
    }

    return valor;
  }

  function serializar(valor) {
    return JSON.stringify(normalizar(valor));
  }

  function lerLocal(chave) {
    const valor = localStorage.getItem(chave);

    if (valor === null) {
      return { existe: false, valor: null, assinatura: null };
    }

    const dados = JSON.parse(valor);

    return {
      existe: true,
      valor: dados,
      assinatura: serializar(dados)
    };
  }

  function lerBase() {
    return JSON.parse(localStorage.getItem(BASELINE_KEY) || "{}");
  }

  function igual(a, b) {
    return a === b;
  }

  async function gravar(chave, userId, valor) {
    const { error } = await window.vivaSupabase
      .from(TABLE)
      .upsert({
        user_id: userId,
        data_key: chave,
        data: valor,
        updated_at: new Date().toISOString()
      }, {
        onConflict: "user_id,data_key"
      });

    if (error) throw error;
  }

  async function remover(chave, userId) {
    const { error } = await window.vivaSupabase
      .from(TABLE)
      .delete()
      .eq("user_id", userId)
      .eq("data_key", chave);

    if (error) throw error;
  }

  // Guarda: se uma sincronização já está rodando (ex.: o app.js migra e o
  // auth-ui.js prepara o acesso ao mesmo tempo), a segunda espera a
  // primeira em vez de rodar em paralelo e disputar a mesma base.
  let sincronizacaoEmAndamento = null;
  async function sincronizar() {
    if (sincronizacaoEmAndamento) return sincronizacaoEmAndamento;
    sincronizacaoEmAndamento = sincronizarInterno();
    try {
      return await sincronizacaoEmAndamento;
    } finally {
      sincronizacaoEmAndamento = null;
    }
  }

  async function sincronizarInterno() {
    const { data: userData, error: userError } =
      await window.vivaSupabase.auth.getUser();

    if (userError) throw userError;
    if (!userData.user) throw new Error("Faça login no VIVA.");

    const userId = userData.user.id;

    const { data: remotos, error } = await window.vivaSupabase
      .from(TABLE)
      .select("data_key, data")
      .eq("user_id", userId);

    if (error) throw error;

    const nuvem = new Map(
      (remotos || []).map(item => [item.data_key, item.data])
    );

    const base = lerBase();
    const plano = [];
    const conflitos = [];

    // PRIMEIRA PASSAGEM:
    // Analisa todos os dados sem alterar nada.

    for (const chave of DATA_KEYS) {
      const local = lerLocal(chave);
      const remotoExiste = nuvem.has(chave);
      const remotoValor = remotoExiste ? nuvem.get(chave) : null;
      const remotoAssinatura = remotoExiste
        ? serializar(remotoValor)
        : null;

      const localAssinatura = local.assinatura;
      const baseExiste = Object.prototype.hasOwnProperty.call(base, chave);

      let acao = "nenhuma";

      if (!baseExiste) {
        if (localAssinatura === remotoAssinatura) {
          acao = "nenhuma";
        } else if (!local.existe && remotoExiste) {
          acao = "receber";
        } else if (local.existe && !remotoExiste) {
          acao = "enviar";
        } else {
          conflitos.push(chave);
        }
      } else {
        const anterior = base[chave];

        if (igual(localAssinatura, remotoAssinatura)) {
          acao = "nenhuma";
        } else if (igual(localAssinatura, anterior)) {
          acao = "receber";
        } else if (igual(remotoAssinatura, anterior)) {
          acao = local.existe ? "enviar" : "excluir";
        } else {
          conflitos.push(chave);
        }
      }

      plano.push({
        chave,
        acao,
        local,
        remotoExiste,
        remotoValor,
        remotoAssinatura
      });
    }

    // Se houver conflito, não altera nenhum dado.

    if (conflitos.length > 0) {
      return {
        enviados: [],
        recebidos: [],
        conflitos,
        sincronizado: false
      };
    }

    // SEGUNDA PASSAGEM:
    // Só executa depois de analisar todas as chaves.

    const enviados = [];
    const recebidos = [];
    const novaBase = { ...base };

    // Primeiro, executa as alterações na nuvem.

    for (const item of plano) {
      if (item.acao === "enviar") {
        await gravar(item.chave, userId, item.local.valor);
        enviados.push(item.chave);
      }

      if (item.acao === "excluir") {
        await remover(item.chave, userId);
        enviados.push(item.chave);
      }
    }

    // Depois, aplica os dados recebidos no computador.

    for (const item of plano) {
      if (item.acao === "receber") {
        if (item.remotoExiste) {
          localStorage.setItem(
            item.chave,
            JSON.stringify(item.remotoValor)
          );
        } else {
          localStorage.removeItem(item.chave);
        }

        recebidos.push(item.chave);
      }
    }

    // Atualiza a referência somente após concluir as operações.

    for (const chave of DATA_KEYS) {
      const local = lerLocal(chave);
      novaBase[chave] = local.assinatura;
    }

    localStorage.setItem(BASELINE_KEY, JSON.stringify(novaBase));

    return {
      enviados,
      recebidos,
      conflitos: [],
      sincronizado: true
    };
  }

  return { sincronizar };
})();

