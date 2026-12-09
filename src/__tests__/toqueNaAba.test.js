// "Tocar de novo na aba" (src/toqueNaAba.js): só recarrega quando a pessoa já
// está na tela principal daquela aba.
import { renderHook } from '@testing-library/react-native';

import { useToqueNaAba } from '../toqueNaAba';

const ouvintes = [];
let focada = true;
const navegacao = {
  isFocused: () => focada,
  getParent: () => ({
    addListener: (evento, funcao) => {
      ouvintes.push({ evento, funcao });
      return () => ouvintes.splice(ouvintes.findIndex((o) => o.funcao === funcao), 1);
    },
  }),
};

jest.mock('expo-router', () => ({
  useNavigation: () => navegacao,
  useScrollToTop: jest.fn(),
}));

const tocarNaAba = () => ouvintes.filter((o) => o.evento === 'tabPress').forEach((o) => o.funcao());

beforeEach(() => { ouvintes.length = 0; focada = true; });

test('na tela principal da aba, tocar de novo recarrega e sobe ao topo', async () => {
  const recarregar = jest.fn();
  const lista = { current: null };
  await renderHook(() => useToqueNaAba(lista, recarregar));
  tocarNaAba();
  expect(recarregar).toHaveBeenCalledTimes(1);
  expect(jest.requireMock('expo-router').useScrollToTop).toHaveBeenCalledWith(lista);
});

test('dentro de um pedido (ou vindo de outra aba), o toque só volta: não recarrega', async () => {
  const recarregar = jest.fn();
  await renderHook(() => useToqueNaAba({ current: null }, recarregar));
  focada = false;
  tocarNaAba();
  expect(recarregar).not.toHaveBeenCalled();
});

test('ao sair da tela, para de ouvir os toques', async () => {
  const { unmount } = await renderHook(() => useToqueNaAba({ current: null }, jest.fn()));
  expect(ouvintes).toHaveLength(1);
  await unmount();
  expect(ouvintes).toHaveLength(0);
});
