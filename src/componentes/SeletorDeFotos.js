// Escolher algumas fotos ANTES de enviar: miniaturas com "x" para tirar,
// e os botões "Tirar foto" / "Da galeria" até chegar no máximo.
// Usado no novo pedido (mostrar o que precisa ser feito). As fotos ficam só
// no celular até a tela enviar (a lista é controlada por quem usa: fotos/setFotos).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES } from '../config';
import { escolherFoto, SemPermissaoDeCamera } from '../imagens';

export default function SeletorDeFotos({ fotos, setFotos, maximo, desligado = false }) {
  const [preparando, setPreparando] = useState(false);
  const [erro, setErro] = useState('');

  async function adicionar(camera) {
    setErro('');
    try {
      const foto = await escolherFoto({ camera, aoPreparar: () => setPreparando(true) });
      if (foto) setFotos((atuais) => [...atuais, foto].slice(0, maximo));
    } catch (e) {
      setErro(e instanceof SemPermissaoDeCamera ? e.message : 'Não foi possível usar essa foto. Tente outra.');
    } finally {
      setPreparando(false);
    }
  }

  return (
    <View style={{ gap: 10 }}>
      {fotos.length || preparando ? (
        <View style={estilos.grade}>
          {fotos.map((foto, i) => (
            <View key={foto.uri} style={estilos.miniatura}>
              <Image source={{ uri: foto.uri }} style={estilos.imagem} accessibilityLabel={`Foto ${i + 1}`} />
              <Pressable
                style={estilos.remover}
                onPress={() => setFotos((atuais) => atuais.filter((_, j) => j !== i))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remover foto ${i + 1}`}
              >
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {preparando ? (
            <View style={[estilos.miniatura, estilos.centro]}>
              <ActivityIndicator color={CORES.primaria} />
            </View>
          ) : null}
        </View>
      ) : null}
      {fotos.length < maximo ? (
        <View style={estilos.linhaBotoes}>
          <BotaoFoto icone="camera-outline" texto="Tirar foto" onPress={() => adicionar(true)} desligado={preparando || desligado} />
          <BotaoFoto icone="images-outline" texto="Da galeria" onPress={() => adicionar(false)} desligado={preparando || desligado} />
        </View>
      ) : null}
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
    </View>
  );
}

function BotaoFoto({ icone, texto, onPress, desligado }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.botaoFoto, (pressed || desligado) && { opacity: 0.6 }]}
      onPress={onPress}
      disabled={desligado}
      accessibilityRole="button"
    >
      <Ionicons name={icone} size={20} color={CORES.primaria} />
      <Text style={estilos.textoBotaoFoto}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  miniatura: { width: 96, height: 96, borderRadius: 10, overflow: 'hidden', backgroundColor: CORES.borda },
  imagem: { width: '100%', height: '100%' },
  remover: {
    position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center',
  },
  centro: { alignItems: 'center', justifyContent: 'center' },
  linhaBotoes: { flexDirection: 'row', gap: 10 },
  botaoFoto: {
    flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: CORES.primaria, borderRadius: 12, paddingVertical: 12,
  },
  textoBotaoFoto: { color: CORES.primaria, fontSize: 15, fontWeight: '600' },
  erro: { color: CORES.erro, fontSize: 14 },
});
