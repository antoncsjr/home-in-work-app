import { Appearance } from 'react-native';

// Endereço da API Home In Work.
//
// Por que não "127.0.0.1"? Porque, no celular, 127.0.0.1 é o PRÓPRIO celular.
// A API roda no seu computador, então usamos o IP dele na rede de casa.
// Se o IP do computador mudar (acontece quando o roteador reinicia), troque aqui.
// Para descobrir o IP, rode no PowerShell:  ipconfig   (procure "Endereço IPv4")
export const API_URL = 'http://192.168.0.66:8000';

// ---------- Cores ----------
// Duas paletas: CLARA e ESCURA. O app segue o tema do iPhone (Ajustes >
// Tela e Brilho), lido quando o app ABRE: trocou o tema com o app aberto,
// feche e abra de novo. (Por quê? As telas guardam os estilos prontos ao
// carregar, o que deixa o app mais leve; trocar ao vivo exigiria refazer todos.)

export const MODO_ESCURO = Appearance.getColorScheme() === 'dark';

// As cores FIXAS da marca (não mudam com o tema): ícone, apresentação, selo
export const MARCA = { azul: '#1E2B3C', dourado: '#C9A35A' };

const CLARA = {
  primaria: '#1E2B3C', // azul-marinho da marca: botões, links e abas
  primariaClara: '#EEF1F5', // azul bem clarinho: fundo dos "chips" e avatares
  // Dourado da marca. O claro é para desenhos (estrelas grandes); o escuro
  // é para TEXTO, porque o dourado claro some no fundo branco (contraste baixo).
  dourado: '#C9A35A',
  douradoEscuro: '#8C6C2F',
  douradoClaro: '#F6EEDC', // fundo do selo de verificado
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

// No escuro, o azul-marinho sumiria no fundo: o DOURADO vira a cor de destaque
// (botões dourados com texto azul-marinho: contraste alto, e continua sendo a marca)
const ESCURA = {
  primaria: '#C9A35A',
  primariaClara: '#26303D',
  dourado: '#C9A35A',
  douradoEscuro: '#D9B877', // no escuro, o "dourado de texto" precisa ser MAIS claro
  douradoClaro: '#3A3224',
  texto: '#ECEEF1',
  textoSecundario: '#A3AAB5',
  sobreCor: '#12171F',
  borda: '#333C48',
  erro: '#FF7B72',
  alertaFundo: '#3A2224',
  fundo: '#12171F',
  cartao: '#1B222C',
  campo: '#222A35',
  pressionado: '#1F2731',
  esqueleto: '#29313C',
};

export const CORES = MODO_ESCURO ? ESCURA : CLARA;
