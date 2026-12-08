// Endereço da API Home In Work.
//
// Por que não "127.0.0.1"? Porque, no celular, 127.0.0.1 é o PRÓPRIO celular.
// A API roda no seu computador, então usamos o IP dele na rede de casa.
// Se o IP do computador mudar (acontece quando o roteador reinicia), troque aqui.
// Para descobrir o IP, rode no PowerShell:  ipconfig   (procure "Endereço IPv4")
export const API_URL = 'http://192.168.0.66:8000';

// Cores da marca, num lugar só: mudar aqui muda o app inteiro
export const CORES = {
  primaria: '#1E2B3C', // azul-marinho da marca: botões, links e abas
  primariaClara: '#EEF1F5', // azul bem clarinho: fundo dos "chips" e avatares
  // Dourado da marca. O claro é para desenhos (estrelas grandes); o escuro
  // é para TEXTO, porque o dourado claro some no fundo branco (contraste baixo).
  dourado: '#C9A35A',
  douradoEscuro: '#8C6C2F',
  texto: '#1F1F1F',
  textoSecundario: '#6B6B6B',
  borda: '#DDDDDD',
  erro: '#A32D2D',
  fundo: '#FFFFFF',
};
