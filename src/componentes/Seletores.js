// Seletores de ESTADO e de CIDADE: um "campo" que, ao tocar, abre uma lista.
// Usados no cadastro, em Dados pessoais, em "Complete seu cadastro" e na Busca.
//
// Por que lista, e não digitar? Com texto livre, "Sao Paulo", "são paulo" e
// "S. Paulo" virariam três cidades diferentes, e a busca separaria quem é da
// mesma cidade. A lista é a oficial do IBGE: todo mundo grava o mesmo nome.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { ErroDaApi, listarCidades } from '../api';
import { CORES } from '../config';
import { ESTADOS, nomeDoEstado, simplificar } from '../estados';

// Guarda as cidades de cada estado já baixadas (ex.: SP = 645 cidades).
// Fica FORA do componente para valer para o app todo: abrir a lista de novo
// não baixa tudo outra vez.
const cidadesBaixadas = new Map();

// ---------- Campo que abre a lista (o mesmo visual dos outros campos) ----------
function CampoQueAbre({ rotulo, texto, vazio, desligado, aoTocar, semRotulo }) {
  return (
    <View style={{ marginBottom: semRotulo ? 0 : 16, flex: semRotulo ? 1 : undefined }}>
      {semRotulo ? null : <Text style={estilos.rotulo}>{rotulo}</Text>}
      <Pressable
        style={({ pressed }) => [estilos.seletor, desligado && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}
        onPress={aoTocar}
        disabled={desligado}
        accessibilityRole="button"
        accessibilityLabel={texto ? `${rotulo}: ${texto}. Toque para trocar` : vazio}
        accessibilityState={{ disabled: !!desligado }}
      >
        <Text style={[estilos.textoSeletor, !texto && { color: CORES.textoSecundario }]} numberOfLines={1}>
          {texto || vazio}
        </Text>
        <Ionicons name="chevron-down" size={20} color={CORES.textoSecundario} />
      </Pressable>
    </View>
  );
}

// ---------- A lista que abre de baixo para cima (padrão do iPhone) ----------
function Lista({ visivel, titulo, aoFechar, children }) {
  return (
    <Modal visible={visivel} animationType="slide" presentationStyle="pageSheet" onRequestClose={aoFechar}>
      {/* O fundo do Modal é sempre BRANCO no iPhone: sem esta View com a cor do
          tema, no modo escuro as letras claras sumiam no fundo branco */}
      <View style={estilos.janelaLista}>
        <View style={estilos.cabecalhoLista}>
          <Text style={estilos.tituloLista}>{titulo}</Text>
          <Pressable onPress={aoFechar} hitSlop={10} accessibilityRole="button">
            <Text style={estilos.fechar}>Fechar</Text>
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

function ItemDaLista({ texto, detalhe, marcado, aoTocar }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.itemLista, pressed && { backgroundColor: CORES.borda }]}
      onPress={aoTocar}
      accessibilityRole="button"
      accessibilityState={{ selected: marcado }}
    >
      <Text style={estilos.textoItem}>{texto}</Text>
      {detalhe ? <Text style={estilos.detalheItem}>{detalhe}</Text> : null}
      {marcado ? <Ionicons name="checkmark" size={20} color={CORES.primaria} /> : null}
    </Pressable>
  );
}

// ---------- ESTADO ----------
export function SeletorEstado({ uf, aoEscolher, vazio = 'Escolha seu estado', semRotulo }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <CampoQueAbre
        rotulo="Estado"
        texto={uf ? `${nomeDoEstado(uf)} (${uf})` : ''}
        vazio={vazio}
        aoTocar={() => setAberta(true)}
        semRotulo={semRotulo}
      />
      <Lista visivel={aberta} titulo="Estado" aoFechar={() => setAberta(false)}>
        <FlatList
          data={ESTADOS}
          keyExtractor={([sigla]) => sigla}
          renderItem={({ item: [sigla, nome] }) => (
            <ItemDaLista
              texto={nome}
              detalhe={sigla}
              marcado={sigla === uf}
              aoTocar={() => {
                aoEscolher(sigla);
                setAberta(false);
              }}
            />
          )}
        />
      </Lista>
    </>
  );
}

// ---------- CIDADE (precisa do estado antes) ----------
export function SeletorCidade({ uf, cidade, aoEscolher, vazio = 'Escolha sua cidade', semRotulo }) {
  const [aberta, setAberta] = useState(false);
  const [busca, setBusca] = useState('');
  const [tentativa, setTentativa] = useState(0); // muda para tentar baixar de novo
  // Resposta da última busca, marcada com o estado e a tentativa a que pertence.
  // Trocou de estado ou tocou em "tentar de novo"? A resposta antiga deixa de
  // valer sozinha (cidades e erro abaixo são CALCULADOS, não guardados).
  const pedido = `${uf}#${tentativa}`;
  const [resposta, setResposta] = useState({ pedido: '', lista: null, erro: '' });
  const daVez = resposta.pedido === pedido;
  // Já baixadas antes (de qualquer tela): usa na hora; senão, a resposta da vez
  const cidades = cidadesBaixadas.get(uf) ?? (daVez ? resposta.lista : null); // null = carregando
  const erro = !cidadesBaixadas.has(uf) && daVez ? resposta.erro : '';

  // Baixa as cidades do estado quando a lista abre (se ainda não foram baixadas)
  useEffect(() => {
    if (!aberta || !uf || cidadesBaixadas.has(uf)) return undefined;
    let ativo = true; // se a pessoa fechar/trocar antes de chegar, ignoramos a resposta
    const marca = `${uf}#${tentativa}`;
    listarCidades(uf)
      .then((lista) => {
        // Já guardamos a versão "simplificada" do nome para a busca ficar rápida
        const comBusca = lista.map((c) => ({ ...c, simples: simplificar(c.nome) }));
        cidadesBaixadas.set(uf, comBusca);
        if (ativo) setResposta({ pedido: marca, lista: comBusca, erro: '' });
      })
      .catch((e) => {
        const mensagem = e instanceof ErroDaApi ? e.message : 'Não foi possível carregar as cidades.';
        if (ativo) setResposta({ pedido: marca, lista: null, erro: mensagem });
      });
    return () => {
      ativo = false;
    };
  }, [aberta, uf, tentativa]);

  // Filtra no próprio celular enquanto a pessoa digita: "sao jo" acha "São José..."
  const filtradas = useMemo(() => {
    if (!cidades) return [];
    const alvo = simplificar(busca);
    return alvo ? cidades.filter((c) => c.simples.includes(alvo)) : cidades;
  }, [cidades, busca]);

  function fechar() {
    setAberta(false);
    setBusca('');
  }

  return (
    <>
      <CampoQueAbre
        rotulo="Cidade"
        texto={cidade}
        vazio={uf ? vazio : 'Escolha o estado primeiro'}
        desligado={!uf}
        aoTocar={() => setAberta(true)}
        semRotulo={semRotulo}
      />
      <Lista visivel={aberta} titulo={uf ? `Cidades de ${nomeDoEstado(uf)}` : 'Cidade'} aoFechar={fechar}>
        <View style={estilos.caixaBusca}>
          <Ionicons name="search" size={18} color={CORES.textoSecundario} />
          <TextInput
            style={estilos.entradaBusca}
            value={busca}
            onChangeText={setBusca}
            placeholder="Digite o nome da cidade"
            placeholderTextColor={CORES.textoSecundario}
            autoCorrect={false}
            autoFocus
            clearButtonMode="while-editing"
            accessibilityLabel="Buscar cidade"
          />
        </View>
        {erro ? (
          <View style={estilos.centro}>
            <Text style={estilos.erro}>{erro}</Text>
            <Pressable onPress={() => setTentativa((t) => t + 1)} accessibilityRole="button">
              <Text style={estilos.fechar}>Tentar de novo</Text>
            </Pressable>
          </View>
        ) : !cidades ? (
          <ActivityIndicator color={CORES.primaria} style={{ marginTop: 32 }} />
        ) : (
          <FlatList
            data={filtradas}
            keyExtractor={(c) => String(c.id)}
            keyboardShouldPersistTaps="handled" // toque na cidade funciona com o teclado aberto
            keyboardDismissMode="on-drag"
            ListEmptyComponent={<Text style={estilos.vazio}>Nenhuma cidade com esse nome em {uf}.</Text>}
            renderItem={({ item }) => (
              <ItemDaLista
                texto={item.nome}
                marcado={item.nome === cidade}
                aoTocar={() => {
                  aoEscolher(item.nome);
                  fechar();
                }}
              />
            )}
          />
        )}
      </Lista>
    </>
  );
}

const estilos = StyleSheet.create({
  rotulo: { fontSize: 13, fontWeight: '600', color: CORES.texto, marginBottom: 6 },
  seletor: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
  },
  textoSeletor: { flex: 1, fontSize: 16, color: CORES.texto },
  janelaLista: { flex: 1, backgroundColor: CORES.fundo },
  cabecalhoLista: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 20, borderBottomWidth: 1, borderBottomColor: CORES.borda,
  },
  tituloLista: { fontSize: 18, fontWeight: '700', color: CORES.texto, flex: 1 },
  fechar: { fontSize: 16, color: CORES.primaria, fontWeight: '600' },
  caixaBusca: {
    flexDirection: 'row', alignItems: 'center', gap: 8, margin: 16, marginBottom: 8,
    backgroundColor: CORES.campo, borderRadius: 12, paddingHorizontal: 12,
  },
  entradaBusca: { flex: 1, fontSize: 16, paddingVertical: 11, color: CORES.texto },
  itemLista: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: CORES.borda,
  },
  textoItem: { flex: 1, fontSize: 16, color: CORES.texto },
  detalheItem: { fontSize: 14, color: CORES.textoSecundario },
  centro: { alignItems: 'center', gap: 12, marginTop: 32, paddingHorizontal: 24 },
  erro: { color: CORES.erro, fontSize: 14, textAlign: 'center' },
  vazio: { color: CORES.textoSecundario, textAlign: 'center', marginTop: 24 },
});
