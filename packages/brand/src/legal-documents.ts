import { currentLegalVersions } from '@meurole/contracts';

export type LegalSection = { heading: string; paragraphs: string[] };

export type LegalDocument = {
  title: string;
  version: string;
  summary: string;
  sections: LegalSection[];
};

// Troque pelos dados reais antes de publicar: razão social, CNPJ e o e-mail do encarregado (LGPD, art. 41).
export const legalContact = {
  controllerName: 'MeuRolê',
  privacyEmail: 'privacidade@meurole.example',
  supportEmail: 'ajuda@meurole.example',
};

export function formatLegalVersion(version: string) {
  const [year, month, day] = version.split('-');
  return `${day}/${month}/${year}`;
}

export const termsOfUse: LegalDocument = {
  title: 'Termos de Uso',
  version: currentLegalVersions.termsOfUse,
  summary:
    'Regras para comprar ingressos e para empresas venderem eventos no MeuRolê. Os seus direitos de consumidor continuam valendo em qualquer caso.',
  sections: [
    {
      heading: '1. O que é o MeuRolê',
      paragraphs: [
        'O MeuRolê é uma plataforma que liga empresas organizadoras de eventos a quem quer comprar ingressos. Quem realiza o evento é a empresa organizadora, responsável pela programação, pelo local, pela classificação etária, pela acessibilidade e pelas informações divulgadas.',
        'Nós cuidamos da venda, do pagamento, da emissão do ingresso e dos reembolsos. Isso não afasta os direitos previstos no Código de Defesa do Consumidor.',
      ],
    },
    {
      heading: '2. Sua conta',
      paragraphs: [
        'Para criar uma conta é preciso ter 18 anos ou ser emancipado. Menores de idade compram com um responsável.',
        'Os dados informados precisam ser verdadeiros e seus. Cada CPF pode ter uma conta. Você é responsável por manter sua senha em segredo e deve nos avisar se suspeitar de uso indevido.',
        'Podemos suspender contas envolvidas em fraude, uso de robôs ou violação destes termos, com aviso e oportunidade de defesa, salvo quando a urgência exigir bloqueio imediato.',
      ],
    },
    {
      heading: '3. Compra de ingressos',
      paragraphs: [
        'O preço do ingresso, a taxa de serviço e o total aparecem antes do pagamento. Ao iniciar o pagamento, os ingressos ficam reservados por tempo limitado; se o pagamento não for concluído nesse prazo, a reserva é liberada.',
        'Em vendas com muita procura pode haver fila virtual. A ordem de entrada na fila não garante a compra, que depende do estoque no momento do pedido.',
        'A empresa pode limitar a quantidade de ingressos por CPF. A meia-entrada segue a Lei 12.933/2013 e exige comprovação na entrada do evento. Ingressos nominais valem apenas para o titular indicado.',
      ],
    },
    {
      heading: '4. Ingresso e entrada',
      paragraphs: [
        'O ingresso fica no app como uma credencial com QR Code que muda a cada 30 segundos. Capturas de tela não servem para entrar. Não compartilhe o seu acesso.',
        'A empresa organizadora pode pedir documento com foto na entrada. A revenda não autorizada pela empresa é proibida e pode levar ao cancelamento do ingresso.',
      ],
    },
    {
      heading: '5. Cancelamento e reembolso',
      paragraphs: [
        'Você pode desistir da compra em até 7 dias contados da compra, com devolução integral, inclusive da taxa de serviço, desde que o pedido seja feito até 48 horas antes do início do evento (Código de Defesa do Consumidor, art. 49).',
        'Fora desse prazo valem as regras de reembolso da empresa organizadora, mostradas na página do evento e no pedido antes da confirmação.',
        'Se o evento for cancelado, devolvemos o valor integral automaticamente, pelo mesmo meio de pagamento.',
      ],
    },
    {
      heading: '6. Empresas organizadoras',
      paragraphs: [
        'Para vender, a empresa informa um CNPJ válido e declara ter poderes para representá-la.',
        'A empresa responde pela realização do evento e pelo cumprimento da legislação aplicável, incluindo o Código de Defesa do Consumidor, a Lei da Meia-Entrada e o Estatuto da Criança e do Adolescente.',
        'Os dados dos participantes que a empresa recebe servem só para realizar o evento e atender o público, nos termos da Lei Geral de Proteção de Dados e da nossa Política de Privacidade.',
      ],
    },
    {
      heading: '7. O que não é permitido',
      paragraphs: [
        'Usar robôs ou scripts para comprar, burlar a fila virtual ou os limites por CPF, usar dados ou cartões de terceiros sem autorização, revender ingressos sem autorização da empresa e tentar acessar dados de outras pessoas.',
      ],
    },
    {
      heading: '8. Mudanças nestes termos',
      paragraphs: [
        'Quando mudarmos estes termos de forma relevante, avisaremos e pediremos um novo aceite antes da próxima compra ou venda. A versão vigente e a data ficam no topo do documento.',
      ],
    },
    {
      heading: '9. Lei aplicável e contato',
      paragraphs: [
        'Estes termos seguem as leis brasileiras. Fica eleito o foro do domicílio do consumidor.',
        `Dúvidas e reclamações: ${legalContact.supportEmail}.`,
      ],
    },
  ],
};

export const privacyPolicy: LegalDocument = {
  title: 'Política de Privacidade',
  version: currentLegalVersions.privacyPolicy,
  summary:
    'Quais dados pessoais tratamos, para quê, com quem compartilhamos, por quanto tempo guardamos e como você exerce seus direitos pela Lei Geral de Proteção de Dados (Lei 13.709/2018).',
  sections: [
    {
      heading: '1. Quem é responsável pelos seus dados',
      paragraphs: [
        `O ${legalContact.controllerName} é o controlador dos dados da sua conta e das suas compras. O encarregado pelo tratamento de dados pessoais atende em ${legalContact.privacyEmail}.`,
        'A empresa organizadora do evento também é controladora dos dados dos participantes que recebe para realizar o evento. Nas funções que executamos para ela, como emitir a lista de participantes, atuamos como operador.',
      ],
    },
    {
      heading: '2. Dados que tratamos',
      paragraphs: [
        'Conta: nome completo, e-mail, celular, CPF e data de nascimento. A senha fica com o nosso provedor de autenticação, só em forma cifrada; nós não temos acesso a ela.',
        'Compras: pedidos, ingressos, reembolsos e os nomes e CPFs dos titulares que você indicar em ingressos nominais. Informe dados de outra pessoa só com a autorização dela.',
        'Pagamento: o cartão é processado pelo Stripe e não passa pelos nossos servidores. Guardamos apenas os identificadores da transação e o status do pagamento.',
        'Uso técnico: endereço IP, data e hora de acesso e tipo de dispositivo.',
        'Empresas: nome, CNPJ e os membros da equipe com seus papéis.',
      ],
    },
    {
      heading: '3. Para que usamos e com qual base legal',
      paragraphs: [
        'Criar e manter sua conta, vender e emitir ingressos, processar pagamentos e reembolsos e falar com você sobre seus pedidos: execução de contrato (art. 7º, V).',
        'CPF: identificar o titular do ingresso, aplicar limites por pessoa e a meia-entrada, evitar fraudes e cambismo: execução de contrato, cumprimento de obrigação legal (art. 7º, II) e legítimo interesse na prevenção à fraude (art. 7º, IX).',
        'Data de nascimento: respeitar a classificação etária dos eventos: cumprimento de obrigação legal (Estatuto da Criança e do Adolescente).',
        'Registros fiscais e de pagamento: cumprimento de obrigação legal. Registros de acesso: cumprimento do Marco Civil da Internet (Lei 12.965/2014, art. 15).',
        'Novidades e ofertas de eventos: somente com o seu consentimento (art. 7º, I), que é opcional e pode ser retirado a qualquer momento na sua conta.',
      ],
    },
    {
      heading: '4. Com quem compartilhamos',
      paragraphs: [
        'Com a empresa organizadora do evento que você comprou: nome, e-mail, tipo de ingresso e titulares, para realizar o evento e atender você.',
        'Com prestadores que nos ajudam a operar: Stripe (pagamentos), Supabase (autenticação e banco de dados) e serviços de hospedagem, todos obrigados por contrato a proteger os dados.',
        'Com autoridades, quando a lei ou uma ordem judicial exigir. Não vendemos dados pessoais.',
      ],
    },
    {
      heading: '5. Transferência internacional',
      paragraphs: [
        'Alguns prestadores processam dados fora do Brasil. Essas transferências seguem o art. 33 da LGPD e a regulamentação da ANPD, com cláusulas contratuais que garantem proteção equivalente.',
      ],
    },
    {
      heading: '6. Por quanto tempo guardamos',
      paragraphs: [
        'Dados da conta: enquanto ela estiver ativa. Depois da exclusão, guardamos os registros de compras, pagamentos e reembolsos pelo prazo exigido pela legislação fiscal e de defesa do consumidor (em regra, 5 anos).',
        'Registros de acesso: 6 meses. Registros de aceite e de consentimento: enquanto a conta existir e pelo prazo necessário para defesa em processos.',
      ],
    },
    {
      heading: '7. Seus direitos',
      paragraphs: [
        'Você pode pedir: confirmação de que tratamos seus dados, acesso, correção, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade, eliminação dos dados tratados com consentimento, informação sobre com quem compartilhamos, revogação do consentimento e revisão de decisões automatizadas (arts. 18 e 20).',
        `Nome, celular e o consentimento de marketing podem ser alterados na própria conta. Para os demais pedidos, escreva para ${legalContact.privacyEmail}. Respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).`,
      ],
    },
    {
      heading: '8. Segurança',
      paragraphs: [
        'O CPF é guardado criptografado (AES-256-GCM) e mostrado sempre mascarado. Cada empresa só acessa os dados dos próprios eventos, com isolamento aplicado no banco de dados. As conexões são criptografadas.',
        'Se houver um incidente de segurança que possa causar risco ou dano relevante, avisaremos a ANPD e as pessoas afetadas (art. 48).',
      ],
    },
    {
      heading: '9. Crianças e adolescentes',
      paragraphs: [
        'A conta é para maiores de 18 anos. Dados de menores informados como titulares de ingressos são tratados no melhor interesse deles e só para a entrada no evento (art. 14).',
      ],
    },
    {
      heading: '10. Cookies',
      paragraphs: [
        'Usamos apenas cookies essenciais, que mantêm você conectado ao painel. Não usamos cookies de publicidade nem de rastreamento.',
      ],
    },
    {
      heading: '11. Mudanças nesta política',
      paragraphs: [
        'Quando mudarmos esta política de forma relevante, avisaremos e pediremos um novo aceite. A versão vigente e a data ficam no topo do documento.',
      ],
    },
  ],
};

// Mostrado ao lado dos campos do cadastro: só pedimos o que tem finalidade (LGPD, art. 6º, III).
export const signUpFieldPurposes = {
  cpf: 'Identifica o titular do ingresso e aplica a meia-entrada e os limites por pessoa. Fica criptografado.',
  birthDate: 'Usada para respeitar a classificação etária dos eventos.',
  phone: 'Só para avisos sobre seus pedidos e a segurança da conta.',
  marketing:
    'Quero receber novidades e ofertas de eventos por e-mail. Opcional; dá para desligar na conta.',
};
