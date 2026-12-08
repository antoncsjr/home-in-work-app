// Calendário de um mês, com setas para o mês anterior e o próximo.
// Usado em dois lugares:
// - "Minha agenda": o profissional toca nos dias em que vai atender (vários marcados);
// - "Novo pedido": o cliente escolhe UM dia entre os livres do profissional.
// As datas andam como texto "2027-01-15" (fácil de comparar e de mandar para a API).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES } from '../config';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; // começa no domingo, como no Brasil
const NOMES_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

// Date -> "2027-01-15" (no horário local, sem passar por UTC)
export function paraTexto(data) {
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${m}-${d}`;
}

// "2027-01-15" -> Date local (new Date("2027-01-15") seria meia-noite em UTC: o dia errado no Brasil!)
export function deTexto(texto) {
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d);
}

// Os dias de um mês, com "buracos" (null) antes do dia 1 para alinhar com a semana
export function diasDoMes(ano, mes) {
  const primeiro = new Date(ano, mes, 1).getDay();
  const total = new Date(ano, mes + 1, 0).getDate();
  return [
    ...Array(primeiro).fill(null),
    ...Array.from({ length: total }, (_, i) => new Date(ano, mes, i + 1)),
  ];
}

/**
 * marcados:    Set de "AAAA-MM-DD" pintados (cheios)
 * disponiveis: Set opcional de dias com contorno (ex.: dias livres do profissional)
 * podeTocar:   (texto) => bool. Dias que não podem ser tocados ficam apagados
 * aoTocar:     (texto) => void
 * primeiroMes / ultimoMes: Date dentro do primeiro e do último mês que dá para ver
 * aoMudarMes:  opcional, avisa qual mês está na tela ({ ano, mes })
 */
export default function Calendario({
  marcados, disponiveis, podeTocar, aoTocar, primeiroMes, ultimoMes, aoMudarMes,
}) {
  const [visivel, setVisivel] = useState({ ano: primeiroMes.getFullYear(), mes: primeiroMes.getMonth() });
  const indice = (a) => a.ano * 12 + a.mes;
  const minimo = { ano: primeiroMes.getFullYear(), mes: primeiroMes.getMonth() };
  const maximo = { ano: ultimoMes.getFullYear(), mes: ultimoMes.getMonth() };
  const podeVoltar = indice(visivel) > indice(minimo);
  const podeAvancar = indice(visivel) < indice(maximo);

  function mudarMes(passo) {
    const total = indice(visivel) + passo;
    const novo = { ano: Math.floor(total / 12), mes: total % 12 };
    setVisivel(novo);
    aoMudarMes?.(novo);
  }

  const dias = diasDoMes(visivel.ano, visivel.mes);
  // Uma LINHA por semana, sempre com 7 lugares. Antes os dias "quebravam linha"
  // sozinhos (largura de 1/7 cada); no iPhone o arredondamento deixava só 6
  // caberem, e o sábado ia para a linha de baixo: a semana toda ficava torta.
  const semanas = [];
  for (let i = 0; i < dias.length; i += 7) {
    const semana = dias.slice(i, i + 7);
    while (semana.length < 7) semana.push(null);
    semanas.push(semana);
  }
  const hoje = paraTexto(new Date());

  return (
    <View style={estilos.caixa}>
      <View style={estilos.topo}>
        <Seta nome="chevron-back" ativa={podeVoltar} aoTocar={() => mudarMes(-1)} rotulo="Mês anterior" />
        <Text style={estilos.mes}>{MESES[visivel.mes]} {visivel.ano}</Text>
        <Seta nome="chevron-forward" ativa={podeAvancar} aoTocar={() => mudarMes(1)} rotulo="Próximo mês" />
      </View>

      <View style={estilos.linha}>
        {SEMANA.map((letra, i) => (
          <Text key={i} style={estilos.letraSemana}>{letra}</Text>
        ))}
      </View>

      {semanas.map((semana, s) => (
        <View key={s} style={estilos.linha}>
          {semana.map((data, i) => {
            if (!data) {
              return <View key={`vazio-${i}`} style={estilos.celula} />;
            }
            const texto = paraTexto(data);
            const marcado = marcados.has(texto);
            const disponivel = disponiveis?.has(texto);
            const ativo = podeTocar(texto);
            return (
              <View key={texto} style={estilos.celula}>
                <Pressable
                  onPress={() => aoTocar(texto)}
                  disabled={!ativo}
                  style={({ pressed }) => [
                    estilos.dia,
                    disponivel && !marcado && estilos.diaDisponivel,
                    marcado && estilos.diaMarcado,
                    pressed && { opacity: 0.6 },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: marcado, disabled: !ativo }}
                  accessibilityLabel={`${NOMES_SEMANA[data.getDay()]}, ${data.getDate()} de ${MESES[data.getMonth()]}`}
                >
                  <Text
                    style={[
                      estilos.numero,
                      texto === hoje && estilos.numeroHoje,
                      !ativo && estilos.numeroApagado,
                      marcado && estilos.numeroMarcado,
                    ]}
                  >
                    {data.getDate()}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Seta({ nome, ativa, aoTocar, rotulo }) {
  return (
    <Pressable onPress={aoTocar} disabled={!ativa} hitSlop={10} accessibilityRole="button" accessibilityLabel={rotulo}>
      <Ionicons name={nome} size={24} color={ativa ? CORES.primaria : CORES.borda} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  caixa: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 12 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  mes: { fontSize: 17, fontWeight: '700', color: CORES.texto },
  linha: { flexDirection: 'row' },
  letraSemana: {
    flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', color: CORES.textoSecundario,
    marginBottom: 6,
  },
  celula: { flex: 1, aspectRatio: 1, padding: 3 },
  dia: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  diaDisponivel: { borderWidth: 1.5, borderColor: CORES.primaria },
  diaMarcado: { backgroundColor: CORES.primaria },
  numero: { fontSize: 16, color: CORES.texto },
  numeroHoje: { fontWeight: '800', textDecorationLine: 'underline' },
  numeroApagado: { color: CORES.borda },
  numeroMarcado: { color: CORES.sobreCor, fontWeight: '700' },
});
