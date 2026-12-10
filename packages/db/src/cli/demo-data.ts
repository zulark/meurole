// Catálogo de demonstração: empresas, locais e eventos fictícios, para testar o site como comprador.
// Datas são relativas ao dia da carga (dayOffset), então os eventos estão sempre no futuro.

export type DemoCategory =
  | 'show'
  | 'festa'
  | 'festival'
  | 'teatro'
  | 'stand_up'
  | 'esporte'
  | 'gastronomia'
  | 'infantil'
  | 'congresso'
  | 'outros';

export interface DemoLot {
  name: string;
  priceCents: number;
  quantity: number;
  // Fração já vendida (0 a 1); 1 = lote esgotado.
  soldRatio: number;
}

export interface DemoTicketType {
  name: string;
  description?: string;
  halfPrice?: boolean;
  maxPerOrder?: number;
  lots: DemoLot[];
}

export interface DemoVenue {
  name: string;
  address: string;
  city: string;
  state: string;
}

export interface DemoEvent {
  key: string;
  organization: string;
  title: string;
  tagline: string;
  description: string;
  category: DemoCategory;
  venue: DemoVenue;
  sessions: { dayOffset: number; time: string; durationHours: number }[];
  minimumAge?: number;
  nominal?: boolean;
  maxTicketsPerCpf?: number;
  serviceFeeBasisPoints?: number;
  refundDeadlineHours?: number | null;
  ticketTypes: DemoTicketType[];
}

export const demoOrganizations = [
  { key: 'araucaria', name: 'Araucária Produções' },
  { key: 'neblina', name: 'Coletivo Neblina' },
  { key: 'lumiere', name: 'Cia. Vila Lumière' },
  { key: 'riso', name: 'Liga do Riso' },
  { key: 'mesa', name: 'Mesa Comprida' },
  { key: 'pinhao', name: 'Pinhão Eventos' },
] as const;

const venues = {
  espacoAraucaria: {
    name: 'Espaço Araucária',
    address: 'Av. Sete de Setembro, 4200 · Batel',
    city: 'Curitiba',
    state: 'PR',
  },
  galpaoReboucas: {
    name: 'Galpão Rebouças',
    address: 'Rua Eng. Rebouças, 1800 · Rebouças',
    city: 'Curitiba',
    state: 'PR',
  },
  clubeNeblina: {
    name: 'Clube Neblina',
    address: 'Rua São Francisco, 310 · São Francisco',
    city: 'Curitiba',
    state: 'PR',
  },
  teatroLumiere: {
    name: 'Teatro Vila Lumière',
    address: 'Rua XV de Novembro, 950 · Centro',
    city: 'Curitiba',
    state: 'PR',
  },
  casaCortina: {
    name: 'Casa Cortina',
    address: 'Rua Des. Motta, 1500 · Mercês',
    city: 'Curitiba',
    state: 'PR',
  },
  terracoAltoGloria: {
    name: 'Terraço Alto da Glória',
    address: 'Rua Mauá, 820 · Alto da Glória',
    city: 'Curitiba',
    state: 'PR',
  },
  parqueSulAberto: {
    name: 'Arena Parque Sul',
    address: 'Av. Winston Churchill, 2600 · Pinheirinho',
    city: 'Curitiba',
    state: 'PR',
  },
  centroEventosJuveve: {
    name: 'Centro de Convenções Juvevê',
    address: 'Rua Holanda, 600 · Juvevê',
    city: 'Curitiba',
    state: 'PR',
  },
  armazemLondrina: {
    name: 'Armazém Café Norte',
    address: 'Av. Higienópolis, 1100 · Centro',
    city: 'Londrina',
    state: 'PR',
  },
  estacaoPontaGrossa: {
    name: 'Estação dos Campos',
    address: 'Rua Balduíno Taques, 400 · Centro',
    city: 'Ponta Grossa',
    state: 'PR',
  },
  deckFloripa: {
    name: 'Deck Lagoa',
    address: 'Av. das Rendeiras, 1500 · Lagoa da Conceição',
    city: 'Florianópolis',
    state: 'SC',
  },
  galpaoJoinville: {
    name: 'Galpão da Ferrovia',
    address: 'Rua Dona Francisca, 900 · Centro',
    city: 'Joinville',
    state: 'SC',
  },
} satisfies Record<string, DemoVenue>;

const reais = (value: number) => Math.round(value * 100);

export const demoEvents: DemoEvent[] = [
  {
    key: 'viola-caipira',
    organization: 'araucaria',
    title: 'Noite de Viola Caipira',
    tagline: 'Modas de raiz, causos e café de fogão a lenha',
    description:
      'Três violeiros dividem o palco numa noite de modas antigas e composições novas, com causos entre uma música e outra.\n\nCafé e pinhão cozido na entrada, enquanto durar.',
    category: 'show',
    venue: venues.espacoAraucaria,
    sessions: [{ dayOffset: 3, time: '20:30', durationHours: 3 }],
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [
          { name: '1º lote', priceCents: reais(60), quantity: 120, soldRatio: 1 },
          { name: '2º lote', priceCents: reais(80), quantity: 180, soldRatio: 0.35 },
        ],
      },
    ],
  },
  {
    key: 'banda-sinaleira',
    organization: 'araucaria',
    title: 'Banda Sinaleira',
    tagline: 'Turnê Estrada Molhada',
    description:
      'A banda curitibana apresenta o disco novo na íntegra e os sucessos dos dois primeiros álbuns.\n\nAbertura com artistas convidados às 20h.',
    category: 'show',
    venue: venues.galpaoReboucas,
    sessions: [{ dayOffset: 10, time: '21:00', durationHours: 3 }],
    minimumAge: 16,
    ticketTypes: [
      {
        name: 'Pista',
        halfPrice: true,
        lots: [
          { name: '1º lote', priceCents: reais(90), quantity: 400, soldRatio: 1 },
          { name: '2º lote', priceCents: reais(110), quantity: 600, soldRatio: 0.82 },
        ],
      },
      {
        name: 'Pista Premium',
        description: 'Área em frente ao palco e bar exclusivo.',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(180), quantity: 150, soldRatio: 0.9 }],
      },
    ],
  },
  {
    key: 'orquestra-de-bolso',
    organization: 'araucaria',
    title: 'Orquestra de Bolso',
    tagline: 'Trilhas de cinema em formação de câmara',
    description:
      'Doze músicos tocam temas de filmes clássicos e recentes, com projeções no fundo do palco.\n\nSessão da tarde com classificação livre.',
    category: 'show',
    venue: venues.teatroLumiere,
    sessions: [
      { dayOffset: 17, time: '17:00', durationHours: 2 },
      { dayOffset: 17, time: '20:30', durationHours: 2 },
    ],
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(70), quantity: 300, soldRatio: 0.55 }],
      },
      {
        name: 'Balcão',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(50), quantity: 120, soldRatio: 0.3 }],
      },
    ],
  },
  {
    key: 'samba-na-laje',
    organization: 'araucaria',
    title: 'Samba na Laje',
    tagline: 'Roda aberta de domingo à tarde',
    description:
      'Roda de samba com repertório de partido-alto e sambas-enredo, feijoada à venda e convidados surpresa.',
    category: 'show',
    venue: venues.terracoAltoGloria,
    sessions: [{ dayOffset: 5, time: '16:00', durationHours: 5 }],
    ticketTypes: [
      {
        name: 'Entrada',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(30), quantity: 250, soldRatio: 0.6 }],
      },
    ],
  },
  {
    key: 'rock-no-galpao',
    organization: 'araucaria',
    title: 'Rock no Galpão',
    tagline: 'Três bandas autorais, uma noite barulhenta',
    description:
      'Noite dedicada à cena independente: três bandas autorais de Curitiba e região, com feira de discos e camisetas.',
    category: 'show',
    venue: venues.galpaoReboucas,
    sessions: [{ dayOffset: 24, time: '20:00', durationHours: 4 }],
    minimumAge: 18,
    ticketTypes: [
      {
        name: 'Pista',
        halfPrice: true,
        lots: [
          { name: '1º lote', priceCents: reais(35), quantity: 200, soldRatio: 0.7 },
          { name: '2º lote', priceCents: reais(45), quantity: 200, soldRatio: 0 },
        ],
      },
    ],
  },
  {
    key: 'festival-serra-fria',
    organization: 'araucaria',
    title: 'Festival Serra Fria',
    tagline: 'Dois dias de música ao ar livre',
    description:
      'Doze atrações em dois palcos, praça de alimentação com produtores locais e área de descanso coberta.\n\nIngresso nominal: leve um documento com foto. Limite de 4 ingressos por CPF.',
    category: 'festival',
    venue: venues.parqueSulAberto,
    sessions: [
      { dayOffset: 38, time: '14:00', durationHours: 10 },
      { dayOffset: 39, time: '14:00', durationHours: 10 },
    ],
    nominal: true,
    maxTicketsPerCpf: 4,
    ticketTypes: [
      {
        name: 'Pista',
        halfPrice: true,
        maxPerOrder: 4,
        lots: [
          { name: '1º lote', priceCents: reais(150), quantity: 1000, soldRatio: 1 },
          { name: '2º lote', priceCents: reais(190), quantity: 1500, soldRatio: 0.64 },
          { name: '3º lote', priceCents: reais(230), quantity: 1500, soldRatio: 0 },
        ],
      },
      {
        name: 'Camarote',
        description: 'Open bar de água e refrigerante, banheiros exclusivos e vista elevada.',
        halfPrice: false,
        maxPerOrder: 4,
        lots: [{ name: 'Lote único', priceCents: reais(420), quantity: 300, soldRatio: 0.75 }],
      },
    ],
  },
  {
    key: 'feira-do-vinil',
    organization: 'araucaria',
    title: 'Feira do Vinil',
    tagline: 'Discos, toca-discos e DJs a tarde toda',
    description:
      'Mais de quarenta expositores de discos novos e usados, conserto de toca-discos e discotecagem só com vinil.\n\nEntrada gratuita: retire seu ingresso para garantir lugar.',
    category: 'festival',
    venue: venues.casaCortina,
    sessions: [{ dayOffset: 13, time: '11:00', durationHours: 8 }],
    serviceFeeBasisPoints: 0,
    ticketTypes: [
      {
        name: 'Entrada gratuita',
        halfPrice: false,
        maxPerOrder: 4,
        lots: [{ name: 'Lote único', priceCents: 0, quantity: 600, soldRatio: 0.4 }],
      },
    ],
  },
  {
    key: 'neblina-techno',
    organization: 'neblina',
    title: 'Neblina',
    tagline: 'Noite techno até o sol nascer',
    description:
      'Quatro DJs, sistema de som novo e fumaça na medida. Pista única, luz baixa.\n\nProibida a entrada de menores de 18 anos. Documento com foto obrigatório.',
    category: 'festa',
    venue: venues.clubeNeblina,
    sessions: [{ dayOffset: 2, time: '23:00', durationHours: 7 }],
    minimumAge: 18,
    ticketTypes: [
      {
        name: 'Pista',
        halfPrice: true,
        lots: [
          { name: '1º lote', priceCents: reais(50), quantity: 150, soldRatio: 1 },
          { name: '2º lote', priceCents: reais(70), quantity: 250, soldRatio: 1 },
        ],
      },
    ],
  },
  {
    key: 'baile-anos-2000',
    organization: 'neblina',
    title: 'Baile Anos 2000',
    tagline: 'Pop, emo e funk melody sem vergonha',
    description:
      'Só hits da década, telão com clipes e concurso de fantasia. Quem vier caracterizado ganha um drink.',
    category: 'festa',
    venue: venues.galpaoReboucas,
    sessions: [{ dayOffset: 9, time: '22:00', durationHours: 5 }],
    minimumAge: 18,
    ticketTypes: [
      {
        name: 'Pista',
        halfPrice: true,
        lots: [
          { name: '1º lote', priceCents: reais(40), quantity: 300, soldRatio: 1 },
          { name: '2º lote', priceCents: reais(55), quantity: 500, soldRatio: 0.48 },
        ],
      },
    ],
  },
  {
    key: 'festa-neon',
    organization: 'neblina',
    title: 'Festa Neon no Terraço',
    tagline: 'House, disco e vista para a cidade',
    description:
      'Pista ao ar livre com tinta neon e luz negra. Bar com drinks autorais e área coberta em caso de chuva.',
    category: 'festa',
    venue: venues.terracoAltoGloria,
    sessions: [{ dayOffset: 22, time: '22:00', durationHours: 6 }],
    minimumAge: 18,
    ticketTypes: [
      {
        name: 'Pista',
        halfPrice: true,
        lots: [{ name: '1º lote', priceCents: reais(60), quantity: 350, soldRatio: 0.25 }],
      },
      {
        name: 'Open bar',
        description: 'Cerveja, drinks da casa e água a noite toda.',
        halfPrice: false,
        lots: [{ name: 'Lote único', priceCents: reais(160), quantity: 120, soldRatio: 0.5 }],
      },
    ],
  },
  {
    key: 'forro-de-quinta',
    organization: 'neblina',
    title: 'Forró de Quinta',
    tagline: 'Trio pé de serra e aula para iniciantes',
    description:
      'Aula aberta de forró às 20h para quem nunca dançou, depois baile com trio ao vivo até a meia-noite.',
    category: 'festa',
    venue: venues.casaCortina,
    sessions: [{ dayOffset: 8, time: '20:00', durationHours: 4 }],
    ticketTypes: [
      {
        name: 'Entrada',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(25), quantity: 200, soldRatio: 0.45 }],
      },
    ],
  },
  {
    key: 'inventario-coisas-perdidas',
    organization: 'lumiere',
    title: 'O Inventário das Coisas Perdidas',
    tagline: 'Drama em um ato sobre memória e mudança',
    description:
      'Duas irmãs esvaziam a casa da família e encontram, em cada caixa, uma versão diferente da própria história.\n\nDuração de 80 minutos, sem intervalo.',
    category: 'teatro',
    venue: venues.teatroLumiere,
    sessions: [
      { dayOffset: 6, time: '20:00', durationHours: 1.5 },
      { dayOffset: 7, time: '20:00', durationHours: 1.5 },
      { dayOffset: 8, time: '18:00', durationHours: 1.5 },
    ],
    minimumAge: 14,
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(60), quantity: 180, soldRatio: 0.7 }],
      },
    ],
  },
  {
    key: 'hamlet-60',
    organization: 'lumiere',
    title: 'Hamlet em 60 Minutos',
    tagline: 'Shakespeare com três atores e muita pressa',
    description:
      'A tragédia inteira contada por três atores que trocam de personagem a cada cena. Comédia física para quem conhece e para quem nunca leu.',
    category: 'teatro',
    venue: venues.casaCortina,
    sessions: [
      { dayOffset: 15, time: '19:00', durationHours: 1 },
      { dayOffset: 15, time: '21:00', durationHours: 1 },
    ],
    minimumAge: 12,
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(50), quantity: 90, soldRatio: 0.85 }],
      },
    ],
  },
  {
    key: 'cozinha-da-vo',
    organization: 'lumiere',
    title: 'A Cozinha da Vó Lurdes',
    tagline: 'Comédia de família com cheiro de bolo',
    description:
      'Domingo de almoço, dez parentes e um segredo de receita que ninguém pode descobrir. Comédia para toda a família.',
    category: 'teatro',
    venue: venues.teatroLumiere,
    sessions: [{ dayOffset: 20, time: '17:00', durationHours: 1.5 }],
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(45), quantity: 300, soldRatio: 0.2 }],
      },
    ],
  },
  {
    key: 'riso-frouxo',
    organization: 'riso',
    title: 'Riso Frouxo',
    tagline: 'Cinco comediantes, quinze minutos cada',
    description:
      'Noite de stand-up com quatro nomes da cena local e um convidado de fora. Mesas próximas ao palco podem ser citadas no show.',
    category: 'stand_up',
    venue: venues.casaCortina,
    sessions: [{ dayOffset: 4, time: '21:00', durationHours: 2 }],
    minimumAge: 16,
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(40), quantity: 120, soldRatio: 0.92 }],
      },
    ],
  },
  {
    key: 'plateia-manda',
    organization: 'riso',
    title: 'Plateia Manda',
    tagline: 'Show de improviso com sugestões do público',
    description:
      'Nenhuma cena é ensaiada: o público sugere lugares, profissões e conflitos, e o elenco cria tudo na hora.',
    category: 'stand_up',
    venue: venues.teatroLumiere,
    sessions: [
      { dayOffset: 11, time: '20:00', durationHours: 1.5 },
      { dayOffset: 12, time: '20:00', durationHours: 1.5 },
    ],
    minimumAge: 12,
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(50), quantity: 200, soldRatio: 0.4 }],
      },
    ],
  },
  {
    key: 'comediantes-de-segunda',
    organization: 'riso',
    title: 'Comediantes de Segunda',
    tagline: 'Microfone aberto para quem está começando',
    description:
      'Noite de textos novos: comediantes testam piadas inéditas. Ingresso simbólico, com parte da renda para o elenco.',
    category: 'stand_up',
    venue: venues.clubeNeblina,
    sessions: [{ dayOffset: 27, time: '20:30', durationHours: 2 }],
    minimumAge: 16,
    serviceFeeBasisPoints: 500,
    ticketTypes: [
      {
        name: 'Entrada',
        halfPrice: false,
        lots: [{ name: 'Lote único', priceCents: reais(15), quantity: 80, soldRatio: 0.1 }],
      },
    ],
  },
  {
    key: 'rota-cervejas',
    organization: 'mesa',
    title: 'Rota das Cervejas Artesanais',
    tagline: 'Vinte cervejarias do Sul num só quintal',
    description:
      'Degustação livre com copo oficial incluso, food trucks e bandas acústicas.\n\nVenda de bebidas alcoólicas somente para maiores de 18 anos.',
    category: 'gastronomia',
    venue: venues.parqueSulAberto,
    sessions: [{ dayOffset: 16, time: '13:00', durationHours: 9 }],
    minimumAge: 18,
    ticketTypes: [
      {
        name: 'Degustação',
        description: 'Copo oficial e 10 fichas de degustação.',
        halfPrice: false,
        lots: [
          { name: '1º lote', priceCents: reais(70), quantity: 500, soldRatio: 1 },
          { name: '2º lote', priceCents: reais(90), quantity: 700, soldRatio: 0.58 },
        ],
      },
      {
        name: 'Motorista da vez',
        description: 'Entrada sem fichas, com refrigerante e água à vontade.',
        halfPrice: false,
        lots: [{ name: 'Lote único', priceCents: reais(30), quantity: 150, soldRatio: 0.3 }],
      },
    ],
  },
  {
    key: 'jantar-as-cegas',
    organization: 'mesa',
    title: 'Jantar às Cegas',
    tagline: 'Menu surpresa em sete tempos',
    description:
      'Você só descobre os pratos quando eles chegam à mesa. Sete tempos harmonizados, para no máximo quarenta pessoas.\n\nInforme restrições alimentares no e-mail de confirmação.',
    category: 'gastronomia',
    venue: venues.espacoAraucaria,
    sessions: [{ dayOffset: 12, time: '20:00', durationHours: 3 }],
    minimumAge: 18,
    ticketTypes: [
      {
        name: 'Lugar à mesa',
        halfPrice: false,
        maxPerOrder: 4,
        lots: [{ name: 'Lote único', priceCents: reais(320), quantity: 40, soldRatio: 0.9 }],
      },
    ],
  },
  {
    key: 'comida-de-rua',
    organization: 'mesa',
    title: 'Feira de Comida de Rua',
    tagline: 'Pastel, pierogi, acarajé e o que mais couber',
    description:
      'Trinta barracas de comida de rua de várias regiões do Brasil e do mundo. Entrada gratuita com retirada de ingresso.',
    category: 'gastronomia',
    venue: venues.casaCortina,
    sessions: [{ dayOffset: 19, time: '11:00', durationHours: 9 }],
    serviceFeeBasisPoints: 0,
    ticketTypes: [
      {
        name: 'Entrada gratuita',
        halfPrice: false,
        lots: [{ name: 'Lote único', priceCents: 0, quantity: 1000, soldRatio: 0.3 }],
      },
    ],
  },
  {
    key: 'circo-de-papel',
    organization: 'pinhao',
    title: 'Circo de Papel',
    tagline: 'Palhaços, malabares e bonecos gigantes',
    description:
      'Espetáculo de circo para crianças de todas as idades, com bonecos de papel machê de três metros.\n\nCrianças de até 2 anos não pagam (no colo).',
    category: 'infantil',
    venue: venues.teatroLumiere,
    sessions: [
      { dayOffset: 7, time: '15:00', durationHours: 1 },
      { dayOffset: 7, time: '17:00', durationHours: 1 },
    ],
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(40), quantity: 300, soldRatio: 0.5 }],
      },
    ],
  },
  {
    key: 'oficina-de-pipas',
    organization: 'pinhao',
    title: 'Oficina de Pipas',
    tagline: 'Monte, pinte e solte a sua',
    description:
      'Oficina ao ar livre para crianças a partir de 5 anos com um responsável. Material incluso. Linha sem cerol, claro.',
    category: 'infantil',
    venue: venues.parqueSulAberto,
    sessions: [{ dayOffset: 14, time: '10:00', durationHours: 3 }],
    ticketTypes: [
      {
        name: 'Criança + responsável',
        halfPrice: false,
        maxPerOrder: 3,
        lots: [{ name: 'Lote único', priceCents: reais(20), quantity: 80, soldRatio: 0.65 }],
      },
    ],
  },
  {
    key: 'corrida-noturna',
    organization: 'pinhao',
    title: 'Corrida Noturna 10K',
    tagline: 'Percurso iluminado pelo centro da cidade',
    description:
      'Provas de 5 e 10 km com largada às 19h, kit com camiseta e medalha para quem completar.\n\nInscrição nominal: o número de peito sai no nome do titular.',
    category: 'esporte',
    venue: venues.centroEventosJuveve,
    sessions: [{ dayOffset: 30, time: '19:00', durationHours: 3 }],
    nominal: true,
    maxTicketsPerCpf: 1,
    ticketTypes: [
      {
        name: '5 km',
        halfPrice: true,
        maxPerOrder: 1,
        lots: [{ name: '1º lote', priceCents: reais(90), quantity: 800, soldRatio: 0.7 }],
      },
      {
        name: '10 km',
        halfPrice: true,
        maxPerOrder: 1,
        lots: [{ name: '1º lote', priceCents: reais(110), quantity: 1200, soldRatio: 0.62 }],
      },
    ],
  },
  {
    key: 'volei-de-areia',
    organization: 'pinhao',
    title: 'Vôlei de Areia: Final Estadual',
    tagline: 'As quatro melhores duplas do Paraná',
    description: 'Semifinais à tarde e final às 19h, com arquibancada coberta e telão com replay.',
    category: 'esporte',
    venue: venues.parqueSulAberto,
    sessions: [{ dayOffset: 25, time: '15:00', durationHours: 5 }],
    ticketTypes: [
      {
        name: 'Arquibancada',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(25), quantity: 1500, soldRatio: 0.15 }],
      },
    ],
  },
  {
    key: 'encontro-produtores',
    organization: 'pinhao',
    title: 'Encontro de Produtores Culturais',
    tagline: 'Dois dias de palestras, oficinas e rodadas de negócio',
    description:
      'Programação para quem produz shows, festas e espetáculos: leis de incentivo, segurança de público, bilheteria e comunicação.\n\nCertificado de participação incluso.',
    category: 'congresso',
    venue: venues.centroEventosJuveve,
    sessions: [
      { dayOffset: 33, time: '09:00', durationHours: 9 },
      { dayOffset: 34, time: '09:00', durationHours: 9 },
    ],
    ticketTypes: [
      {
        name: 'Profissional',
        halfPrice: false,
        lots: [{ name: '1º lote', priceCents: reais(240), quantity: 300, soldRatio: 0.4 }],
      },
      {
        name: 'Estudante',
        description: 'Apresente comprovante de matrícula no credenciamento.',
        halfPrice: false,
        lots: [{ name: 'Lote único', priceCents: reais(120), quantity: 100, soldRatio: 0.55 }],
      },
    ],
  },
  {
    key: 'dev-design-day',
    organization: 'pinhao',
    title: 'Dev & Design Day',
    tagline: 'Um dia sobre produto, código e interface',
    description:
      'Doze palestras curtas, painel sobre acessibilidade e café com quem contrata. Transmissão das palestras não incluída.',
    category: 'congresso',
    venue: venues.centroEventosJuveve,
    sessions: [{ dayOffset: 44, time: '09:00', durationHours: 9 }],
    ticketTypes: [
      {
        name: 'Inteira',
        halfPrice: true,
        lots: [
          { name: 'Pré-venda', priceCents: reais(150), quantity: 200, soldRatio: 1 },
          { name: '1º lote', priceCents: reais(190), quantity: 300, soldRatio: 0.2 },
        ],
      },
    ],
  },
  {
    key: 'sarau-londrina',
    organization: 'araucaria',
    title: 'Sarau Norte',
    tagline: 'Poesia, violão e microfone aberto',
    description:
      'Sarau mensal com poetas convidados e inscrições abertas para o microfone na hora. Café e bolo à venda.',
    category: 'outros',
    venue: venues.armazemLondrina,
    sessions: [{ dayOffset: 6, time: '19:30', durationHours: 3 }],
    ticketTypes: [
      {
        name: 'Entrada',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(20), quantity: 100, soldRatio: 0.3 }],
      },
    ],
  },
  {
    key: 'riso-londrina',
    organization: 'riso',
    title: 'Riso Frouxo em Londrina',
    tagline: 'A noite de stand-up pega a estrada',
    description:
      'O elenco do Riso Frouxo leva o show para o norte do estado, com um convidado local.',
    category: 'stand_up',
    venue: venues.armazemLondrina,
    sessions: [{ dayOffset: 18, time: '21:00', durationHours: 2 }],
    minimumAge: 16,
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(45), quantity: 150, soldRatio: 0.35 }],
      },
    ],
  },
  {
    key: 'viola-ponta-grossa',
    organization: 'araucaria',
    title: 'Noite de Viola nos Campos',
    tagline: 'Os violeiros de Curitiba nos Campos Gerais',
    description:
      'A Noite de Viola Caipira chega a Ponta Grossa, com participação de violeiros da região.',
    category: 'show',
    venue: venues.estacaoPontaGrossa,
    sessions: [{ dayOffset: 21, time: '20:00', durationHours: 3 }],
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(60), quantity: 200, soldRatio: 0.2 }],
      },
    ],
  },
  {
    key: 'luau-lagoa',
    organization: 'neblina',
    title: 'Luau na Lagoa',
    tagline: 'Pôr do sol, house lento e pés na areia',
    description:
      'Festa no deck à beira da lagoa, do pôr do sol à meia-noite. Traga um casaco: venta depois que escurece.',
    category: 'festa',
    venue: venues.deckFloripa,
    sessions: [{ dayOffset: 11, time: '18:00', durationHours: 6 }],
    minimumAge: 18,
    ticketTypes: [
      {
        name: 'Deck',
        halfPrice: true,
        lots: [
          { name: '1º lote', priceCents: reais(80), quantity: 200, soldRatio: 1 },
          { name: '2º lote', priceCents: reais(100), quantity: 200, soldRatio: 0.75 },
        ],
      },
    ],
  },
  {
    key: 'festival-mare',
    organization: 'araucaria',
    title: 'Festival Maré Alta',
    tagline: 'Música brasileira na beira do mar',
    description:
      'Um dia inteiro de shows de música brasileira com palco montado na orla e feira de artesanato.',
    category: 'festival',
    venue: venues.deckFloripa,
    sessions: [{ dayOffset: 29, time: '15:00', durationHours: 9 }],
    ticketTypes: [
      {
        name: 'Pista',
        halfPrice: true,
        lots: [{ name: '1º lote', priceCents: reais(120), quantity: 1200, soldRatio: 0.5 }],
      },
    ],
  },
  {
    key: 'teatro-joinville',
    organization: 'lumiere',
    title: 'O Inventário em Joinville',
    tagline: 'Temporada curta fora de Curitiba',
    description:
      'O espetáculo O Inventário das Coisas Perdidas em duas apresentações no Galpão da Ferrovia.',
    category: 'teatro',
    venue: venues.galpaoJoinville,
    sessions: [
      { dayOffset: 26, time: '20:00', durationHours: 1.5 },
      { dayOffset: 27, time: '19:00', durationHours: 1.5 },
    ],
    minimumAge: 14,
    ticketTypes: [
      {
        name: 'Plateia',
        halfPrice: true,
        lots: [{ name: 'Lote único', priceCents: reais(55), quantity: 160, soldRatio: 0.15 }],
      },
    ],
  },
];

// Normas da casa da demonstração: base por categoria, mais o que cada evento tem de próprio.
const houseRulesByCategory: Record<DemoCategory, string[]> = {
  show: [
    'Revista na entrada. Não entram garrafas, latas, guarda-chuva nem objetos cortantes.',
    'Câmeras profissionais e equipamentos de filmagem não são permitidos; celular liberado.',
    'Sem reentrada: ao sair, o ingresso é encerrado.',
  ],
  festa: [
    'Traje casual. Não é permitido entrar de chinelo ou sem camisa.',
    'Entrada permitida até as 2h; depois disso a portaria fecha.',
    'Sem reentrada: ao sair, o ingresso é encerrado.',
    'Proibido fumar na pista; há área externa para fumantes.',
    'Bebida alcoólica só é vendida para maiores de 18 anos, com documento.',
  ],
  festival: [
    'A pulseira é trocada na entrada e precisa ficar no pulso até o fim do festival.',
    'Pode levar garrafa de água vazia e sem tampa para encher nos bebedouros.',
    'Cadeiras, guarda-sóis e caixas térmicas não entram.',
    'Reentrada permitida até as 18h, com a pulseira intacta.',
  ],
  teatro: [
    'Chegue com 30 minutos de antecedência. Depois do início, a entrada só acontece no intervalo, se houver.',
    'Proibido fotografar ou filmar durante o espetáculo.',
    'Celulares no silencioso e com a tela apagada.',
    'Não é permitido entrar com alimentos ou bebidas na sala.',
  ],
  stand_up: [
    'A casa abre 1 hora antes; a entrada fecha 10 minutos antes do início.',
    'Proibido filmar os números. Quem filmar é convidado a sair.',
    'Lugares por ordem de chegada.',
  ],
  esporte: [
    'Retirada do kit na véspera, com documento oficial com foto e o ingresso.',
    'Uso obrigatório do número de peito durante toda a prova.',
    'Largada pontual: chegue com pelo menos 1 hora de antecedência.',
    'Menores de 18 anos só participam com autorização assinada pelo responsável.',
  ],
  gastronomia: [
    'Avise alergias e restrições alimentares na chegada.',
    'Não é permitido entrar com alimentos e bebidas de fora.',
    'Bebida alcoólica só é servida para maiores de 18 anos, com documento.',
  ],
  infantil: [
    'Crianças de até 2 anos não pagam, desde que fiquem no colo do responsável.',
    'Menores de 12 anos só entram acompanhados de um adulto.',
    'Carrinhos de bebê ficam no guarda-volumes da entrada.',
  ],
  congresso: [
    'Credenciamento a partir das 8h, com documento oficial com foto.',
    'O crachá é pessoal e precisa ficar visível durante todo o evento.',
    'O certificado de participação é enviado por e-mail a quem fizer o credenciamento.',
  ],
  outros: ['Apresente documento oficial com foto na entrada.'],
};

const houseRulesByEvent: Record<string, string[]> = {
  'jantar-as-cegas': [
    'Traje esporte fino.',
    'O jantar começa pontualmente; atrasos de mais de 20 minutos perdem os primeiros pratos.',
  ],
  'orquestra-de-bolso': ['Traje livre, mas pedimos silêncio absoluto durante as peças.'],
  'neblina-techno': [
    'Proibido fotografar a pista: as câmeras dos celulares recebem um adesivo na entrada.',
  ],
  'baile-anos-2000': ['Fantasia dos anos 2000 é bem-vinda, mas não obrigatória.'],
  'luau-lagoa': ['Evento na areia: venha de roupa leve e calçado que possa molhar.'],
  'hamlet-60': ['Espetáculo sem intervalo, com 1h50 de duração.'],
  'volei-de-areia': ['Protetor solar e água são por sua conta; a arena não tem cobertura.'],
};

function doorsTime(time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const opening = (hours + 23) % 24;
  return minutes ? `${opening}h${String(minutes).padStart(2, '0')}` : `${opening}h`;
}

export function houseRulesFor(event: DemoEvent): string {
  const firstSession = event.sessions[0];
  const rules = [
    ...(firstSession ? [`Abertura da casa às ${doorsTime(firstSession.time)}.`] : []),
    event.minimumAge
      ? `Menores de ${event.minimumAge} anos não entram, mesmo acompanhados. Documento original com foto obrigatório.`
      : 'Apresente um documento oficial com foto na portaria.',
    ...houseRulesByCategory[event.category],
    ...(houseRulesByEvent[event.key] ?? []),
  ];
  return rules.join('\n');
}
