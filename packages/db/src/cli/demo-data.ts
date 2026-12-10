// Catálogo de demonstração: empresas, locais e eventos fictícios, para testar o site como comprador.
// Datas são relativas ao dia da carga (dia da semana + semana), então os eventos estão sempre no futuro.
import { curitibaDayEvents } from './demo/events-curitiba-days.js';
import { curitibaNightEvents } from './demo/events-curitiba-nights.js';
import { originalEvents } from './demo/events-original.js';
import { regionEvents } from './demo/events-region.js';
import type { DemoCategory, DemoEvent } from './demo/types.js';

export { demoOrganizations } from './demo/places.js';
export type {
  DemoCategory,
  DemoEvent,
  DemoLot,
  DemoSession,
  DemoTicketType,
  DemoVenue,
} from './demo/types.js';

export const demoEvents: DemoEvent[] = [
  ...originalEvents,
  ...curitibaNightEvents,
  ...curitibaDayEvents,
  ...regionEvents,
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
    'Revista na entrada. Não entram bandeiras com mastro, sinalizadores nem objetos cortantes.',
    'Chegue com pelo menos 1 hora de antecedência.',
    'Menores de 16 anos só entram acompanhados de um responsável.',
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

const raceRules = [
  'Retirada do kit na véspera, com documento oficial com foto e o ingresso.',
  'Uso obrigatório do número de peito durante toda a prova.',
  'Largada pontual: chegue com pelo menos 1 hora de antecedência.',
  'Menores de 18 anos só participam com autorização assinada pelo responsável.',
];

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
  'hamlet-60': ['Espetáculo sem intervalo, com 1h de duração.'],
  'volei-de-areia': ['Protetor solar e água são por sua conta; a arena não tem cobertura.'],
  'corrida-noturna': raceRules,
  'meia-maratona-araucarias': raceRules,
  'corrida-das-avenidas': raceRules,
  'corrida-da-fronteira': raceRules,
  'pedal-da-lua': [
    'Capacete e luz traseira são obrigatórios; sem eles, a largada não é liberada.',
    'Bicicleta revisada: freios e pneus são conferidos na concentração.',
  ],
  'desafio-sup-lagoa': ['Colete salva-vidas obrigatório durante toda a prova.'],
  'clareira-open-air': [
    'Proibido fotografar a pista: as câmeras dos celulares recebem um adesivo na entrada.',
  ],
  'noite-branca-deck': ['Traje branco obrigatório. Quem vier de outra cor não entra.'],
  'quarto-de-hospedes': ['Plateia a poucos metros dos atores: não há entrada após o início.'],
  'joana-prates-gravacao': [
    'Evento gravado: ao entrar, você autoriza o uso da sua imagem no especial.',
  ],
  'mesa-italiana': ['O jantar é servido à mesa compartilhada; os lugares são marcados na chegada.'],
  'aula-pao-natural': ['Use sapato fechado e traga um avental, se tiver.'],
  'lua-de-cobre': ['Ingresso nominal: o nome no ingresso precisa ser o do documento.'],
  'lua-de-cobre-sao-paulo': ['Ingresso nominal: o nome no ingresso precisa ser o do documento.'],
  'livia-montenegro': ['Ingresso nominal: o nome no ingresso precisa ser o do documento.'],
  'festival-vento-sul': ['Protetor solar e chapéu são permitidos e recomendados.'],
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
