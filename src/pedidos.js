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
  concluido: { rotulo: 'Concluído', cor: '#085041', fundo: '#E1F5EE' },
  recusado: { rotulo: 'Recusado', cor: '#791F1F', fundo: '#FCEBEB' },
  cancelado: { rotulo: 'Cancelado', cor: '#444441', fundo: '#F1EFE8' },
};

// ACOES[tipo do usuário][status atual] = botões que essa pessoa pode apertar.
// "perigosa: true" = pede confirmação antes (cancelar e recusar não têm volta).
export const ACOES = {
  cliente: {
    pendente: [{ novo: 'cancelado', rotulo: 'Cancelar pedido', perigosa: true }],
    aceito: [{ novo: 'cancelado', rotulo: 'Cancelar pedido', perigosa: true }],
  },
  prestador: {
    pendente: [
      { novo: 'aceito', rotulo: 'Aceitar pedido' },
      { novo: 'recusado', rotulo: 'Recusar', perigosa: true },
    ],
    aceito: [{ novo: 'em_andamento', rotulo: 'Iniciar serviço' }],
    em_andamento: [{ novo: 'concluido', rotulo: 'Concluir serviço' }],
  },
};

export function acoesPara(tipoUsuario, status) {
  return ACOES[tipoUsuario]?.[status] ?? [];
}
