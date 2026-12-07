// Criar ou editar um serviço ("/minha-area/servico" ou "/minha-area/servico?id=3").
// Uma tela só para as duas coisas: sem id = novo; com id = editar.
// No modo editar aparecem também as FOTOS DOS TRABALHOS e o botão de pausar.
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Pressable, ScrollView,
  StyleSheet, Switch, Text, View,
} from 'react-native';

import {
  apagarFotoServico, criarCategoria, criarServico, editarServico, enviarFotoServico, ErroDaApi,
  listarCategorias, listarMeusServicos, urlDaImagem,
} from '../../api';
import Campo from '../../componentes/Campo';
import { CORES } from '../../config';
import { formatarUnidade } from '../../formatar';
import { escolherFoto, formularioComFoto } from '../../imagens';
import { useSessao } from '../../sessao';

const UNIDADES = ['por_servico', 'por_hora', 'por_dia', 'por_m2'];
const LIMITE_FOTOS = 12;

// "1.500,50" ou "1500.5" -> "1500.50". Devolve null se não for um preço válido.
// Por que texto e não número? Dinheiro em número "quebrado" do JavaScript pode virar
// 0.30000000000000004; mandando texto, a API guarda o valor exato (Decimal).
function lerPreco(texto) {
  let limpo = texto.replace(/\s|R\$/g, '');
  if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.'); // jeito brasileiro
  if (!/^\d+(\.\d{1,2})?$/.test(limpo) || Number(limpo) <= 0) return null;
  return Number(limpo).toFixed(2);
}

// "120.00" (da API) -> "120,00" (para a caixa de texto)
function precoParaTexto(preco) {
  return Number(preco).toFixed(2).replace('.', ',');
}

export default function TelaServico() {
  // id = qual serviço editar; novo = "acabou de ser criado" (mostra a dica das fotos)
  const { id, novo } = useLocalSearchParams();
  const editando = Boolean(id);
  const { chamarLogado } = useSessao();
  const router = useRouter();

  const [categorias, setCategorias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [preco, setPreco] = useState('');
  const [unidade, setUnidade] = useState('por_servico');
  const [categoriaId, setCategoriaId] = useState(null);
  const [ativo, setAtivo] = useState(true);
  const [fotos, setFotos] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erro, setErro] = useState('');
  const [criandoCategoria, setCriandoCategoria] = useState(false);
  const [nomeNovaCategoria, setNomeNovaCategoria] = useState('');
  const [salvandoCategoria, setSalvandoCategoria] = useState(false);

  async function adicionarCategoria() {
    const nome = nomeNovaCategoria.trim();
    if (nome.length < 2) {
      Alert.alert('Nome curto demais', 'Escreva o nome da categoria (pelo menos 2 letras).');
      return;
    }
    setSalvandoCategoria(true);
    try {
      const categoria = await criarCategoria(chamarLogado, nome);
      // Se a API devolveu uma que já existia, ela já está na lista: não repetimos.
      // Se é nova, entra na lista em ordem alfabética (localeCompare entende acento).
      setCategorias((atuais) => (
        atuais.some((c) => c.id === categoria.id)
          ? atuais
          : [...atuais, categoria].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      ));
      setCategoriaId(categoria.id); // já deixa escolhida
      setCriandoCategoria(false);
      setNomeNovaCategoria('');
    } catch (e) {
      Alert.alert('Não deu para criar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    } finally {
      setSalvandoCategoria(false);
    }
  }

  useEffect(() => {
    async function carregar() {
      try {
        // Promise.all: busca as duas coisas AO MESMO TEMPO (mais rápido que uma depois da outra)
        const [listaCategorias, meus] = await Promise.all([
          listarCategorias(),
          editando ? listarMeusServicos(chamarLogado) : Promise.resolve([]),
        ]);
        setCategorias(listaCategorias);
        if (editando) {
          // Buscamos na lista "/me/servicos" porque ela inclui os PAUSADOS
          // (a rota pública /servicos/{id} esconde serviço pausado, de propósito)
          const servico = meus.find((s) => String(s.id) === String(id));
          if (!servico) {
            setErro('Serviço não encontrado.');
            return;
          }
          setTitulo(servico.titulo);
          setDescricao(servico.descricao ?? '');
          setPreco(precoParaTexto(servico.preco));
          setUnidade(servico.unidade_preco);
          setCategoriaId(servico.categoria.id);
          setAtivo(servico.ativo);
          setFotos(servico.fotos);
        }
      } catch (e) {
        setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar.');
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [editando, id, chamarLogado]);

  async function salvar() {
    setErro('');
    const precoApi = lerPreco(preco);
    if (titulo.trim().length < 3) return setErro('Dê um nome ao serviço (pelo menos 3 letras).');
    if (!precoApi) return setErro('Preço inválido. Exemplo: 150,00');
    if (!categoriaId) return setErro('Escolha uma categoria.');

    const dados = {
      titulo: titulo.trim(),
      descricao: descricao.trim() || null,
      preco: precoApi,
      unidade_preco: unidade,
      categoria_id: categoriaId,
    };
    setSalvando(true);
    try {
      if (editando) {
        await editarServico(chamarLogado, id, dados);
        router.back();
      } else {
        const novo = await criarServico(chamarLogado, dados);
        // replace (e não push): troca esta tela pela de edição, para o "voltar"
        // não cair num formulário de "novo serviço" já usado
        router.replace(`/minha-area/servico?id=${novo.id}&novo=1`);
      }
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  // Pausar/reativar vale NA HORA (sem precisar tocar em Salvar): é um interruptor
  async function mudarAtivo(valor) {
    setAtivo(valor); // muda na tela já, para parecer instantâneo...
    try {
      await editarServico(chamarLogado, id, { ativo: valor });
    } catch (e) {
      setAtivo(!valor); // ...e desfaz se a API recusar
      Alert.alert('Não deu para mudar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    }
  }

  async function adicionarFoto() {
    try {
      const foto = await escolherFoto();
      if (!foto) return;
      setEnviandoFoto(true);
      const salva = await enviarFotoServico(chamarLogado, id, formularioComFoto(foto));
      setFotos((atuais) => [...atuais, salva]);
    } catch (e) {
      Alert.alert('Não deu para enviar a foto', e instanceof ErroDaApi ? e.message : 'Tente outra imagem.');
    } finally {
      setEnviandoFoto(false);
    }
  }

  function perguntarApagarFoto(foto) {
    Alert.alert('Apagar esta foto?', 'Ela sai do seu perfil e não dá para desfazer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          try {
            await apagarFotoServico(chamarLogado, id, foto.id);
            setFotos((atuais) => atuais.filter((f) => f.id !== foto.id));
          } catch (e) {
            Alert.alert('Não deu para apagar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
          }
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      {/* Muda o título lá em cima conforme o modo */}
      <Stack.Screen options={{ title: editando ? 'Editar serviço' : 'Novo serviço' }} />

      {carregando ? (
        <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled"
        >
          {novo ? (
            <View style={estilos.aviso}>
              <Text style={estilos.textoAviso}>
                Serviço criado! Agora adicione fotos dos seus trabalhos: perfis com fotos passam mais confiança.
              </Text>
            </View>
          ) : null}

          {/* ---------- Fotos (só depois que o serviço existe) ---------- */}
          {editando ? (
            <View style={{ marginBottom: 24 }}>
              <Text style={estilos.rotulo}>Fotos dos trabalhos ({fotos.length}/{LIMITE_FOTOS})</Text>
              <View style={estilos.grade}>
                {fotos.map((foto) => (
                  <View key={foto.id}>
                    <Image source={{ uri: urlDaImagem(foto.caminho) }} style={estilos.foto} />
                    <Pressable
                      style={estilos.apagarFoto}
                      onPress={() => perguntarApagarFoto(foto)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Apagar foto"
                    >
                      <Text style={estilos.xApagar}>×</Text>
                    </Pressable>
                  </View>
                ))}
                {fotos.length < LIMITE_FOTOS ? (
                  <Pressable
                    style={[estilos.foto, estilos.adicionarFoto]}
                    onPress={adicionarFoto}
                    disabled={enviandoFoto}
                    accessibilityRole="button"
                    accessibilityLabel="Adicionar foto"
                  >
                    {enviandoFoto ? (
                      <ActivityIndicator color={CORES.primaria} />
                    ) : (
                      <Text style={estilos.mais}>+</Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* ---------- Dados do serviço ---------- */}
          <Campo
            rotulo="Nome do serviço"
            valor={titulo}
            aoMudar={setTitulo}
            maxLength={120}
            placeholder="Ex.: Instalação de chuveiro"
          />
          <Campo
            rotulo="Preço (R$)"
            valor={preco}
            aoMudar={setPreco}
            keyboardType="decimal-pad"
            placeholder="150,00"
          />

          <Text style={estilos.rotulo}>Cobrado</Text>
          <View style={estilos.chips}>
            {UNIDADES.map((u) => (
              <Chip key={u} texto={formatarUnidade(u)} ativo={u === unidade} onPress={() => setUnidade(u)} />
            ))}
          </View>

          <Text style={estilos.rotulo}>Categoria</Text>
          <View style={estilos.chips}>
            {categorias.map((c) => (
              <Chip key={c.id} texto={c.nome} ativo={c.id === categoriaId} onPress={() => setCategoriaId(c.id)} />
            ))}
            {!criandoCategoria ? (
              <Chip texto="+ Outra" ativo={false} onPress={() => setCriandoCategoria(true)} />
            ) : null}
          </View>

          {/* Não achou a sua? O prestador cria na hora, sem sair da tela */}
          {criandoCategoria ? (
            <View style={estilos.novaCategoria}>
              <View style={{ flex: 1 }}>
                <Campo
                  rotulo="Nova categoria"
                  valor={nomeNovaCategoria}
                  aoMudar={setNomeNovaCategoria}
                  placeholder="Ex.: Instalação de som automotivo"
                  maxLength={80}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={adicionarCategoria}
                />
              </View>
              <Pressable
                style={({ pressed }) => [estilos.botaoPequeno, pressed && { opacity: 0.7 }]}
                onPress={adicionarCategoria}
                disabled={salvandoCategoria}
                accessibilityRole="button"
              >
                {salvandoCategoria ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={estilos.textoBotaoPequeno}>Adicionar</Text>
                )}
              </Pressable>
            </View>
          ) : null}

          <Campo
            rotulo="Descrição (opcional)"
            valor={descricao}
            aoMudar={setDescricao}
            multiline
            placeholder="O que está incluso, materiais, tempo médio..."
          />

          {editando ? (
            <View style={estilos.linhaAtivo}>
              <View style={{ flex: 1 }}>
                <Text style={estilos.rotulo}>{ativo ? 'Aparecendo na busca' : 'Pausado'}</Text>
                <Text style={estilos.dica}>
                  Pausado, o serviço some da busca mas continua salvo. Bom para férias ou agenda cheia.
                </Text>
              </View>
              <Switch
                value={ativo}
                onValueChange={mudarAtivo}
                trackColor={{ true: CORES.primaria }}
                accessibilityLabel="Serviço ativo"
              />
            </View>
          ) : null}

          {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

          <Pressable
            style={({ pressed }) => [estilos.botao, (pressed || salvando) && { opacity: 0.7 }]}
            onPress={salvar}
            disabled={salvando}
            accessibilityRole="button"
          >
            {salvando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={estilos.textoBotao}>{editando ? 'Salvar alterações' : 'Criar serviço'}</Text>
            )}
          </Pressable>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

function Chip({ texto, ativo, onPress }) {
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
  conteudo: { padding: 20, paddingBottom: 40 },
  aviso: { backgroundColor: CORES.primariaClara, borderRadius: 12, padding: 14, marginBottom: 20 },
  textoAviso: { color: CORES.primaria, fontSize: 14, lineHeight: 20 },
  rotulo: { fontSize: 13, fontWeight: '600', color: CORES.texto, marginBottom: 8 },
  dica: { fontSize: 13, color: CORES.textoSecundario },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  foto: { width: 100, height: 100, borderRadius: 10 },
  adicionarFoto: {
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: CORES.primaria,
    alignItems: 'center', justifyContent: 'center',
  },
  mais: { fontSize: 32, color: CORES.primaria },
  apagarFoto: {
    position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center',
  },
  xApagar: { color: '#FFFFFF', fontSize: 16, lineHeight: 18, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: CORES.borda,
  },
  chipAtivo: { backgroundColor: CORES.primaria, borderColor: CORES.primaria },
  textoChip: { fontSize: 14, color: CORES.texto },
  textoChipAtivo: { color: '#FFFFFF', fontWeight: '600' },
  // alignItems flex-end: o botão fica alinhado com a caixa de texto, não com o rótulo
  novaCategoria: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  botaoPequeno: {
    backgroundColor: CORES.primaria, borderRadius: 12, height: 48,
    paddingHorizontal: 16, justifyContent: 'center', marginBottom: 16,
  },
  textoBotaoPequeno: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  linhaAtivo: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, padding: 14, marginBottom: 16,
  },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  textoBotao: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
