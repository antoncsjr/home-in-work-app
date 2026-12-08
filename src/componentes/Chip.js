// "Chip": botãozinho redondo de escolha (ex.: filtros da busca).
// Ativo = fundo azul-marinho. O leitor de tela fala "selecionado".
import { Pressable, StyleSheet, Text } from 'react-native';

import { CORES } from '../config';

export default function Chip({ texto, ativo, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[estilos.chip, ativo && estilos.chipAtivo]}
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
    >
      <Text style={[estilos.textoChip, ativo && estilos.textoChipAtivo]}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: CORES.borda,
  },
  chipAtivo: { backgroundColor: CORES.primaria, borderColor: CORES.primaria },
  textoChip: { fontSize: 14, color: CORES.texto },
  textoChipAtivo: { color: CORES.sobreCor, fontWeight: '600' },
});
