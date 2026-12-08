// Regras dos pedidos do lado do APP: nomes bonitos para cada status e quais
// botões mostrar para cada pessoa.
//
// Atenção: quem MANDA nas regras é a API (app/regras_pedido.py). Esta tabela é
// só para o app não mostrar um botão que a API vai recusar. Se alguém burlar o
// app, a API continua barrando. Se a regra mudar lá, atualize aqui também.

import { MODO_ESCURO } from './config';

export const STATUS = {
  pendente: { rotulo: 'Aguardando resposta', cor: '#854F0B', fundo: '#FAEEDA' },
  aceito: { rotulo: 'Aceito', cor: '#0C447C', fundo: '#E6F1FB' },
  em_andamento: { rotulo: 'Em andamento', cor: '#3C3489', fundo: '#EEEDFE' },
  aguardando_confirmacao: { rotulo: 'Aguardando confirmação', cor: '#854F0B', fundo: '#FAEEDA' },
  em_disputa: { rotulo: 'Em análise', cor: '#791F1F', fundo: '#FCEBEB' },
  concluido: { rotulo: 'Concluído', cor: '#085041', fundo: '#E1F5EE' },
  recusado: { rotulo: 'Recusado', cor: '#791F1F', fundo: '#FCEBEB' },
  cancelado: { rotulo: 'Cancelado', cor: '#444441', fundo: '#F1EFE8' },
};

// Textos coloridos sobre o cartão (ex.: situação do pagamento). No modo escuro,
// o marrom e o vinho somem no fundo: trocamos pelas versões claras da mesma cor.
// (As ETIQUETAS acima não mudam: têm fundo próprio, clarinho, e continuam legíveis.)
const VERSAO_CLARA = {
  '#854F0B': '#E0A45C', '#5F5E5A': '#A3AAB5', '#791F1F': '#F08A8A', '#0C447C': '#7DB4EA', '#085041': '#5FC9A8',
};
function corDeTexto(cor) {
  return MODO_ESCURO ? (VERSAO_CLARA[cor] ?? cor) : cor;
}

// ACOES[tipo do usuário][status atual] = botões que essa pessoa pode apertar.
// "perigosa: true" = botão vermelho e pede confirmação (não tem volta).
// "pergunta" = botão normal, mas também pede confirmação com esse texto.
// "motivo" = em vez da confirmação simples, abre a janela que pede o motivo
//   (JanelaMotivo): chips prontos + texto livre. "obrigatorio" = precisa explicar.
//
// Repare no que NÃO está aqui:
// - "Iniciar serviço" do prestador: agora ele precisa digitar o código do cliente
//   (tela do pedido, caixa própria), não é um botão simples.
// - "Concluir" do prestador: ele só avisa que terminou; quem confirma é o cliente.
const CLIENTE_CANCELA = {
  novo: 'cancelado',
  rotulo: 'Cancelar pedido',
  perigosa: true,
  motivo: {
    explicacao: 'Se quiser, conte o porquê ao profissional.',
    opcoes: ['Não preciso mais', 'Encontrei outro profissional', 'Não posso nesse dia', 'O valor ficou alto'],
  },
};

export const ACOES = {
  cliente: {
    pendente: [CLIENTE_CANCELA],
    aceito: [CLIENTE_CANCELA],
    aguardando_confirmacao: [{
      novo: 'concluido',
      rotulo: 'Confirmar: o serviço ficou pronto',
      pergunta: 'Ao confirmar, o pagamento é liberado para o profissional.',
    }],
    em_disputa: [{
      novo: 'concluido',
      rotulo: 'Resolvemos: confirmar conclusão',
      pergunta: 'Você retira a contestação e o pagamento é liberado para o profissional.',
    }],
  },
  prestador: {
    pendente: [
      { novo: 'aceito', rotulo: 'Aceitar pedido' },
      {
        novo: 'recusado',
        rotulo: 'Recusar',
        perigosa: true,
        motivo: {
          explicacao: 'Contar o porquê ajuda o cliente a procurar outro profissional.',
          opcoes: ['Não tenho horário nesse dia', 'Não atendo nessa região', 'Não faço esse tipo de serviço'],
        },
      },
    ],
    // Imprevisto depois de aceitar: o cliente contava com ele, então o motivo é obrigatório
    aceito: [{
      novo: 'cancelado',
      rotulo: 'Não vou poder ir',
      perigosa: true,
      motivo: {
        obrigatorio: true,
        explicacao: 'O cliente será avisado na hora e, se já pagou, o dinheiro volta para ele.',
        opcoes: ['Fiquei doente', 'Imprevisto de família', 'Problema com o transporte', 'Faltou material'],
      },
    }],
    em_andamento: [{
      novo: 'aguardando_confirmacao',
      rotulo: 'Terminei o serviço',
      pergunta: 'O cliente vai ser avisado para confirmar. Confira se está tudo pronto.',
    }],
    em_disputa: [{ novo: 'cancelado', rotulo: 'Devolver o pagamento ao cliente', perigosa: true }],
  },
};

export function acoesPara(tipoUsuario, status) {
  return ACOES[tipoUsuario]?.[status] ?? [];
}

// Status em que nada muda mais: não precisa ficar perguntando à API
export const STATUS_FINAIS = ['concluido', 'recusado', 'cancelado'];

// Onde está o dinheiro do pedido, mostrado para os dois lados.
// Quem decide é a API (pedido.pagamento.status); aqui é só o texto e a cor.
export function situacaoPagamento(pedido) {
  const pagamento = pedido.pagamento;
  if (!pagamento) {
    if (pedido.status === 'aceito') return { texto: 'Aguardando pagamento do cliente', cor: corDeTexto('#854F0B') };
    return { texto: 'Nenhuma cobrança', cor: corDeTexto('#5F5E5A') };
  }
  switch (pagamento.status) {
    case 'aguardando':
      return { texto: 'Aguardando pagamento do cliente', cor: corDeTexto('#854F0B') };
    case 'retido':
      return pedido.status === 'em_disputa'
        ? { texto: 'Retido até resolver', cor: corDeTexto('#791F1F') }
        // Guardado pelo app: nem com o cliente, nem com o prestador
        : { texto: 'Pago, retido com segurança', cor: corDeTexto('#0C447C') };
    case 'liberado':
      return { texto: 'Liberado ao profissional', cor: corDeTexto('#085041') };
    case 'devolvido':
      return { texto: 'Devolvido ao cliente', cor: corDeTexto('#791F1F') };
    default:
      return { texto: 'Cobrança cancelada', cor: corDeTexto('#5F5E5A') };
  }
}

// O cliente já pagou? (dinheiro retido ou já liberado)
export function estaPago(pedido) {
  return ['retido', 'liberado'].includes(pedido.pagamento?.status);
}
