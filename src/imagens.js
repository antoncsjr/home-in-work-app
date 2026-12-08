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
import { Keyboard } from 'react-native';

const LARGURA_MAXIMA = 1280;

// "Trava" contra toque duplo: enquanto uma escolha está em andamento, outra
// não começa. Sem isso, tocar duas vezes abria a galeria DE NOVO por cima.
let escolhaEmAndamento = false;

// A pessoa não deixou o app usar a câmera: a tela mostra como liberar
export class SemPermissaoDeCamera extends Error {
  constructor() {
    super('Sem permissão para usar a câmera. Libere em Ajustes > Expo Go (ou Home In Work) > Câmera, ou escolha da galeria.');
  }
}

// Devolve { uri, name, type } pronto para o FormData, ou null se a pessoa desistir.
// aoPreparar: chamada logo depois que a pessoa escolhe a foto, para a tela mostrar
// "carregando" enquanto a foto é diminuída (leva 1 a 2 segundos em foto grande).
// camera: true = abre a CÂMERA para tirar a foto na hora (em vez da galeria).
export async function escolherFoto({ quadrada = false, aoPreparar, camera = false } = {}) {
  if (escolhaEmAndamento) return null;
  escolhaEmAndamento = true;
  try {
    // Fecha o teclado ANTES de abrir a galeria. Senão, no iPhone, ele fecha quando a
    // galeria abre e volta quando ela fecha, e a tela "pula" para cima e para baixo.
    Keyboard.dismiss();

    const opcoes = {
      mediaTypes: ['images'],
      allowsEditing: quadrada, // no iPhone, abre um recorte quadrado (bom para foto de rosto)
      quality: 1, // a compressão quem faz é o passo seguinte
    };
    if (camera) {
      // A câmera precisa de permissão (o iPhone pergunta uma vez)
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) throw new SemPermissaoDeCamera();
    }
    const escolha = camera
      ? await ImagePicker.launchCameraAsync(opcoes)
      : await ImagePicker.launchImageLibraryAsync(opcoes);
    if (escolha.canceled) return null;

    aoPreparar?.(); // "?.()" = só chama se a tela tiver passado essa função
    const foto = escolha.assets[0];
    let contexto = ImageManipulator.manipulate(foto.uri);
    // Só diminui foto grande: aumentar uma foto pequena só a deixaria borrada
    if (foto.width > LARGURA_MAXIMA) {
      contexto = contexto.resize({ width: LARGURA_MAXIMA, height: null }); // null = mantém a proporção
    }
    const imagem = await contexto.renderAsync();
    const pronta = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

    return { uri: pronta.uri, name: 'foto.jpg', type: 'image/jpeg' };
  } catch (erro) {
    if (erro instanceof SemPermissaoDeCamera) throw erro; // não é bug: a pessoa disse "não"
    // Aparece no terminal do Expo (no computador): ajuda a achar a causa de um problema
    console.error('Erro ao escolher/preparar a foto:', erro);
    throw erro;
  } finally {
    escolhaEmAndamento = false; // "finally" roda sempre: dando certo, errado ou desistindo
  }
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
