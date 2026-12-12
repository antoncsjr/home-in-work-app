// Todas as conversas com a API ficam neste arquivo.
// As telas só chamam funções como entrar(email, senha), sem saber de URLs ou JSON.
// Se a API mudar um endereço, corrigimos só aqui.
import { API_URL } from './config';

// Erro com uma mensagem pronta para mostrar na tela.
// "status" guarda o código HTTP (401, 404...), para quem precisar decidir algo por ele.
export class ErroDaApi extends Error {
  constructor(mensagem, status) {
    super(mensagem);
    this.status = status;
  }
}

async function lerErro(resposta) {
  // A API (FastAPI) devolve os erros assim: {"detail": "mensagem"}
  try {
    const corpo = await resposta.json();
    if (typeof corpo.detail === 'string') return corpo.detail;
    // Erro de validação (422): o FastAPI manda uma LISTA, ex.:
    // [{"msg": "Value error, A data desejada precisa ser no futuro", ...}]
    // Mostramos a primeira mensagem, sem o "Value error, " do começo.
    if (Array.isArray(corpo.detail) && corpo.detail[0]?.msg) {
      return corpo.detail[0].msg.replace(/^Value error, /, '');
    }
  } catch {
    // corpo vazio ou que não é JSON: usamos a mensagem genérica abaixo
  }
  return `Algo deu errado (código ${resposta.status}). Tente de novo.`;
}

// formato: 'texto' devolve o corpo como texto (ex.: o HTML do recibo); o padrão é JSON
export async function chamar(caminho, { formato, ...opcoes } = {}) {
  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, opcoes);
  } catch {
    // fetch só "explode" quando nem chegou na API: Wi-Fi, IP errado, API desligada...
    // Em desenvolvimento, quase sempre é a API desligada no computador: diz onde procurou
    // e o que fazer. No app das lojas, a mensagem de sempre.
    throw new ErroDaApi(
      __DEV__
        ? `Não achei a API em ${API_URL}. Ela está ligada no computador? Abra o "Iniciar Home In Work.bat" `
          + '(ou rode "npm run iniciar" na pasta do app) e confira se o celular está no mesmo Wi-Fi.'
        : 'Não foi possível conectar ao servidor. Confira sua internet.',
      0,
    );
  }
  if (!resposta.ok) {
    throw new ErroDaApi(await lerErro(resposta), resposta.status);
  }
  // 204 = "deu certo, mas não tenho nada para devolver" (ex.: logout)
  if (resposta.status === 204) return null;
  return formato === 'texto' ? resposta.text() : resposta.json();
}

// ---------- Login e sessão ----------

// POST /auth/login
// O login segue o padrão OAuth2, que pede os dados como FORMULÁRIO
// (username=...&password=...), e não como JSON. Por isso montamos o texto à mão.
export function entrar(email, senha) {
  const formulario =
    `username=${encodeURIComponent(email)}&password=${encodeURIComponent(senha)}`;
  return chamar('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formulario,
  });
}

// POST /usuarios: cria a conta. Os dois aceites (LGPD) precisam ir como true,
// senão a API recusa; ela também guarda a versão dos termos e a data do aceite.
export function cadastrarNaApi(dados) {
  return chamar('/usuarios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
}

// "Esqueci minha senha", em dois passos (sem login):
// 1) POST /auth/esqueci-senha: a API manda um código de 6 números para o e-mail.
//    Ela responde igual exista ou não a conta (para ninguém descobrir quem tem cadastro).
export function pedirCodigoDeSenha(email) {
  return chamar('/auth/esqueci-senha', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

// 2) POST /auth/redefinir-senha: código + senha nova. Devolve tokens: já entra logado.
export function redefinirSenhaNaApi(email, codigo, novaSenha) {
  return chamar('/auth/redefinir-senha', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, codigo, nova_senha: novaSenha }),
  });
}

// GET /privacidade: o que o app coleta, para quê, versão dos termos e contato
// do encarregado de dados. Público: a pessoa lê ANTES de criar a conta.
export function verPrivacidade() {
  return chamar('/privacidade');
}

// POST /auth/refresh: troca o refresh token por um par NOVO (o antigo deixa de valer)
export function renovarTokens(refreshToken) {
  return chamar('/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
}

// POST /auth/logout: cancela a sessão deste aparelho na API
export function sairDaApi(refreshToken) {
  return chamar('/auth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
}

// ---------- Rotas públicas (não precisam de login) ----------

export function listarCategorias() {
  return chamar('/categorias');
}

// Taxa do Home In Work (ex.: { percentual: "5" }), descontada do que o prestador recebe
export function verTaxa() {
  return chamar('/pagamentos/taxa');
}

// Monta "?categoria_id=1&ordenar=melhor_avaliados" ignorando os filtros vazios.
// encodeURIComponent: "São Paulo" vira "S%C3%A3o%20Paulo" (endereço não aceita espaço e acento)
function montarConsulta(filtros) {
  const partes = Object.entries(filtros)
    .filter(([, valor]) => valor !== undefined && valor !== null && valor !== '')
    .map(([chave, valor]) => `${chave}=${encodeURIComponent(valor)}`);
  return partes.length ? `?${partes.join('&')}` : '';
}

// filtros: { q: 'pintura' ou 'João', cidade: 'Recife', uf: 'PE', regiao: 'nordeste', ordenar: 'melhor_avaliados',
//            preco_min, preco_max, nota_minima, verificados, pagina,
//            perto_lat, perto_lon, raio_km (os três juntos: "perto de mim"; ordenar: 'mais_perto') }
// Vem de 20 em 20: a página 2, 3... é pedida quando a pessoa rola até o fim.
export function buscarServicos(filtros = {}) {
  return chamar(`/servicos${montarConsulta(filtros)}`);
}

// Cidades de um estado, da lista oficial do IBGE: [{ id, nome, uf }, ...]
// Pública: o cadastro precisa dela antes de a conta existir.
export function listarCidades(uf) {
  return chamar(`/cidades${montarConsulta({ uf })}`);
}

// Trabalhos recentes para a tela de Início, de 20 em 20 (página 1 = mais recentes)
export function carregarTimeline({ cidade, uf, pagina = 1 }) {
  return chamar(`/timeline${montarConsulta({ cidade, uf, pagina, limite: 20 })}`);
}

// contar=false quando o próprio profissional se vê: não infla as visitas do painel
export function perfilDoPrestador(id, { contar = true } = {}) {
  return chamar(`/prestadores/${id}${contar ? '' : '?contar=false'}`);
}

// ---------- Equipe (só quem tem eh_admin; a API confere de novo) ----------
// Disputas sem acordo: a fila (mais antigas primeiro), o detalhe e a decisão
export function listarDisputas(chamarLogado) {
  return chamarLogado('/admin/disputas');
}

// Chargebacks: pagamentos no cartão que o cliente contestou no banco do cartão.
// situacao: 'em_disputa' (mandou as provas ao Asaas), 'revertido' (ganhou) ou 'perdido'.
export function listarChargebacks(chamarLogado) {
  return chamarLogado('/admin/chargebacks');
}

export function registrarChargeback(chamarLogado, pagamentoId, situacao) {
  return chamarLogado(`/admin/chargebacks/${pagamentoId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ situacao }),
  });
}

export function verDisputa(chamarLogado, pedidoId) {
  return chamarLogado(`/admin/disputas/${pedidoId}`);
}

// decisao: 'liberar' (dinheiro ao profissional) ou 'devolver' (ao cliente)
export function decidirDisputa(chamarLogado, pedidoId, decisao, justificativa) {
  return chamarLogado(`/admin/disputas/${pedidoId}/decidir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decisao, justificativa }),
  });
}

// Denúncias: abertas=true traz só as que ninguém analisou
export function listarDenuncias(chamarLogado, abertas = true) {
  return chamarLogado(`/admin/denuncias?abertas=${abertas}`);
}

export function analisarDenuncia(chamarLogado, denunciaId, observacao) {
  return chamarLogado(`/admin/denuncias/${denunciaId}/analisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ observacao }),
  });
}

// ---------- "Fale com a gente" ----------
// Com login: chamarLogado (a resposta chega no app).
// Sem login (não consegue entrar): chamar direto, com o e-mail para a resposta.
export function falarComAEquipe(chamarLogado, { assunto, mensagem, pedidoId }) {
  return chamarLogado('/suporte', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assunto, mensagem, pedido_id: pedidoId ?? null }),
  });
}

export function falarComAEquipeSemLogin({ assunto, mensagem, email }) {
  return chamar('/suporte', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assunto, mensagem, email_contato: email }),
  });
}

export function minhasMensagensAEquipe(chamarLogado) {
  return chamarLogado('/me/suporte');
}

// EQUIPE: as mensagens recebidas (sem resposta primeiro) e responder uma
export function listarMensagensDeSuporte(chamarLogado) {
  return chamarLogado('/admin/suporte');
}

export function responderMensagemDeSuporte(chamarLogado, id, resposta) {
  return chamarLogado(`/admin/suporte/${id}/responder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resposta }),
  });
}

// EQUIPE: dá (true) ou tira (false) o selo de perfil verificado.
// A identidade é conferida por fora do app; aqui só se registra o resultado.
export function marcarVerificacao(chamarLogado, usuarioId, verificado) {
  return chamarLogado(`/admin/usuarios/${usuarioId}/verificacao`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verificado }),
  });
}

// TODAS as avaliações do profissional (o perfil mostra só as 5 últimas)
export function avaliacoesDoPrestador(id) {
  return chamar(`/prestadores/${id}/avaliacoes`);
}

export function buscarServico(id) {
  return chamar(`/servicos/${id}`);
}

// ---------- Pedidos (precisam de login) ----------
// Estas recebem o "chamarLogado" da sessão, que coloca o token e renova se precisar.

export function criarPedido(chamarLogado, dados) {
  return chamarLogado('/pedidos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
}

// historico: true = só os pedidos que a pessoa tirou da lista (tela Histórico)
export function listarMeusPedidos(chamarLogado, { historico = false } = {}) {
  return chamarLogado(historico ? '/pedidos?historico=true' : '/pedidos');
}

// "Tirar da lista": o pedido terminado vai para o Histórico (só para quem tirou)
export function arquivarPedido(chamarLogado, id) {
  return chamarLogado(`/pedidos/${id}/arquivar`, { method: 'POST' });
}

// "Excluir" no Histórico: some do app (só para quem excluiu) sem esperar os 14 dias.
// O registro continua guardado no servidor, como prova para os dois lados.
export function excluirDoHistorico(chamarLogado, id) {
  return chamarLogado(`/pedidos/${id}/historico`, { method: 'DELETE' });
}

export function desarquivarPedido(chamarLogado, id) {
  return chamarLogado(`/pedidos/${id}/desarquivar`, { method: 'POST' });
}

export function verPedido(chamarLogado, id) {
  return chamarLogado(`/pedidos/${id}`);
}

// ---------- Chat do pedido (precisam de login) ----------

// depoisDe: id da última mensagem que o app já tem -> vem só o que é novo
export function listarMensagens(chamarLogado, pedidoId, depoisDe) {
  const consulta = depoisDe ? `?depois_de=${depoisDe}` : '';
  return chamarLogado(`/pedidos/${pedidoId}/mensagens${consulta}`);
}

export function enviarMensagem(chamarLogado, pedidoId, texto) {
  return chamarLogado(`/pedidos/${pedidoId}/mensagens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto }),
  });
}

// Foto no chat (com legenda opcional). Fica PRIVADA: só os dois do pedido veem.
export function enviarFotoNoChat(chamarLogado, pedidoId, foto, texto = '') {
  const formulario = new FormData();
  formulario.append('foto', foto);
  formulario.append('texto', texto);
  return chamarLogado(`/pedidos/${pedidoId}/mensagens/foto`, { method: 'POST', body: formulario });
}

export function marcarMensagensComoLidas(chamarLogado, pedidoId) {
  return chamarLogado(`/pedidos/${pedidoId}/mensagens/lidas`, { method: 'POST' });
}

// { total: 3, por_pedido: [{ pedido_id: 5, quantidade: 3 }] }
export function contarNaoLidas(chamarLogado) {
  return chamarLogado('/me/mensagens-nao-lidas');
}

// ---------- Avisos (sininho) e push ----------

// Os avisos mais novos primeiro. Com depoisDe: só os que chegaram depois daquele id.
export function listarAvisos(chamarLogado, { depoisDe, limite } = {}) {
  return chamarLogado(`/me/notificacoes${montarConsulta({ depois_de: depoisDe, limite })}`);
}

// { total: 3, por_pedido: [{ pedido_id: 5, quantidade: 2 }] } (por_pedido: sem os de mensagem)
export function contarAvisosNaoLidos(chamarLogado) {
  return chamarLogado('/me/notificacoes/nao-lidas');
}

// Sem pedidoId: marca todos como lidos. Com pedidoId: só os daquele pedido.
export function marcarAvisosComoLidos(chamarLogado, pedidoId = null) {
  return chamarLogado('/me/notificacoes/lidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pedido_id: pedidoId }),
  });
}

// Registra este celular para receber push (pode repetir: não duplica)
export function registrarAparelho(chamarLogado, token) {
  return chamarLogado('/me/aparelhos', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
}

// Quais avisos opcionais fazem o celular tocar (chat, lembretes, respostas)
export function verPreferenciasDeAvisos(chamarLogado) {
  return chamarLogado('/me/preferencias-de-avisos');
}

export function mudarPreferenciasDeAvisos(chamarLogado, preferencias) {
  return chamarLogado('/me/preferencias-de-avisos', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(preferencias),
  });
}

// Ao sair da conta: este celular para de receber os avisos dela
export function removerAparelho(chamarLogado, token) {
  return chamarLogado('/me/aparelhos/remover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
}

// ---------- Minha conta (precisam de login) ----------

// Devolve um par de tokens NOVO: a API encerra as sessões dos outros aparelhos
export function trocarSenhaNaApi(chamarLogado, senhaAtual, novaSenha) {
  return chamarLogado('/auth/trocar-senha', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senha_atual: senhaAtual, nova_senha: novaSenha }),
  });
}

// E-mail da conta: trocar exige a senha atual e um código mandado para o e-mail NOVO
export function pedirTrocaDeEmail(chamarLogado, senhaAtual, emailNovo) {
  return chamarLogado('/me/email/trocar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senha_atual: senhaAtual, email_novo: emailNovo }),
  });
}

// Confere o código (do cadastro ou da troca). Devolve o usuário atualizado.
export function confirmarEmailNaApi(chamarLogado, codigo) {
  return chamarLogado('/me/email/confirmar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo }),
  });
}

export function reenviarConfirmacaoDeEmail(chamarLogado) {
  return chamarLogado('/me/email/reenviar-confirmacao', { method: 'POST' });
}

// LGPD art. 18: direito de acesso e portabilidade (uma cópia de todos os seus dados)
export function exportarMeusDados(chamarLogado) {
  return chamarLogado('/me/exportar');
}

// LGPD art. 18, VI: direito de eliminação. Pede a senha para confirmar.
export function excluirMinhaConta(chamarLogado, senha) {
  return chamarLogado('/me/excluir-conta', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senha }),
  });
}

// ---------- Área do prestador (precisam de login) ----------
// Repare: nos envios de FOTO não colocamos "Content-Type". O fetch monta
// sozinho o "multipart/form-data" com a "fronteira" que separa as partes;
// se escrevêssemos à mão, a fronteira ficaria faltando e a API recusaria.

export function atualizarMeusDados(chamarLogado, dados) {
  return chamarLogado('/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
}

export function enviarFotoPerfil(chamarLogado, formulario) {
  return chamarLogado('/me/foto-perfil', { method: 'PUT', body: formulario });
}

export function removerFotoPerfil(chamarLogado) {
  return chamarLogado('/me/foto-perfil', { method: 'DELETE' });
}

export function listarMeusServicos(chamarLogado) {
  return chamarLogado('/me/servicos');
}

export function criarServico(chamarLogado, dados) {
  return chamarLogado('/servicos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
}

// Se já existir uma categoria parecida ("pintura" x "Pintura"), a API devolve
// a que existe em vez de criar outra: o app não precisa se preocupar com isso.
export function criarCategoria(chamarLogado, nome) {
  return chamarLogado('/categorias', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome }),
  });
}

export function editarServico(chamarLogado, id, alteracoes) {
  return chamarLogado(`/servicos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(alteracoes),
  });
}

export function enviarFotoServico(chamarLogado, servicoId, formulario) {
  return chamarLogado(`/servicos/${servicoId}/fotos`, { method: 'POST', body: formulario });
}

// Exclui o anúncio de vez (diferente de pausar). A API recusa se houver pedido em aberto.
export function excluirServico(chamarLogado, id) {
  return chamarLogado(`/servicos/${id}`, { method: 'DELETE' });
}

export function apagarFotoServico(chamarLogado, servicoId, fotoId) {
  return chamarLogado(`/servicos/${servicoId}/fotos/${fotoId}`, { method: 'DELETE' });
}

// POST /pedidos/{id}/avaliacao: { nota, comentario, pontos_fortes }
export function avaliarPedido(chamarLogado, id, dados) {
  return chamarLogado(`/pedidos/${id}/avaliacao`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
}

// O profissional avalia o cliente (só a nota, de 1 a 5). Devolve o pedido atualizado.
export function avaliarCliente(chamarLogado, id, nota) {
  return chamarLogado(`/pedidos/${id}/avaliacao-cliente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nota }),
  });
}

// motivo: ao recusar ou cancelar, o porquê (aparece no pedido da outra pessoa)
export function mudarStatusDoPedido(chamarLogado, id, novoStatus, motivo = null) {
  return chamarLogado(`/pedidos/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(motivo ? { status: novoStatus, motivo } : { status: novoStatus }),
  });
}

// O prestador chegou: digita o código que o CLIENTE vê no celular dele.
// Código errado -> erro 400 com as tentativas restantes; 5 erros -> 429 e o código é trocado.
export function iniciarPedido(chamarLogado, id, codigo) {
  return chamarLogado(`/pedidos/${id}/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo }),
  });
}

// O cliente quer pagar: a API cria a cobrança e devolve { link_pagamento, pedido }.
// Repare: o app NÃO manda o valor. Quem sabe quanto custa é a API.
// cpf: só no primeiro pagamento (o intermediador exige; a API responde 428 quando falta).
// Ele vai direto para o intermediador: a API não guarda o CPF.
// forma: 'pix_boleto' (sem taxa extra) ou 'cartao' (crédito ou débito, + taxa do cartão).
export function pagarPedido(chamarLogado, id, cpf, forma = 'pix_boleto') {
  return chamarLogado(`/pedidos/${id}/pagamento`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forma, ...(cpf ? { cpf } : {}) }),
  });
}

// As formas de pagar o pedido, com o TOTAL de cada uma (o cliente vê antes de pagar):
// [{ forma, titulo, total, taxa_cartao, disponivel, motivo }]. Sem cartão ligado, só Pix/boleto.
export function opcoesDePagamento(chamarLogado, id) {
  return chamarLogado(`/pedidos/${id}/pagamento/opcoes`);
}

// Voltou da página de pagamento: a API PERGUNTA ao intermediador se foi pago
// (o app nunca diz "paguei"). Devolve o pedido atualizado.
export function verificarPagamento(chamarLogado, id) {
  return chamarLogado(`/pedidos/${id}/pagamento/verificar`, { method: 'POST' });
}

// O cliente diz que o serviço NÃO ficou certo: motivo bem explicado (mínimo 30
// caracteres) + de 1 a 5 fotos do problema. Vai como formulário com arquivos
// (multipart), e não JSON, por causa das fotos. Cada foto: { uri, name, type }.
export function contestarPedido(chamarLogado, id, motivo, fotos) {
  const formulario = new FormData();
  formulario.append('motivo', motivo);
  // O mesmo nome ("fotos") várias vezes = uma LISTA de arquivos para a API
  fotos.forEach((foto, i) => formulario.append('fotos', { ...foto, name: `prova-${i + 1}.jpg` }));
  return chamarLogado(`/pedidos/${id}/contestar`, { method: 'POST', body: formulario });
}

// Fotos do que precisa ser feito (o cliente manda depois de criar o pedido, até 3)
export function mandarFotosDoPedido(chamarLogado, id, fotos) {
  const formulario = new FormData();
  fotos.forEach((foto, i) => formulario.append('fotos', { ...foto, name: `pedido-${i + 1}.jpg` }));
  return chamarLogado(`/pedidos/${id}/fotos`, { method: 'POST', body: formulario });
}

// ---------- Orçamento (pedido pendente) ----------
// O profissional propõe um valor e explica o que inclui. Mandar de novo substitui.
export function enviarOrcamento(chamarLogado, pedidoId, valor, descricao) {
  return chamarLogado(`/pedidos/${pedidoId}/orcamento`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ valor, descricao }),
  });
}

// O cliente aceita (o pedido vira "aceito" com esse preço) ou recusa
export function responderOrcamento(chamarLogado, pedidoId, aceitar) {
  return chamarLogado(`/pedidos/${pedidoId}/orcamento/responder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ aceitar }),
  });
}

// ---------- Combinar o horário ----------
// O profissional propõe outro dia/hora e quanto tempo o trabalho leva
// (data: "2027-01-15T08:00:00", duracaoMinutos: 480). Mandar de novo substitui.
export function proporHorario(chamarLogado, pedidoId, data, duracaoMinutos) {
  return chamarLogado(`/pedidos/${pedidoId}/horario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data, duracao_minutos: duracaoMinutos }),
  });
}

// O cliente aceita (o pedido passa a valer nesse horário) ou recusa
export function responderHorario(chamarLogado, pedidoId, aceitar) {
  return chamarLogado(`/pedidos/${pedidoId}/horario/responder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ aceitar }),
  });
}

// O trabalho vai passar do previsto: o profissional avisa quanto tempo a mais
export function estenderTempo(chamarLogado, pedidoId, minutos) {
  return chamarLogado(`/pedidos/${pedidoId}/estender`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ minutos }),
  });
}

// O prestador responde à contestação (uma vez só): a versão dele, com o mesmo
// mínimo de 30 caracteres, e de 0 a 5 fotos (ex.: o serviço pronto).
export function responderContestacao(chamarLogado, id, resposta, fotos) {
  const formulario = new FormData();
  formulario.append('resposta', resposta);
  fotos.forEach((foto, i) => formulario.append('fotos', { ...foto, name: `resposta-${i + 1}.jpg` }));
  return chamarLogado(`/pedidos/${id}/responder-contestacao`, { method: 'POST', body: formulario });
}

// ---------- Segurança: denunciar e bloquear ----------

// Avisa a equipe sobre alguém. motivo: um da lista (golpe, assedio...);
// descricao: o que aconteceu (mínimo 20 caracteres); pedidoId: opcional.
// A pessoa denunciada nunca fica sabendo quem denunciou.
export function denunciarUsuario(chamarLogado, usuarioId, { motivo, descricao, pedidoId }) {
  return chamarLogado(`/usuarios/${usuarioId}/denunciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo, descricao, pedido_id: pedidoId ?? null }),
  });
}

// [{ usuario_id, nome, bloqueado_em }]
// ---------- Onde atendo ----------
// { cidades: [{ cidade, uf }], bairros_atendidos }: cidades EXTRAS além da que mora
export function lerAreaDeAtendimento(chamarLogado) {
  return chamarLogado('/me/area-atendimento');
}

// PUT: manda a lista INTEIRA (substitui a anterior)
export function salvarAreaDeAtendimento(chamarLogado, area) {
  return chamarLogado('/me/area-atendimento', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(area),
  });
}

// ---------- Localização (aparecer na busca "perto de mim") ----------
// { latitude, longitude, atualizada_em }: tudo null = desligado
export function lerMinhaLocalizacao(chamarLogado) {
  return chamarLogado('/me/localizacao');
}

// Liga (ou atualiza): a API guarda arredondado a ~1 km
export function salvarMinhaLocalizacao(chamarLogado, posicao) {
  return chamarLogado('/me/localizacao', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(posicao),
  });
}

// Desliga: a API apaga a localização
export function apagarMinhaLocalizacao(chamarLogado) {
  return chamarLogado('/me/localizacao', { method: 'DELETE' });
}

// ---------- Painel do profissional ----------
// Ganhos dos últimos 6 meses, a receber, pedidos esperando, nota e visitas
export function verPainel(chamarLogado) {
  return chamarLogado('/me/painel');
}

// Ganhos do profissional: a receber, recebido no mês, últimos 6 meses, cada
// serviço pago e a situação da conta de recebimento
export function verGanhos(chamarLogado) {
  return chamarLogado('/me/ganhos');
}

// Abre a conta de recebimento (subconta no Asaas). Os dados (CPF, nascimento,
// renda, endereço) passam pela API direto para o Asaas: ela não guarda.
// Pede a senha: é a conta para onde vai o dinheiro.
export function abrirContaRecebimento(chamarLogado, dados) {
  return chamarLogado('/me/conta-recebimento', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
}

// Resposta PÚBLICA a uma avaliação recebida (uma vez só)
export function responderAvaliacao(chamarLogado, avaliacaoId, texto) {
  return chamarLogado(`/avaliacoes/${avaliacaoId}/resposta`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto }),
  });
}

// ---------- Agenda ----------
// { padrao: { inicio, fim, pausa_inicio, pausa_fim } | null,
//   dias: [{ data: '2027-01-15', inicio, fim, pausa_inicio, pausa_fim }] }  (minutos: 8h30 = 510)
export function lerAgenda(chamarLogado) {
  return chamarLogado('/me/agenda');
}

export function salvarAgenda(chamarLogado, agenda) {
  return chamarLogado('/me/agenda', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(agenda),
  });
}

// Pública: { tem_agenda, dias: [{ data: '2027-01-15', horarios: ['08:00', '08:30'] }] }
// Com servicoId, só aparecem os começos em que AQUELE serviço cabe inteiro
// (ex.: um serviço de dia inteiro só começa de manhã cedo).
export function horariosLivres(prestadorId, servicoId = null) {
  const filtro = servicoId ? `?servico_id=${servicoId}` : '';
  return chamar(`/prestadores/${prestadorId}/horarios-livres${filtro}`);
}

// ---------- Favoritos ----------
// Os profissionais que a pessoa salvou (só ela vê; o profissional não é avisado)
export function listarFavoritos(chamarLogado) {
  return chamarLogado('/me/favoritos');
}

// PUT/DELETE: tocar duas vezes no coração não dá erro (a API aceita repetir)
export function favoritar(chamarLogado, prestadorId) {
  return chamarLogado(`/me/favoritos/${prestadorId}`, { method: 'PUT' });
}

export function desfavoritar(chamarLogado, prestadorId) {
  return chamarLogado(`/me/favoritos/${prestadorId}`, { method: 'DELETE' });
}

export function listarBloqueios(chamarLogado) {
  return chamarLogado('/me/bloqueios');
}

// Bloqueio vale para os dois lados: sem pedidos novos e sem mensagens entre vocês
export function bloquearUsuario(chamarLogado, usuarioId) {
  return chamarLogado(`/me/bloqueios/${usuarioId}`, { method: 'PUT' });
}

export function desbloquearUsuario(chamarLogado, usuarioId) {
  return chamarLogado(`/me/bloqueios/${usuarioId}`, { method: 'DELETE' });
}

// Fotos vêm da API como "/uploads/abc.jpg": o celular precisa do endereço completo
export function urlDaImagem(caminho) {
  return caminho ? `${API_URL}${caminho}` : null;
}
