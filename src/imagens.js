// Escolher uma foto da galeria e prepará-la para enviar à API.
//
// Por que "preparar"? Fotos de celular são ENORMES (às vezes 4000 px e 5 MB ou mais)
// e o iPhone salva em HEIC, um formato que a nossa API não aceita.
// Então, antes de enviar:
//   1. diminuímos para no máximo 1280 px de largura (sobra para ver bem na tela);
//   2. salvamos como JPEG com 80% de qualidade.
// Resultado: uma foto de umas centenas de KB, que sobe rápido até no 4G
// e passa na validação da API (JPG/PNG/WEBP, até 5 MB).
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const LARGURA_MAXIMA = 1280;

// Devolve { uri, name, type } pronto para o FormData, ou null se a pessoa desistir
export async function escolherFoto({ quadrada = false } = {}) {
  const escolha = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: quadrada, // no iPhone, abre um recorte quadrado (bom para foto de rosto)
    quality: 1, // a compressão quem faz é o passo seguinte
  });
  if (escolha.canceled) return null;

  const foto = escolha.assets[0];
  let contexto = ImageManipulator.manipulate(foto.uri);
  // Só diminui foto grande: aumentar uma foto pequena só a deixaria borrada
  if (foto.width > LARGURA_MAXIMA) {
    contexto = contexto.resize({ width: LARGURA_MAXIMA, height: null }); // null = mantém a proporção
  }
  const imagem = await contexto.renderAsync();
  const pronta = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  return { uri: pronta.uri, name: 'foto.jpg', type: 'image/jpeg' };
}

// Monta o "formulário com arquivo" (multipart/form-data) que a API espera
export function formularioComFoto(foto, extras = {}) {
  const formulario = new FormData();
  // No React Native, um arquivo no FormData é um objeto { uri, name, type }
  formulario.append('arquivo', foto);
  Object.entries(extras).forEach(([chave, valor]) => {
    if (valor) formulario.append(chave, valor);
  });
  return formulario;
}
