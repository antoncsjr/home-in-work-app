// Regras dos pedidos do lado do APP: nomes bonitos para cada status e quais
// botões mostrar para cada pessoa.
//
// Atenção: quem MANDA nas regras é a API (app/regras_pedido.py). Esta tabela é
// só para o app não mostrar um botão que a API vai recusar. Se alguém burlar o
// app, a API continua barrando. Se a regra mudar lá, atualize aqui também.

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

// ACOES[tipo do usuário][status atual] = botões que essa pessoa pode apertar.
// "perigosa: true" = botão vermelho e pede confirmação (não tem volta).
// "pergunta" = botão normal, mas também pede confirmação com esse texto.
//
// Repare no que NÃO está aqui:
// - "Iniciar serviço" do prestador: agora ele precisa digitar o código do cliente
//   (tela do pedido, caixa própria), não é um botão simples.
// - "Concluir" do prestador: ele só avisa que terminou; quem confirma é o cliente.
export const ACOES = {
  cliente: {
    pendente: [{ novo: 'cancelado', rotulo: 'Cancelar pedido', perigosa: true }],
    aceito: [{ novo: 'cancelado', rotulo: 'Cancelar pedido', perigosa: true }],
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
      { novo: 'recusado', rotulo: 'Recusar', perigosa: true },
    ],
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

// Situação do pagamento, só INFORMATIVA por enquanto (o pagamento de verdade
// ainda não está integrado). Mostra para os dois lados onde o dinheiro está.
export function situacaoPagamento(pedido) {
  switch (pedido.status) {
    case 'pendente':
      return { texto: 'Ainda não cobrado', cor: '#5F5E5A' };
    case 'recusado':
      return { texto: 'Nenhuma cobrança', cor: '#5F5E5A' };
    case 'cancelado':
      // Cancelado depois de uma contestação = o prestador devolveu
      return pedido.contestado_em
        ? { texto: 'Devolvido ao cliente', cor: '#791F1F' }
        : { texto: 'Nenhuma cobrança', cor: '#5F5E5A' };
    case 'concluido':
      return { texto: 'Liberado ao profissional', cor: '#085041' };
    case 'em_disputa':
      return { texto: 'Retido até resolver', cor: '#791F1F' };
    default:
      // aceito, em_andamento, aguardando_confirmacao: o dinheiro fica guardado
      // pelo app, nem com o cliente nem com o prestador
      return { texto: 'Retido com segurança pelo app', cor: '#0C447C' };
  }
}
