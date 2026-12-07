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
  } catch {
    // corpo vazio ou que não é JSON: usamos a mensagem genérica abaixo
  }
  return `Algo deu errado (código ${resposta.status}). Tente de novo.`;
}

export async function chamar(caminho, opcoes = {}) {
  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, opcoes);
  } catch {
    // fetch só "explode" quando nem chegou na API: Wi-Fi, IP errado, API desligada...
    throw new ErroDaApi('Não foi possível conectar ao servidor. Confira sua internet.', 0);
  }
  if (!resposta.ok) {
    throw new ErroDaApi(await lerErro(resposta), resposta.status);
  }
  // 204 = "deu certo, mas não tenho nada para devolver" (ex.: logout)
  if (resposta.status === 204) return null;
  return resposta.json();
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

// Monta "?categoria_id=1&ordenar=melhor_avaliados" ignorando os filtros vazios
export function buscarServicos(filtros = {}) {
  const partes = Object.entries(filtros)
    .filter(([, valor]) => valor !== undefined && valor !== null && valor !== '')
    .map(([chave, valor]) => `${chave}=${encodeURIComponent(valor)}`);
  const consulta = partes.length ? `?${partes.join('&')}` : '';
  return chamar(`/servicos${consulta}`);
}

export function perfilDoPrestador(id) {
  return chamar(`/prestadores/${id}`);
}

// Fotos vêm da API como "/uploads/abc.jpg": o celular precisa do endereço completo
export function urlDaImagem(caminho) {
  return caminho ? `${API_URL}${caminho}` : null;
}
