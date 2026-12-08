// Foto PRIVADA (ex.: prova de uma contestação). Diferente das fotos de trabalho,
// ela não tem endereço público: a API só entrega com o cabeçalho de login.
// Por isso mandamos "headers" junto do endereço da imagem.
//
// O access token vence em 30 minutos. Se a foto falhar (401), pedimos à API
// qualquer coisa logada (o chamarLogado renova o token sozinho) e tentamos
// de novo, uma vez só.
import { useState } from 'react';
import { Image } from 'react-native';

import { urlDaImagem } from '../api';
import { useSessao } from '../sessao';

export default function FotoProtegida({ url, style, ...resto }) {
  const { cabecalhoDeLogin, chamarLogado } = useSessao();
  const [tentativa, setTentativa] = useState(0);

  async function aoFalhar() {
    if (tentativa > 0) return; // já tentou de novo: desiste (sem internet, foto apagada...)
    try {
      await chamarLogado('/auth/me'); // força a renovação do token, se ele venceu
    } finally {
      setTentativa(1); // muda a "key": a <Image> é recriada com o cabeçalho novo
    }
  }

  return (
    <Image
      key={tentativa}
      source={{ uri: urlDaImagem(url), headers: cabecalhoDeLogin() }}
      style={style}
      onError={aoFalhar}
      {...resto}
    />
  );
}
