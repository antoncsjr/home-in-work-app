// Denunciar e bloquear: o mesmo menu aparece no perfil do prestador e no pedido.
//
// Por que num arquivo próprio? Para as duas telas fazerem EXATAMENTE a mesma
// coisa (mesmos textos, mesma confirmação) sem copiar o código.
import { Alert } from 'react-native';

import { bloquearUsuario, ErroDaApi } from './api';

// Os motivos da API (lista fechada), com o texto que a pessoa vê
export const MOTIVOS_DENUNCIA = [
  { valor: 'golpe', texto: 'Golpe ou cobrança por fora do app' },
  { valor: 'assedio', texto: 'Assédio' },
  { valor: 'comportamento_perigoso', texto: 'Ameaça ou comportamento perigoso' },
  { valor: 'discriminacao', texto: 'Discriminação ou preconceito' },
  { valor: 'perfil_falso', texto: 'Perfil falso' },
  { valor: 'outro', texto: 'Outro motivo' },
];

// Menu "..." com as duas opções. pessoa = { id, nome }; pedidoId é opcional
// (quando vem de um pedido, a denúncia já vai ligada a ele).
export function abrirMenuDeSeguranca({ pessoa, pedidoId, router, chamarLogado, aoBloquear }) {
  Alert.alert(pessoa.nome, 'O que você quer fazer?', [
    {
      text: 'Denunciar',
      onPress: () => router.push({
        pathname: '/denunciar/[usuarioId]',
        params: { usuarioId: pessoa.id, nome: pessoa.nome, pedido: pedidoId ?? '' },
      }),
    },
    {
      text: 'Bloquear',
      style: 'destructive',
      onPress: () => confirmarBloqueio({ pessoa, chamarLogado, aoBloquear }),
    },
    { text: 'Cancelar', style: 'cancel' },
  ]);
}

// Bloquear tem consequência para os dois lados: explicamos ANTES de confirmar
export function confirmarBloqueio({ pessoa, chamarLogado, aoBloquear }) {
  const primeiroNome = pessoa.nome.split(' ')[0];
  Alert.alert(
    `Bloquear ${primeiroNome}?`,
    'Vocês não poderão fazer pedidos um ao outro nem trocar mensagens. '
      + `${primeiroNome} não será avisado(a). Você pode desbloquear quando quiser em Perfil > Pessoas bloqueadas.`,
    [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Bloquear',
        style: 'destructive',
        onPress: async () => {
          try {
            await bloquearUsuario(chamarLogado, pessoa.id);
            Alert.alert('Pronto', `${primeiroNome} foi bloqueado(a).`);
            aoBloquear?.();
          } catch (e) {
            Alert.alert('Não deu para bloquear', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
          }
        },
      },
    ],
  );
}
