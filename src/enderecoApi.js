// Descobre o endereço da API. Fica separado do config.js para dar para testar.
//
// 1. Tem EXPO_PUBLIC_API_URL (.env.local ou eas.json)? Usa ela. É o caso do app
//    das lojas, que sempre aponta para o servidor de verdade (https).
// 2. Em desenvolvimento, sem a variável: usa o IP do COMPUTADOR que está rodando
//    o "npx expo start". O Expo já sabe esse IP (foi de lá que o celular baixou o
//    app, ex.: "192.168.0.66:8081"); a API roda no mesmo computador, na porta 8000.
//    Assim, se o roteador trocar o IP do computador, o app acompanha sozinho.
// 3. Não deu para descobrir (ex.: modo túnel do Expo): o IP de casa de sempre.
export const PORTA_DA_API = 8000;
export const ENDERECO_PADRAO = `http://192.168.0.66:${PORTA_DA_API}`;

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export function enderecoDaApi({ variavel, hostUri, dev }) {
  if (variavel) return variavel;
  if (dev && hostUri) {
    const ip = hostUri.split(':')[0];
    if (IPV4.test(ip)) return `http://${ip}:${PORTA_DA_API}`;
  }
  return ENDERECO_PADRAO;
}
