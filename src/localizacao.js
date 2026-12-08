// Pega onde o celular está, para a busca "perto de mim".
//
// Cuidados (LGPD):
// - só pede a permissão quando a PESSOA escolhe usar a distância (nunca ao abrir o app);
// - só "enquanto o app está em uso" (nada de localização em segundo plano);
// - a posição é ARREDONDADA aqui mesmo, no celular, a ~1 km (2 casas decimais),
//   antes de sair para a internet. A API arredonda de novo, por garantia.
import * as Location from 'expo-location';

export class ErroLocalizacao extends Error {}

const arredondar = (valor) => Math.round(valor * 100) / 100;

export async function pegarPosicaoAproximada() {
  const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new ErroLocalizacao(
      canAskAgain
        ? 'Sem a sua localização não dá para buscar por distância.'
        : 'A localização está bloqueada para o Home In Work. Libere em Ajustes do celular para buscar por distância.',
    );
  }
  try {
    // "Balanced": precisão de quarteirão, mais rápida e gasta menos bateria que o GPS fino
    // (e nós arredondamos a ~1 km de qualquer jeito)
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: arredondar(coords.latitude), longitude: arredondar(coords.longitude) };
  } catch {
    throw new ErroLocalizacao('Não consegui achar sua localização. Confira se o GPS está ligado e tente de novo.');
  }
}
