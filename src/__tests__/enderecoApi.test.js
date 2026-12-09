import { ENDERECO_PADRAO, enderecoDaApi } from '../enderecoApi';

test('a variável do .env.local ou do eas.json sempre vence', () => {
  expect(enderecoDaApi({ variavel: 'https://api.homeinwork.com.br', hostUri: '192.168.0.10:8081', dev: true }))
    .toBe('https://api.homeinwork.com.br');
});

test('em desenvolvimento, usa o IP do computador que roda o Expo', () => {
  expect(enderecoDaApi({ hostUri: '192.168.1.23:8081', dev: true })).toBe('http://192.168.1.23:8000');
});

test('modo túnel (sem IP) ou sem Expo: volta para o endereço de casa', () => {
  expect(enderecoDaApi({ hostUri: 'abc-anonymous-8081.exp.direct', dev: true })).toBe(ENDERECO_PADRAO);
  expect(enderecoDaApi({ dev: true })).toBe(ENDERECO_PADRAO);
});

test('fora do desenvolvimento, nunca adivinha pelo IP', () => {
  expect(enderecoDaApi({ hostUri: '192.168.1.23:8081', dev: false })).toBe(ENDERECO_PADRAO);
});
