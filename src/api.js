// Todas as conversas com a API ficam neste arquivo.
// As telas só chamam funções como entrar(email, senha), sem saber de URLs ou JSON.
// Se a API mudar um endereço, corrigimos só aqui.
import { API_URL } from './config';

// Erro com uma mensagem pronta para mostrar na tela
export class ErroDaApi extends Error {}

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

async function chamar(caminho, opcoes = {}) {
  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, opcoes);
  } catch {
    // fetch só "explode" quando nem chegou na API: Wi-Fi, IP errado, API desligada...
    throw new ErroDaApi('Não foi possível conectar ao servidor. Confira sua internet.');
  }
  if (!resposta.ok) {
    throw new ErroDaApi(await lerErro(resposta));
  }
  return resposta.json();
}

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

// GET /auth/me: quem está logado. O token vai no cabeçalho Authorization.
export function meusDados(tokenDeAcesso) {
  return chamar('/auth/me', {
    headers: { Authorization: `Bearer ${tokenDeAcesso}` },
  });
}
