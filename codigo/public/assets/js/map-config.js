/* Provedor e categorias centralizados; preserve atribuição e política de referência. */
window.InfraMapConfig = {
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileOptions: {
    maxZoom: 19,
    referrerPolicy: 'strict-origin-when-cross-origin',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    updateWhenIdle: true,
    keepBuffer: 1,
  },
  categories: {
    ciclovias: { name: 'Ciclovias', color: '#26734d', icon: 'bicycle' },
    estacoesBikeBH: { name: 'Estações Bike BH', color: '#286da8', icon: 'bicycle' },
    pontosInteresse: { name: 'Pontos turísticos', color: '#bf4b34', icon: 'landmark' },
    quadrasBH: { name: 'Quadras esportivas', color: '#8056a2', icon: 'basketball' },
    pistasSkateBH: { name: 'Pistas de skate', color: '#b76311', icon: 'person-skating' },
    espacos: { name: 'Espaços cadastrados', color: '#183c34', icon: 'tree' },
  },
};
