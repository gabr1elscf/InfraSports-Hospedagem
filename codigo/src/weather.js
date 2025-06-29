// Cache por instância evita uma consulta externa a cada acesso aos detalhes.
module.exports = function weatherService() {
  let cached;
  let pending;
  return async function weather() {
    if (cached && cached.expires > Date.now()) return cached.data;
    if (pending) return pending;
    pending = (async () => {
      const response = await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=-19.9167&longitude=-43.9345&current=temperature_2m,weather_code&timezone=America%2FSao_Paulo',
        { signal: AbortSignal.timeout(6000) },
      );
      if (!response.ok) throw new Error('Serviço de clima indisponível.');
      const body = await response.json();
      if (!Number.isFinite(body.current?.temperature_2m))
        throw new Error('Resposta de clima inválida.');
      const code = body.current.weather_code;
      const condicao =
        code === 0
          ? 'Céu limpo'
          : code <= 3
            ? 'Parcialmente nublado ou nublado'
            : code <= 48
              ? 'Neblina'
              : code <= 67
                ? 'Chuva ou garoa'
                : code <= 77
                  ? 'Neve'
                  : code <= 82
                    ? 'Pancadas de chuva'
                    : code <= 86
                      ? 'Pancadas de neve'
                      : 'Trovoadas';
      const data = { temperatura: body.current.temperature_2m, condicao, fonte: 'Open-Meteo' };
      cached = { data, expires: Date.now() + 10 * 60000 };
      return data;
    })();
    try {
      return await pending;
    } finally {
      pending = null;
    }
  };
};
