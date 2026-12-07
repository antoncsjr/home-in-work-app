// Endereço da API Home In Work.
//
// Por que não "127.0.0.1"? Porque, no celular, 127.0.0.1 é o PRÓPRIO celular.
// A API roda no seu computador, então usamos o IP dele na rede de casa.
// Se o IP do computador mudar (acontece quando o roteador reinicia), troque aqui.
// Para descobrir o IP, rode no PowerShell:  ipconfig   (procure "Endereço IPv4")
export const API_URL = 'http://192.168.0.66:8000';

// Cores da marca, num lugar só: mudar aqui muda o app inteiro
export const CORES = {
  primaria: '#0F6E56', // verde do botão principal
  primariaClara: '#E1F5EE', // fundo dos "chips" e avatares
  texto: '#1F1F1F',
  textoSecundario: '#6B6B6B',
  borda: '#DDDDDD',
  erro: '#A32D2D',
  fundo: '#FFFFFF',
};
