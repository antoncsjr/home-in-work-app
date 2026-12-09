import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';

import { enderecoDaApi } from './enderecoApi';

// Endereço da API Home In Work.
//
// Vem da variável EXPO_PUBLIC_API_URL (arquivo .env.local, ou o eas.json na
// hora de gerar o app das lojas). Assim o mesmo código serve para testar em
// casa e para o app publicado, sem editar este arquivo. O prefixo EXPO_PUBLIC_
// é obrigatório: só essas variáveis entram no app (e por isso NUNCA coloque
// senha ou chave nelas: qualquer um que baixar o app consegue ler).
//
// Sem a variável, em desenvolvimento, o app acha sozinho o IP do computador que
// roda o "npx expo start" (veja enderecoApi.js). Por que não "127.0.0.1"? Porque,
// no celular, 127.0.0.1 é o PRÓPRIO celular.
export const API_URL = enderecoDaApi({
  variavel: process.env.EXPO_PUBLIC_API_URL,
  hostUri: Constants.expoConfig?.hostUri,
  dev: __DEV__,
});

// No app publicado, a API precisa ser https: sem o cadeado, senha e dados
// pessoais viajariam abertos pela internet (e as lojas recusam http).
if (!__DEV__ && !API_URL.startsWith('https://')) {
  console.error(`API_URL sem https no app publicado: ${API_URL}`);
}

// ---------- Cores ----------
// Duas paletas: CLARA e ESCURA. A pessoa escolhe no Perfil > Aparência:
// 'sistema' (segue o tema do celular, o padrão), 'claro' ou 'escuro'.
// A escolha é lida quando o app ABRE; ao trocar, o app reinicia sozinho.
// (Por quê? As telas guardam os estilos prontos ao carregar, o que deixa o
// app mais leve; trocar ao vivo exigiria refazer todos.)
//
// A escolha fica guardada só no celular (não vai para a API): é preferência
// de tela, não dado pessoal. getItem (sem Async) lê na hora, antes de
// qualquer tela montar seus estilos.

export const CHAVE_TEMA = 'tema_escolhido';
export const TEMAS = ['sistema', 'claro', 'escuro'];

function lerTemaEscolhido() {
  try {
    const valor = SecureStore.getItem(CHAVE_TEMA);
    return TEMAS.includes(valor) ? valor : 'sistema';
  } catch {
    return 'sistema'; // não deu para ler: segue o celular
  }
}

export const TEMA_ESCOLHIDO = lerTemaEscolhido();

// Avisa o sistema também: assim teclado, alertas e seletores de data
// ficam da mesma cor do app (no navegador essa função não existe)
if (TEMA_ESCOLHIDO !== 'sistema' && typeof Appearance.setColorScheme === 'function') {
  Appearance.setColorScheme(TEMA_ESCOLHIDO === 'escuro' ? 'dark' : 'light');
}

export const MODO_ESCURO = TEMA_ESCOLHIDO === 'sistema'
  ? Appearance.getColorScheme() === 'dark'
  : TEMA_ESCOLHIDO === 'escuro';

// As cores FIXAS da marca (não mudam com o tema): ícone, apresentação, selo.
// São as mesmas da logo (assets/fonte/logo.svg): marinho profundo e ouro vivo.
// Todas as combinações de texto foram conferidas: contraste de 4,5:1 ou mais.
export const MARCA = { azul: '#0F1E3D', dourado: '#E5A93B' };

const CLARA = {
  primaria: '#0F1E3D', // azul-marinho da marca: botões, links e abas
  primariaClara: '#ECF0F8', // azul bem clarinho: fundo dos "chips" e avatares
  // Dourado da marca. O claro é para desenhos (estrelas grandes); o escuro
  // é para TEXTO, porque o dourado claro some no fundo branco (contraste baixo).
  dourado: '#E5A93B',
  douradoEscuro: '#8A5A00',
  douradoClaro: '#FCF1DC', // fundo do selo de verificado
  texto: '#1F1F1F',
  textoSecundario: '#6B6B6B',
  // Texto e ícones POR CIMA de uma cor forte (botão azul, bolinha vermelha)
  sobreCor: '#FFFFFF',
  borda: '#DDDDDD',
  erro: '#A32D2D',
  alertaFundo: '#FCEBEB', // cartão de alerta (ex.: pedido em disputa)
  fundo: '#FFFFFF',
  cartao: '#FFFFFF',
  campo: '#F3F3F3', // fundo de caixas de texto e de abas segmentadas
  pressionado: '#F5F5F5', // linha de lista enquanto o dedo está em cima
  esqueleto: '#E6E8EC', // blocos do carregamento
};

// No escuro, o fundo puxa para o marinho da logo, e o azul-marinho dos botões
// sumiria nele: o DOURADO vira a cor de destaque
// (botões dourados com texto azul-marinho: contraste alto, e continua sendo a marca)
const ESCURA = {
  primaria: '#E5A93B',
  primariaClara: '#1D2A47',
  dourado: '#E5A93B',
  douradoEscuro: '#F0BE5E', // no escuro, o "dourado de texto" precisa ser MAIS claro
  douradoClaro: '#3D3020',
  texto: '#ECEEF1',
  textoSecundario: '#A3AAB5',
  sobreCor: '#0F1E3D',
  borda: '#2A3857',
  erro: '#FF7B72',
  alertaFundo: '#3A2224',
  fundo: '#0C1427',
  cartao: '#15203A',
  campo: '#1B2742',
  pressionado: '#18233D',
  esqueleto: '#222F4D',
};

export const CORES = MODO_ESCURO ? ESCURA : CLARA;
