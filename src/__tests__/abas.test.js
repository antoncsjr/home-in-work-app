// Navegação das abas, como nas redes sociais: cada aba tem a própria pilha e a
// barra fica sempre visível. (Tocar de novo na aba: veja toqueNaAba.test.js.)
import fs from 'fs';
import path from 'path';

import { act, screen } from '@testing-library/react-native';
import { router, Stack, Tabs } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import PilhaDaAba from '../app/(abas)/(inicio,servicos,ganhos,perfil)/_layout';

jest.mock('../componentes/Marca', () => {
  const { Text: Texto } = jest.requireActual('react-native');
  return { SetaDasAbas: () => null, TituloComMarca: ({ children }) => <Texto>{children}</Texto> };
});

const PASTA = path.join(process.cwd(), 'src/app/(abas)/(inicio,servicos,ganhos,perfil)');
// Todas as telas da pasta compartilhada (pedido/[id], conta/editar...), lidas do disco
function telasCompartilhadas() {
  const arquivos = [];
  (function listar(dir, prefixo) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      if (item.isDirectory()) listar(path.join(dir, item.name), `${prefixo}${item.name}/`);
      else if (item.name !== '_layout.js') arquivos.push(`${prefixo}${item.name.replace(/\.js$/, '')}`);
    }
  }(PASTA, ''));
  return arquivos;
}

function principal(nome) {
  return function TelaPrincipal() {
    return <Text>{nome}</Text>;
  };
}

// As mesmas opções da barra de abas de verdade ((abas)/_layout.js)
const Abas = () => (
  <Tabs backBehavior="history" screenOptions={{ headerShown: false, popToTopOnBlur: true }}>
    <Tabs.Screen name="(inicio)" options={{ title: 'Início' }} />
    <Tabs.Screen name="(servicos)" options={{ title: 'Serviços' }} />
    <Tabs.Screen name="(ganhos)" options={{ title: 'Ganhos' }} />
    <Tabs.Screen name="(perfil)" options={{ title: 'Perfil' }} />
  </Tabs>
);

async function abrirApp() {
  const C = '(abas)/(inicio,servicos,ganhos,perfil)';
  await renderRouter({
    _layout: () => <Stack><Stack.Screen name="(abas)" options={{ headerShown: false }} /></Stack>,
    '(abas)/_layout': Abas,
    [`${C}/_layout`]: PilhaDaAba,
    '(abas)/(inicio)/index': principal('TELA INICIO'),
    '(abas)/(servicos)/pedidos': principal('TELA SERVICOS'),
    '(abas)/(ganhos)/ganhos': principal('TELA GANHOS'),
    '(abas)/(perfil)/perfil': principal('TELA PERFIL'),
    // Cada tela da pilha vira um texto simples com o nome dela
    ...Object.fromEntries(telasCompartilhadas().map((t) => [`${C}/${t}`, principal(`TELA ${t}`)])),
  }, { initialUrl: '/' });
}

test('o pedido aberto pela aba Serviços abre DENTRO dela', async () => {
  await abrirApp();
  await act(async () => router.navigate('/pedidos'));
  await act(async () => router.push('/pedido/5'));
  expect(screen.getByText('TELA pedido/[id]')).toBeTruthy();
  expect(screen).toHaveSegments(['(abas)', '(servicos)', 'pedido', '[id]']);
});

test('o perfil aberto pelo Início fica no Início', async () => {
  await abrirApp();
  await act(async () => router.push('/prestador/7'));
  expect(screen).toHaveSegments(['(abas)', '(inicio)', 'prestador', '[id]']);
});

test('toda tela da pasta compartilhada está declarada na pilha (senão ela não abre)', () => {
  const fonte = fs.readFileSync(path.join(PASTA, '_layout.js'), 'utf8');
  const declaradas = [...fonte.matchAll(/<Stack\.Screen name="([^"]+)"/g)].map((m) => m[1]);
  expect(telasCompartilhadas().filter((t) => !declaradas.includes(t))).toEqual([]);
});
