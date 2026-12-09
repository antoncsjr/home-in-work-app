// Tocar na aba em que você JÁ está (como no Instagram e no Facebook):
//   - dentro de um pedido, perfil...: volta para a tela principal da aba
//     (isso a pilha da aba já faz sozinha);
//   - já na tela principal: sobe a lista até o topo E recarrega, para mostrar
//     o que há de novo.
//
// Uso, na tela principal de uma aba:
//   const lista = useRef(null);
//   useToqueNaAba(lista, recarregar);
//   <FlatList ref={lista} ... />
import { useNavigation, useScrollToTop } from 'expo-router';
import { useEffect, useRef } from 'react';

export function useToqueNaAba(lista, aoTocarDeNovo) {
  // Sobe a lista até o topo (o próprio Expo Router sabe fazer isso)
  useScrollToTop(lista);

  // A função mais recente, sem precisar refazer o "ouvinte" a cada desenho da tela
  const acao = useRef(aoTocarDeNovo);
  useEffect(() => {
    acao.current = aoTocarDeNovo;
  });

  const navigation = useNavigation();
  useEffect(() => {
    // Logo acima desta tela está a pilha da aba; a "navegação" dela é a do botão
    // da aba na barra. É nela que chega o aviso "tocaram neste botão" (tabPress).
    const aba = navigation.getParent();
    if (!aba) return undefined;
    return aba.addListener('tabPress', () => {
      // Só quando a pessoa já está NESTA tela (e não vindo de outra aba,
      // nem dentro de um pedido: aí o toque só volta para cá)
      if (navigation.isFocused()) acao.current?.();
    });
  }, [navigation]);
}
