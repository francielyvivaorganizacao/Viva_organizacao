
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

  function comparar(valor) {
    return valor === null ? null : JSON.stringify(normalizar(valor));
  }

  function lerLocal(chave) {
    const valor = localStorage.getItem(chave);
    return valor === null ? null : JSON.parse(valor);
  }

  function lerBase() {
    return JSON.parse(localStorage.getItem(BASELINE_KEY) || "{}");
  }

  async function sincronizar() {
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
    const conflitos = [];
    const enviados = [];
    const recebidos = [];

    for (const chave of DATA_KEYS) {
      const local = lerLocal(chave);
      const remoto = nuvem.has(chave) ? nuvem.get(chave) : null;

      const localAtual = comparar(local);
      const remotoAtual = comparar(remoto);

      if (!Object.prototype.hasOwnProperty.call(base, chave)) {
        if (localAtual === null && remotoAtual !== null) {
          localStorage.setItem(chave, JSON.stringify(remoto));
          base[chave] = remotoAtual;
          recebidos.push(chave);
        } else if (localAtual !== null && remotoAtual === null) {
          await gravar(chave, userId, local);
          base[chave] = localAtual;
          enviados.push(chave);
        } else if (localAtual !== remotoAtual) {
          conflitos.push(chave);
        } else {
          base[chave] = localAtual;
        }

        continue;
      }

      const anterior = base[chave];

      if (localAtual === remotoAtual) {
        base[chave] = localAtual;
      } else if (localAtual === anterior) {
        if (remotoAtual === null) {
          localStorage.removeItem(chave);
        } else {
          localStorage.setItem(chave, JSON.stringify(remoto));
        }

        base[chave] = remotoAtual;
        recebidos.push(chave);
      } else if (remotoAtual === anterior) {
        if (local === null) {
          await remover(chave, userId);
        } else {
          await gravar(chave, userId, local);
        }

        base[chave] = localAtual;
        enviados.push(chave);
      } else {
        conflitos.push(chave);
      }
    }

    localStorage.setItem(BASELINE_KEY, JSON.stringify(base));

    return { enviados, recebidos, conflitos };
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

  return { sincronizar };
})();
