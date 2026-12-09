// Criar ou editar um serviço ("/servico/editar" ou "/servico/editar?id=3").
// Uma tela só para as duas coisas: sem id = novo; com id = editar.
//
// A ordem do formulário é a MESMA ordem em que o cliente vê o serviço no perfil:
//   1. Categoria (o próprio prestador escreve o que faz)
//   2. Fotos do serviço (a primeira vira a capa)
//   3. Título, em letra grande
//   4. Descrição
//   5. Preço e forma de cobrança
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';

import {
  apagarFotoServico, criarCategoria, criarServico, editarServico, enviarFotoServico, ErroDaApi, excluirServico,
  listarCategorias, listarMeusServicos, urlDaImagem, verTaxa,
} from '../../../../api';
import Campo from '../../../../componentes/Campo';
import { CORES } from '../../../../config';
import { DURACOES, textoDuracao } from '../../../../duracao';
import { confirmar } from '../../../../confirmar';
import {
  calcularRecebimento, formatarPreco, formatarUnidade, lerPreco, textoTaxa,
} from '../../../../formatar';
import { escolherFoto, formularioComFoto } from '../../../../imagens';
import { useSessao } from '../../../../sessao';

const UNIDADES = ['por_servico', 'por_hora', 'por_dia', 'por_m2', 'sob_orcamento'];
const LIMITE_FOTOS = 12;

// "120.00" (da API) -> "120,00" (para a caixa de texto)
function precoParaTexto(preco) {
  return Number(preco).toFixed(2).replace('.', ',');
}

// "Elétrica " -> "eletrica": para comparar sem ligar para acento e maiúscula
// (a mesma regra que a API usa para não criar categoria repetida)
function simplificar(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export default function TelaServico() {
  const { id } = useLocalSearchParams();
  const editando = Boolean(id);
  const { chamarLogado } = useSessao();
  const router = useRouter();

  const [categorias, setCategorias] = useState([]); // as que já existem, para sugerir
  const [carregando, setCarregando] = useState(true);
  const [categoria, setCategoria] = useState(''); // texto livre digitado pelo prestador
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [preco, setPreco] = useState('');
  const [unidade, setUnidade] = useState('por_servico');
  // Quanto tempo o trabalho costuma levar (minutos). null = "a combinar"
  const [duracao, setDuracao] = useState(60);
  const [ativo, setAtivo] = useState(true);
  // Cada foto é de um destes tipos:
  //   já salva na API:          { id, caminho }
  //   escolhida, ainda no celular: { local: true, chave, arquivo }  (serviço novo: sobe ao criar)
  const [fotos, setFotos] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erro, setErro] = useState('');
  const [taxa, setTaxa] = useState(null); // taxa do app (ex.: { percentual: "5" })

  // A taxa vem da API (e não escrita aqui no app): se ela mudar, o app mostra certo sem atualizar
  useEffect(() => {
    verTaxa().then(setTaxa).catch(() => {});
  }, []);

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
          setCategoria(servico.categoria.nome);
          setTitulo(servico.titulo);
          setDescricao(servico.descricao ?? '');
          setPreco(precoParaTexto(servico.preco));
          setUnidade(servico.unidade_preco);
          setDuracao(servico.duracao_minutos === undefined ? 60 : servico.duracao_minutos);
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

  // Sugestões enquanto digita: "pin" -> "Pintura". Ajuda a escolher uma que já
  // existe (assim o cliente acha todos os pintores juntos na mesma categoria).
  const digitado = simplificar(categoria);
  const sugestoes = digitado
    ? categorias
      .filter((c) => simplificar(c.nome).includes(digitado) && simplificar(c.nome) !== digitado)
      .slice(0, 6)
    : [];

  // Transforma o texto da categoria em um id. Se já existe, usa a existente;
  // se não, a API cria (e, se for parecida com outra, devolve a outra).
  async function idDaCategoria() {
    const existente = categorias.find((c) => simplificar(c.nome) === digitado);
    if (existente) return existente.id;
    const nova = await criarCategoria(chamarLogado, categoria.trim());
    return nova.id;
  }

  async function salvar() {
    setErro('');
    const precoApi = lerPreco(preco);
    if (digitado.length < 2) return setErro('Escreva a categoria do serviço. Ex.: Pintura');
    if (titulo.trim().length < 3) return setErro('Escreva o título do serviço (pelo menos 3 letras).');
    if (!precoApi) return setErro('Preço inválido. Exemplo: 150,00');

    setSalvando(true);
    try {
      const dados = {
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        preco: precoApi,
        unidade_preco: unidade,
        duracao_minutos: duracao,
        categoria_id: await idDaCategoria(),
      };

      if (editando) {
        await editarServico(chamarLogado, id, dados);
        router.back();
        return;
      }

      // Serviço novo: primeiro cria, porque a foto precisa do id do serviço.
      // Depois sobe as fotos escolhidas, uma de cada vez.
      const novo = await criarServico(chamarLogado, dados);
      let falharam = 0;
      for (const foto of fotos) {
        try {
          await enviarFotoServico(chamarLogado, novo.id, formularioComFoto(foto.arquivo));
        } catch {
          falharam += 1; // não desistimos das outras por causa de uma
        }
      }
      router.back();
      if (falharam > 0) {
        Alert.alert(
          'Serviço criado',
          `${falharam} foto(s) não subiram. Toque no serviço na sua área para adicionar de novo.`,
        );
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

  // Excluir: diferente de pausar, NÃO tem volta. Por isso pergunta antes.
  async function excluir() {
    const ok = await confirmar({
      titulo: 'Excluir este anúncio?',
      mensagem: 'Ele some da busca, do seu perfil e de "Meus anúncios", junto com as fotos. '
        + 'Não dá para desfazer. Se for só uma pausa, use "Pausado" acima.',
      textoSim: 'Excluir',
      perigoso: true,
    });
    if (!ok) return;
    setExcluindo(true);
    setErro('');
    try {
      await excluirServico(chamarLogado, id);
      // Volta para onde veio (normalmente "Meus anúncios"); sem tela anterior, vai para lá
      if (router.canGoBack()) router.back();
      else router.replace('/conta/servicos');
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não deu para excluir. Tente de novo.');
      setExcluindo(false);
    }
  }

  async function adicionarFoto() {
    if (enviandoFoto) return; // já tem uma foto sendo preparada/enviada
    try {
      // O "carregando" aparece assim que a pessoa escolhe a foto (e não só no envio),
      // para ela saber que o app está trabalhando e não tocar de novo
      const arquivo = await escolherFoto({ aoPreparar: () => setEnviandoFoto(true) });
      if (!arquivo) return;
      if (!editando) {
        // Serviço ainda não existe: guarda no celular e sobe quando tocar em "Criar"
        setFotos((atuais) => [...atuais, { local: true, chave: `${Date.now()}`, arquivo }]);
        return;
      }
      const salva = await enviarFotoServico(chamarLogado, id, formularioComFoto(arquivo));
      setFotos((atuais) => [...atuais, salva]);
    } catch (e) {
      console.error('Erro ao adicionar foto do serviço:', e);
      Alert.alert(
        'Não deu para usar a foto',
        e instanceof ErroDaApi ? e.message : `Tente outra imagem. (${e?.message ?? 'erro desconhecido'})`,
      );
    } finally {
      setEnviandoFoto(false);
    }
  }

  function tirarFoto(foto) {
    if (foto.local) {
      // Ainda não foi para a API: só tira da lista, sem perguntar
      setFotos((atuais) => atuais.filter((f) => f.chave !== foto.chave));
      return;
    }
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

  const capa = fotos[0];
  const enderecoDaFoto = (foto) => (foto.local ? foto.arquivo.uri : urlDaImagem(foto.caminho));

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
          {/* ---------- 1. Categoria: em branco, o prestador escreve ---------- */}
          <Campo
            rotulo="Categoria"
            valor={categoria}
            aoMudar={setCategoria}
            placeholder="Qual tipo de serviço você faz? Ex.: Pintura"
            maxLength={80}
            autoCapitalize="sentences"
          />
          {sugestoes.length > 0 ? (
            <View style={estilos.sugestoes}>
              <Text style={estilos.dica}>Já existe:</Text>
              {sugestoes.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setCategoria(c.nome)}
                  style={estilos.chip}
                  accessibilityRole="button"
                  accessibilityLabel={`Usar categoria ${c.nome}`}
                >
                  <Text style={estilos.textoChip}>{c.nome}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {/* ---------- 2. Fotos: a primeira é a capa, grande ---------- */}
          <Text style={estilos.rotulo}>Foto do serviço</Text>
          {capa ? (
            <View style={{ marginBottom: 8 }}>
              <Image source={{ uri: enderecoDaFoto(capa) }} style={estilos.capa} />
              <BotaoTirar onPress={() => tirarFoto(capa)} />
            </View>
          ) : (
            <Pressable
              style={[estilos.capa, estilos.capaVazia]}
              onPress={adicionarFoto}
              disabled={enviandoFoto}
              accessibilityRole="button"
              accessibilityLabel="Adicionar foto do serviço"
            >
              {enviandoFoto ? (
                <ActivityIndicator color={CORES.primaria} />
              ) : (
                <>
                  <Text style={estilos.mais}>+</Text>
                  <Text style={estilos.textoCapaVazia}>Adicionar foto de um trabalho seu</Text>
                </>
              )}
            </Pressable>
          )}
          {capa ? (
            <View style={estilos.grade}>
              {fotos.slice(1).map((foto) => (
                <View key={foto.id ?? foto.chave}>
                  <Image source={{ uri: enderecoDaFoto(foto) }} style={estilos.miniatura} />
                  <BotaoTirar onPress={() => tirarFoto(foto)} />
                </View>
              ))}
              {fotos.length < LIMITE_FOTOS ? (
                <Pressable
                  style={[estilos.miniatura, estilos.adicionarMais]}
                  onPress={adicionarFoto}
                  disabled={enviandoFoto}
                  accessibilityRole="button"
                  accessibilityLabel="Adicionar mais uma foto"
                >
                  {enviandoFoto ? <ActivityIndicator color={CORES.primaria} /> : <Text style={estilos.mais}>+</Text>}
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* ---------- 3. Título, grande ---------- */}
          <Text style={[estilos.rotulo, { marginTop: 16 }]}>Título</Text>
          <TextInput
            style={estilos.titulo}
            value={titulo}
            onChangeText={setTitulo}
            placeholder="Ex.: Pintura de apartamento"
            placeholderTextColor={CORES.textoSecundario}
            maxLength={120}
            multiline // título comprido quebra a linha em vez de sumir pela lateral
            accessibilityLabel="Título"
          />

          {/* ---------- 4. Descrição ---------- */}
          <Campo
            rotulo="Descrição"
            valor={descricao}
            aoMudar={setDescricao}
            multiline
            placeholder="O que está incluso, materiais, tempo médio, região que atende..."
          />

          {/* ---------- 5. Preço ---------- */}
          <Campo
            rotulo="Preço (R$)"
            valor={preco}
            aoMudar={setPreco}
            keyboardType="decimal-pad"
            placeholder="150,00"
          />
          {/* Transparência: o prestador vê ANTES quanto vai receber de verdade */}
          {taxa !== null && lerPreco(preco) ? (
            <Text style={estilos.dica}>
              Você recebe {formatarPreco(calcularRecebimento(lerPreco(preco), taxa.percentual, taxa.minimo).recebe)}
              {' '}(taxa de {formatarPreco(calcularRecebimento(lerPreco(preco), taxa.percentual, taxa.minimo).taxa)}).{' '}
              {textoTaxa(taxa)}
            </Text>
          ) : null}
          <Text style={estilos.rotulo}>Cobrado</Text>
          <View style={estilos.chips}>
            {UNIDADES.map((u) => {
              const escolhida = u === unidade;
              return (
                <Pressable
                  key={u}
                  onPress={() => setUnidade(u)}
                  style={[estilos.chip, escolhida && estilos.chipAtivo]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: escolhida }}
                >
                  <Text style={[estilos.textoChip, escolhida && estilos.textoChipAtivo]}>{formatarUnidade(u)}</Text>
                </Pressable>
              );
            })}
          </View>
          {unidade === 'sob_orcamento' ? (
            <Text style={{ fontSize: 13, color: CORES.textoSecundario, marginTop: 8, lineHeight: 18 }}>
              O preço acima vira só uma referência (“a partir de”). Em cada pedido você manda um orçamento com o
              valor certo, e o cliente aceita.
            </Text>
          ) : null}

          {/* Duração: a agenda só oferece ao cliente os horários em que o trabalho cabe inteiro */}
          <Text style={[estilos.rotulo, { marginTop: 8 }]}>Quanto tempo leva</Text>
          <View style={estilos.chips}>
            {DURACOES.map((d) => {
              const escolhida = d.valor === duracao;
              return (
                <Pressable
                  key={d.texto}
                  onPress={() => setDuracao(d.valor)}
                  style={[estilos.chip, escolhida && estilos.chipAtivo]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: escolhida }}
                >
                  <Text style={[estilos.textoChip, escolhida && estilos.textoChipAtivo]}>{d.texto}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[estilos.dica, { marginTop: -8, marginBottom: 16, lineHeight: 18 }]}>
            {duracao === null
              ? 'O cliente sugere o dia e o horário, e você combina quanto tempo leva antes de aceitar.'
              : `Na sua agenda, cada pedido deste serviço ocupa ${textoDuracao(duracao)}. Se precisar, você propõe outro horário ou mais tempo no pedido.`}
          </Text>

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
              <ActivityIndicator color={CORES.sobreCor} />
            ) : (
              <Text style={estilos.textoBotao}>{editando ? 'Salvar alterações' : 'Criar serviço'}</Text>
            )}
          </Pressable>

          {editando ? (
            <Pressable
              style={({ pressed }) => [estilos.botaoExcluir, (pressed || excluindo) && { opacity: 0.6 }]}
              onPress={excluir}
              disabled={excluindo}
              accessibilityRole="button"
            >
              {excluindo ? (
                <ActivityIndicator color={CORES.erro} />
              ) : (
                <Text style={estilos.textoExcluir}>Excluir anúncio</Text>
              )}
            </Pressable>
          ) : null}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

// O "×" no canto da foto
function BotaoTirar({ onPress }) {
  return (
    <Pressable
      style={estilos.apagarFoto}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Tirar foto"
    >
      <Text style={estilos.xApagar}>×</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, paddingBottom: 40 },
  rotulo: { fontSize: 13, fontWeight: '600', color: CORES.texto, marginBottom: 8 },
  dica: { fontSize: 13, color: CORES.textoSecundario },
  sugestoes: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8,
    marginTop: -6, marginBottom: 16,
  },
  // Capa: ocupa a largura toda, proporção 4:3 (a mesma de uma foto de celular deitada)
  capa: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14 },
  capaVazia: {
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: CORES.primaria,
    backgroundColor: CORES.primariaClara, alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  textoCapaVazia: { color: CORES.primaria, fontSize: 15, fontWeight: '600' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  miniatura: { width: 76, height: 76, borderRadius: 10 },
  adicionarMais: {
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: CORES.primaria,
    alignItems: 'center', justifyContent: 'center',
  },
  mais: { fontSize: 32, color: CORES.primaria },
  apagarFoto: {
    position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center',
  },
  xApagar: { color: '#FFFFFF', fontSize: 17, lineHeight: 19, fontWeight: '700' },
  // Título em letra grande, do mesmo tamanho que o cliente vai ver no perfil
  titulo: {
    fontSize: 22, fontWeight: '700', color: CORES.texto,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, marginBottom: 16,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: CORES.borda,
  },
  chipAtivo: { backgroundColor: CORES.primaria, borderColor: CORES.primaria },
  textoChip: { fontSize: 14, color: CORES.texto },
  textoChipAtivo: { color: CORES.sobreCor, fontWeight: '600' },
  linhaAtivo: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, padding: 14, marginBottom: 16,
  },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  textoBotao: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
  botaoExcluir: {
    marginTop: 12, paddingVertical: 14, borderRadius: 12, alignItems: 'center',
    borderWidth: 1, borderColor: CORES.borda,
  },
  textoExcluir: { color: CORES.erro, fontSize: 16, fontWeight: '600' },
});
