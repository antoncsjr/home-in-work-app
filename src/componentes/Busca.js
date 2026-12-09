// Busca do app: procura pelo NOME do profissional ou pelo SERVIÇO (ex.: "João", "pintura").
// Não é uma aba própria: ela abre DENTRO do Início quando a pessoa toca na barra
// de busca (ou numa categoria). Assim os Filtros só aparecem para quem está
// buscando, e o Início continua limpo para quem só quer olhar.
//
// Tela limpa: a barra de busca (com "Cancelar" para voltar ao Início) e dois botões, "Filtros" e "Ordenar".
// Cada um abre um painel por cima da tela:
//  - Filtros: onde procurar (minha cidade, perto de mim até X km, estado e cidade,
//    região do Brasil ou todo o Brasil), preço, avaliação e perfis verificados. As escolhas só valem
//    ao tocar em "Ver resultados" (assim a lista não fica pulando a cada toque).
//  - Ordenar: tocou numa ordem, ela já vale e o painel fecha.
// Embaixo dos botões, uma linha discreta diz onde a busca está olhando.
//
// Os resultados vêm de 20 em 20: rolou até o fim, carrega mais. E aparecem
// enquanto a pessoa digita; a cidade já vem marcada com a dela (o mais comum é
// querer alguém perto).
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { buscarServicos, ErroDaApi } from '../api';
import CartaoServico from './CartaoServico';
import Chip from './Chip';
import { SeletorCidade, SeletorEstado } from './Seletores';
import Esqueleto from './Esqueleto';
import { CORES } from '../config';
import { nomeDoEstado } from '../estados';
import { ErroLocalizacao, pegarPosicaoAproximada } from '../localizacao';
import { useSessao } from '../sessao';

// Esperar a pessoa parar de digitar antes de buscar ("debounce").
// Sem isso, digitar "pintura" faria 7 buscas, uma por letra.
const ESPERA_AO_DIGITAR_MS = 400;
const POR_PAGINA = 20; // o mesmo padrão da API

const ORDENS = [
  { valor: 'melhor_avaliados', texto: 'Melhor avaliados', icone: 'star-outline' },
  { valor: 'mais_avaliados', texto: 'Mais avaliados', icone: 'chatbubbles-outline' },
  { valor: 'menor_preco', texto: 'Menor preço', icone: 'arrow-down-outline' },
  { valor: 'maior_preco', texto: 'Maior preço', icone: 'arrow-up-outline' },
  { valor: 'recentes', texto: 'Mais novos', icone: 'sparkles-outline' },
  // Só aparece na busca "perto de mim" (sem saber onde você está, não há "mais perto")
  { valor: 'mais_perto', texto: 'Mais perto', icone: 'navigate-outline', soPerto: true },
];
const ORDEM_PADRAO = 'melhor_avaliados';

// Até quantos km de você, na busca "perto de mim"
const RAIOS_KM = [5, 10, 20, 50];

// As 5 regiões do IBGE. A API sabe quais estados ficam em cada uma.
const REGIOES = [
  { valor: 'norte', texto: 'Norte' },
  { valor: 'nordeste', texto: 'Nordeste' },
  { valor: 'centro_oeste', texto: 'Centro-Oeste' },
  { valor: 'sudeste', texto: 'Sudeste' },
  { valor: 'sul', texto: 'Sul' },
];

const FAIXAS_DE_PRECO = [
  { valor: null, texto: 'Qualquer preço' },
  { valor: 'ate100', texto: 'Até R$ 100', preco_max: 100 },
  { valor: '100a300', texto: 'R$ 100 a 300', preco_min: 100, preco_max: 300 },
  { valor: 'acima300', texto: 'Acima de R$ 300', preco_min: 300 },
];

// Os filtros escolhidos, num objeto só (fica fácil copiar para o painel e voltar).
// onde: 'minha' = minha cidade | 'perto' = até raioKm de onde estou
//       'outra' = um estado (e, se quiser, uma cidade dele)
//       'regiao' = uma região do Brasil | 'todas' = todo o Brasil
// posicao: { latitude, longitude } aproximados, só na memória (nunca é salva no celular)
function filtrosIniciais(usuario) {
  return {
    onde: usuario.cidade?.trim() ? 'minha' : 'todas',
    regiao: 'nordeste',
    raioKm: 10,
    posicao: null,
    uf: usuario.uf || '',
    cidade: '',
    faixa: null,
    soBemAvaliados: false,
    soVerificados: false,
  };
}

// A frase da linha "onde estou procurando", embaixo dos botões
function descreverOnde(f, usuario) {
  if (f.onde === 'minha') return `${usuario.cidade?.trim()} - ${usuario.uf}`;
  if (f.onde === 'perto') return `Até ${f.raioKm} km de você`;
  if (f.onde === 'outra') {
    if (!f.uf) return 'Todo o Brasil';
    return f.cidade ? `${f.cidade} - ${f.uf}` : `Todo o estado de ${nomeDoEstado(f.uf)}`;
  }
  if (f.onde === 'regiao') return `Região ${REGIOES.find((r) => r.valor === f.regiao)?.texto}`;
  return 'Todo o Brasil';
}

// categoria: { id, nome } quando a busca foi aberta tocando numa categoria do Início
//   (o "x" do chip chama aoTirarCategoria). aoSair: volta para o Início.
export default function Busca({ categoria, aoTirarCategoria, aoSair }) {
  const { usuario } = useSessao();
  const minhaCidade = usuario.cidade?.trim() || '';
  const categoriaId = categoria?.id ?? null;
  const nomeCategoria = categoria?.nome;

  // Botão "voltar" do Android: sai da busca e volta ao Início (em vez de fechar o app)
  useEffect(() => {
    const assinatura = BackHandler.addEventListener('hardwareBackPress', () => {
      aoSair();
      return true; // "já tratei": o Android não faz mais nada
    });
    return () => assinatura.remove();
  }, [aoSair]);

  const [texto, setTexto] = useState('');
  const [palavras, setPalavras] = useState(''); // o texto "assentado", que vai para a API
  const [escolhas, setEscolhas] = useState(() => filtrosIniciais(usuario));
  const [ordenar, setOrdenar] = useState(ORDEM_PADRAO);
  const [painel, setPainel] = useState(null); // null | 'filtros' | 'ordem'
  const [resultados, setResultados] = useState([]);
  // De QUAIS filtros é a última resposta que chegou (e se deu erro). Enquanto
  // ela não for dos filtros atuais, estamos "carregando": calculado, sem
  // precisar ligar/desligar um estado a cada busca.
  const [resposta, setResposta] = useState({ de: null, erro: '' });
  // Paginação: em que página estamos e se a API ainda tem mais para mandar
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);

  // Debounce: cada letra digitada "reinicia o relógio"; só busca quando passa
  // 400 ms sem digitar. O "return" limpa o relógio anterior.
  useEffect(() => {
    const relogio = setTimeout(() => setPalavras(texto.trim()), ESPERA_AO_DIGITAR_MS);
    return () => clearTimeout(relogio);
  }, [texto]);

  // Numeramos cada busca. Se a resposta de uma busca ANTIGA chegar depois da
  // nova (a internet às vezes troca a ordem), ela é ignorada. Sem isso, a tela
  // poderia mostrar o resultado de "pin" mesmo depois de você digitar "pintura".
  const ultimaBusca = useRef(0);

  const filtros = useMemo(() => {
    const { onde } = escolhas;
    const faixa = FAIXAS_DE_PRECO.find((f) => f.valor === escolhas.faixa);
    const perto = onde === 'perto' && escolhas.posicao;
    return {
      q: palavras,
      categoria_id: categoriaId,
      // A cidade sempre vai com o estado (há cidades com o mesmo nome em estados diferentes)
      cidade: onde === 'minha' ? minhaCidade : onde === 'outra' ? escolhas.cidade : '',
      uf: onde === 'minha' ? usuario.uf || '' : onde === 'outra' ? escolhas.uf : '',
      regiao: onde === 'regiao' ? escolhas.regiao : null,
      perto_lat: perto ? escolhas.posicao.latitude : null,
      perto_lon: perto ? escolhas.posicao.longitude : null,
      raio_km: perto ? escolhas.raioKm : null,
      // "Mais perto" só existe com a localização (a API recusaria sem ela)
      ordenar: ordenar === 'mais_perto' && !perto ? ORDEM_PADRAO : ordenar,
      preco_min: faixa?.preco_min,
      preco_max: faixa?.preco_max,
      nota_minima: escolhas.soBemAvaliados ? 4 : null,
      verificados: escolhas.soVerificados ? true : null,
      limite: POR_PAGINA,
    };
  }, [palavras, categoriaId, escolhas, ordenar, minhaCidade, usuario.uf]);

  // Quantos filtros além do "onde" estão ligados (o número no botão "Filtros")
  const filtrosLigados = (escolhas.faixa ? 1 : 0) + (escolhas.soBemAvaliados ? 1 : 0) + (escolhas.soVerificados ? 1 : 0);

  const carregando = resposta.de !== filtros;
  const erro = carregando ? '' : resposta.erro;

  // Busca de novo sempre que algum filtro muda
  useEffect(() => {
    const numero = ++ultimaBusca.current; // só a resposta da busca mais nova vale
    buscarServicos({ ...filtros, pagina: 1 })
      .then((encontrados) => {
        if (numero !== ultimaBusca.current) return;
        setResultados(encontrados);
        setPagina(1);
        // Veio uma página CHEIA? Talvez exista a próxima.
        setTemMais(encontrados.length === POR_PAGINA);
        setResposta({ de: filtros, erro: '' });
      })
      .catch((e) => {
        if (numero !== ultimaBusca.current) return;
        setResposta({ de: filtros, erro: e instanceof ErroDaApi ? e.message : 'Não foi possível buscar.' });
      });
  }, [filtros]);

  // A pessoa chegou perto do fim da lista: pede a próxima página e junta embaixo
  async function carregarMais() {
    if (!temMais || carregandoMais || carregando) return;
    const numero = ultimaBusca.current; // se um filtro mudar no meio, a resposta é ignorada
    setCarregandoMais(true);
    try {
      const proxima = await buscarServicos({ ...filtros, pagina: pagina + 1 });
      if (numero === ultimaBusca.current) {
        // Sem repetir: se alguém anunciou algo novo nesse meio tempo, um item poderia vir duas vezes
        setResultados((atuais) => {
          const jaTem = new Set(atuais.map((s) => s.id));
          return [...atuais, ...proxima.filter((s) => !jaTem.has(s.id))];
        });
        setPagina((p) => p + 1);
        setTemMais(proxima.length === POR_PAGINA);
      }
    } catch {
      // Falhou? Fica como está; rolar de novo tenta outra vez
    } finally {
      setCarregandoMais(false);
    }
  }

  const ordemAtual = ORDENS.find((o) => o.valor === ordenar);

  const cabecalho = (
    <View>
      <View style={estilos.linhaBusca}>
        <View style={estilos.caixaBusca}>
          <Ionicons name="search" size={20} color={CORES.textoSecundario} />
          <TextInput
            // Tocou na barra do Início: o teclado já abre. Veio de uma categoria: não
            // (a pessoa quer ver os resultados, não digitar)
            autoFocus={!categoria}
            style={estilos.entradaBusca}
            value={texto}
            onChangeText={setTexto}
            placeholder="Nome do profissional ou serviço"
            placeholderTextColor={CORES.textoSecundario}
            returnKeyType="search"
            onSubmitEditing={() => setPalavras(texto.trim())} // "Buscar" do teclado: busca na hora
            autoCorrect={false}
            clearButtonMode="while-editing" // o "x" para apagar (iPhone)
            accessibilityLabel="Buscar pelo nome do profissional ou pelo serviço"
          />
        </View>
        <Pressable onPress={aoSair} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancelar a busca e voltar ao Início">
          <Text style={estilos.cancelar}>Cancelar</Text>
        </Pressable>
      </View>

      <View style={estilos.linhaBotoes}>
        <BotaoPainel
          icone="options-outline"
          texto={filtrosLigados > 0 ? `Filtros (${filtrosLigados})` : 'Filtros'}
          ativo={filtrosLigados > 0}
          aoTocar={() => setPainel('filtros')}
        />
        <BotaoPainel
          icone="swap-vertical"
          texto={ordemAtual.texto}
          ativo={ordenar !== ORDEM_PADRAO}
          aoTocar={() => setPainel('ordem')}
          dica="Muda a ordem dos resultados"
        />
      </View>

      {categoriaId ? (
        <Pressable
          style={({ pressed }) => [estilos.chipCategoria, pressed && { opacity: 0.7 }]}
          onPress={aoTirarCategoria}
          accessibilityRole="button"
          accessibilityLabel={`Tirar o filtro de categoria ${nomeCategoria ?? ''}`}
        >
          <Text style={estilos.textoChipCategoria}>{nomeCategoria ?? 'Categoria'}</Text>
          <Ionicons name="close" size={16} color={CORES.sobreCor} />
        </Pressable>
      ) : null}

      <View style={estilos.linhaOnde}>
        <Ionicons name="location-outline" size={15} color={CORES.textoSecundario} />
        <Text style={estilos.textoOnde} numberOfLines={1}>
          {descreverOnde(escolhas, usuario)}
          {carregando
            ? ' · buscando...'
            // Com paginação não sabemos o total: "20+" quando ainda há mais
            : ` · ${resultados.length}${temMais ? '+' : ''} resultado${resultados.length === 1 && !temMais ? '' : 's'}`}
        </Text>
      </View>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
    </View>
  );

  return (
    <>
      <FlatList
        style={estilos.tela}
        contentContainerStyle={estilos.lista}
        keyboardShouldPersistTaps="handled" // tocar num botão com o teclado aberto já funciona
        keyboardDismissMode="on-drag" // rolar a lista fecha o teclado
        // Os resultados antigos ficam na tela enquanto a nova busca carrega (sem "piscar")
        data={resultados}
        keyExtractor={(servico) => String(servico.id)}
        ListHeaderComponent={cabecalho}
        ListEmptyComponent={
          carregando ? (
            <Esqueleto formato="cartao" quantidade={6} style={{ padding: 0 }} />
          ) : !erro ? (
            <Text style={estilos.vazio}>
              {escolhas.onde === 'perto'
                // Só aparece quem ATIVOU a localização no perfil: avisar evita achar que o app quebrou
                ? 'Ninguém encontrado nessa distância. Só aparecem profissionais que ativaram a busca por '
                  + 'distância no perfil. Tente um raio maior ou procure na sua cidade nos Filtros.'
                : 'Nada encontrado. Tente outro nome ou serviço, ou procure em todo o Brasil nos Filtros.'}
            </Text>
          ) : null
        }
        renderItem={({ item }) => <CartaoServico servico={item} />}
        // Faltando meia tela para o fim, já pede a próxima página (a pessoa nem espera)
        onEndReached={carregarMais}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          carregandoMais ? <ActivityIndicator color={CORES.primaria} style={{ marginVertical: 16 }} /> : null
        }
      />

      <PainelFiltros
        visivel={painel === 'filtros'}
        atuais={escolhas}
        usuario={usuario}
        aoFechar={() => setPainel(null)}
        aoAplicar={(novas) => {
          setEscolhas(novas);
          // Escolheu "perto de mim": o natural é ver primeiro quem está mais perto.
          // Saiu dele: "mais perto" deixa de existir e volta a ordem padrão.
          if (novas.onde === 'perto' && ordenar === ORDEM_PADRAO) setOrdenar('mais_perto');
          if (novas.onde !== 'perto' && ordenar === 'mais_perto') setOrdenar(ORDEM_PADRAO);
          setPainel(null);
        }}
      />
      <PainelOrdem
        visivel={painel === 'ordem'}
        atual={ordenar}
        comDistancia={escolhas.onde === 'perto'}
        aoFechar={() => setPainel(null)}
        aoEscolher={(valor) => {
          setOrdenar(valor);
          setPainel(null);
        }}
      />
    </>
  );
}

// Botão redondo da linha "Filtros | Ordenar". Ativo (algo diferente do padrão) = preenchido.
function BotaoPainel({ icone, texto, ativo, aoTocar, dica }) {
  const cor = ativo ? CORES.sobreCor : CORES.primaria;
  return (
    <Pressable
      style={[estilos.botaoPainel, ativo && estilos.botaoPainelAtivo]}
      onPress={aoTocar}
      accessibilityRole="button"
      accessibilityHint={dica}
    >
      <Ionicons name={icone} size={17} color={cor} />
      <Text style={[estilos.textoBotaoPainel, { color: cor }]} numberOfLines={1}>{texto}</Text>
      <Ionicons name="chevron-down" size={15} color={cor} />
    </Pressable>
  );
}

// Uma linha de escolha única (como um "radio"): ícone, texto, explicação e a bolinha.
function OpcaoUnica({ icone, texto, detalhe, marcada, aoTocar }) {
  return (
    <Pressable
      style={estilos.opcao}
      onPress={aoTocar}
      accessibilityRole="radio"
      accessibilityState={{ checked: marcada }}
    >
      <Ionicons name={icone} size={20} color={marcada ? CORES.primaria : CORES.textoSecundario} />
      <View style={{ flex: 1 }}>
        <Text style={[estilos.textoOpcao, marcada && estilos.textoOpcaoMarcada]}>{texto}</Text>
        {detalhe ? <Text style={estilos.detalheOpcao}>{detalhe}</Text> : null}
      </View>
      <Ionicons
        name={marcada ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={marcada ? CORES.primaria : CORES.borda}
      />
    </Pressable>
  );
}

// O topo dos painéis: título e o "X" para fechar sem mudar nada
function TopoDoPainel({ titulo, aoFechar }) {
  return (
    <View style={estilos.topoPainel}>
      <Text style={estilos.tituloPainel} accessibilityRole="header">{titulo}</Text>
      <Pressable onPress={aoFechar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fechar">
        <Ionicons name="close" size={26} color={CORES.texto} />
      </Pressable>
    </View>
  );
}

function PainelFiltros({ visivel, atuais, usuario, aoFechar, aoAplicar }) {
  // Rascunho: o painel mexe numa CÓPIA. Só vira filtro de verdade em "Ver resultados";
  // fechar no "X" (ou arrastando para baixo) descarta.
  const [rascunho, setRascunho] = useState(atuais);
  const [localizando, setLocalizando] = useState(false);
  const [erroLocal, setErroLocal] = useState('');
  const minhaCidade = usuario.cidade?.trim() || '';

  async function verResultados() {
    if (rascunho.onde !== 'perto') {
      aoAplicar(rascunho);
      return;
    }
    // "Perto de mim": pega a posição AGORA (a pessoa pode ter mudado de lugar)
    setErroLocal('');
    setLocalizando(true);
    try {
      const posicao = await pegarPosicaoAproximada();
      aoAplicar({ ...rascunho, posicao });
    } catch (e) {
      setErroLocal(e instanceof ErroLocalizacao ? e.message : 'Não foi possível achar sua localização.');
    } finally {
      setLocalizando(false);
    }
  }

  function mudar(campos) {
    setRascunho((r) => ({ ...r, ...campos }));
  }

  return (
    <Modal
      visible={visivel}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={() => { setRascunho(atuais); setErroLocal(''); }} // abriu: começa do que está valendo agora
      onRequestClose={aoFechar}
    >
      <View style={estilos.painel}>
        <TopoDoPainel titulo="Filtros" aoFechar={aoFechar} />
        <ScrollView contentContainerStyle={estilos.conteudoPainel} keyboardShouldPersistTaps="handled">
          <Text style={estilos.secao}>Onde procurar</Text>
          {minhaCidade ? (
            <OpcaoUnica
              icone="home-outline"
              texto="Na minha cidade"
              detalhe={`${minhaCidade} - ${usuario.uf}`}
              marcada={rascunho.onde === 'minha'}
              aoTocar={() => mudar({ onde: 'minha' })}
            />
          ) : null}
          <OpcaoUnica
            icone="navigate-outline"
            texto="Perto de mim"
            detalhe="Usa sua localização aproximada, só nesta busca"
            marcada={rascunho.onde === 'perto'}
            aoTocar={() => mudar({ onde: 'perto' })}
          />
          {rascunho.onde === 'perto' ? (
            <View style={[estilos.detalheEscolha, estilos.chips]}>
              {RAIOS_KM.map((km) => (
                <Chip key={km} texto={`Até ${km} km`} ativo={rascunho.raioKm === km} onPress={() => mudar({ raioKm: km })} />
              ))}
            </View>
          ) : null}
          <OpcaoUnica
            icone="map-outline"
            texto="Escolher estado e cidade"
            marcada={rascunho.onde === 'outra'}
            aoTocar={() => mudar({ onde: 'outra' })}
          />
          {rascunho.onde === 'outra' ? (
            // Um embaixo do outro, com rótulo: lado a lado, o nome do estado ficava cortado
            <View style={estilos.detalheLocal}>
              <SeletorEstado
                uf={rascunho.uf}
                // Trocou de estado: a cidade era do estado anterior
                aoEscolher={(novo) => mudar(novo !== rascunho.uf ? { uf: novo, cidade: '' } : { uf: novo })}
                vazio="Escolha o estado"
              />
              <SeletorCidade
                uf={rascunho.uf}
                cidade={rascunho.cidade}
                aoEscolher={(cidade) => mudar({ cidade })}
                vazio="Todas as cidades do estado"
              />
            </View>
          ) : null}
          <OpcaoUnica
            icone="compass-outline"
            texto="Por região do Brasil"
            marcada={rascunho.onde === 'regiao'}
            aoTocar={() => mudar({ onde: 'regiao' })}
          />
          {rascunho.onde === 'regiao' ? (
            <View style={[estilos.detalheEscolha, estilos.chips]}>
              {REGIOES.map((r) => (
                <Chip key={r.valor} texto={r.texto} ativo={rascunho.regiao === r.valor} onPress={() => mudar({ regiao: r.valor })} />
              ))}
            </View>
          ) : null}
          <OpcaoUnica
            icone="globe-outline"
            texto="Todo o Brasil"
            marcada={rascunho.onde === 'todas'}
            aoTocar={() => mudar({ onde: 'todas' })}
          />

          <Text style={estilos.secao}>Preço</Text>
          <View style={estilos.chips}>
            {FAIXAS_DE_PRECO.map((f) => (
              <Chip key={String(f.valor)} texto={f.texto} ativo={rascunho.faixa === f.valor} onPress={() => mudar({ faixa: f.valor })} />
            ))}
          </View>

          <Text style={estilos.secao}>Avaliação</Text>
          <View style={estilos.chips}>
            <Chip texto="Qualquer nota" ativo={!rascunho.soBemAvaliados} onPress={() => mudar({ soBemAvaliados: false })} />
            <Chip texto="★ 4 ou mais" ativo={rascunho.soBemAvaliados} onPress={() => mudar({ soBemAvaliados: true })} />
          </View>

          <Text style={estilos.secao}>Confiança</Text>
          <View style={estilos.chips}>
            <Chip texto="Todos" ativo={!rascunho.soVerificados} onPress={() => mudar({ soVerificados: false })} />
            <Chip texto="Só perfis verificados" ativo={rascunho.soVerificados} onPress={() => mudar({ soVerificados: true })} />
          </View>
        </ScrollView>

        {erroLocal ? <Text style={estilos.erroPainel}>{erroLocal}</Text> : null}
        <View style={estilos.rodapePainel}>
          <Pressable
            style={estilos.botaoLimpar}
            onPress={() => setRascunho(filtrosIniciais(usuario))}
            accessibilityRole="button"
            accessibilityHint="Volta todos os filtros para o começo"
          >
            <Text style={estilos.textoLimpar}>Limpar</Text>
          </Pressable>
          <Pressable
            style={estilos.botaoAplicar}
            onPress={verResultados}
            disabled={localizando}
            accessibilityRole="button"
          >
            {localizando
              ? <ActivityIndicator color={CORES.sobreCor} />
              : <Text style={estilos.textoAplicar}>Ver resultados</Text>}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// Painel pequeno, que sobe só até onde precisa (são só 5 opções).
// Tocar no fundo escurecido fecha, como nos apps de entrega.
function PainelOrdem({ visivel, atual, comDistancia, aoFechar, aoEscolher }) {
  return (
    <Modal visible={visivel} animationType="slide" transparent onRequestClose={aoFechar}>
      <Pressable style={estilos.fundoEscuro} onPress={aoFechar} accessibilityLabel="Fechar" />
      <View style={estilos.painelPequeno}>
        <TopoDoPainel titulo="Ordenar por" aoFechar={aoFechar} />
        <View style={estilos.conteudoPainel}>
          {ORDENS.filter((o) => !o.soPerto || comDistancia).map((o) => (
            <OpcaoUnica
              key={o.valor}
              icone={o.icone}
              texto={o.texto}
              marcada={atual === o.valor}
              aoTocar={() => aoEscolher(o.valor)}
            />
          ))}
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  chipCategoria: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    backgroundColor: CORES.primaria, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginTop: 10,
  },
  textoChipCategoria: { color: CORES.sobreCor, fontSize: 14, fontWeight: '600' },
  tela: { flex: 1, backgroundColor: CORES.fundo },
  lista: { padding: 16, paddingBottom: 32 },
  linhaBusca: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cancelar: { fontSize: 16, fontWeight: '600', color: CORES.primaria },
  caixaBusca: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: CORES.campo, borderRadius: 12, paddingHorizontal: 12,
  },
  entradaBusca: { flex: 1, fontSize: 16, paddingVertical: 12, color: CORES.texto },
  linhaBotoes: { flexDirection: 'row', gap: 10, marginTop: 12 },
  botaoPainel: {
    flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: CORES.primaria,
  },
  botaoPainelAtivo: { backgroundColor: CORES.primaria },
  textoBotaoPainel: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  linhaOnde: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14, marginBottom: 10 },
  textoOnde: { flex: 1, fontSize: 13, color: CORES.textoSecundario },
  erro: { color: CORES.erro, marginBottom: 12 },
  vazio: { color: CORES.textoSecundario, textAlign: 'center', marginTop: 24, lineHeight: 20 },

  // ---------- Painéis ----------
  painel: { flex: 1, backgroundColor: CORES.fundo },
  fundoEscuro: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  painelPequeno: {
    backgroundColor: CORES.fundo, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 28,
  },
  topoPainel: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: CORES.borda,
  },
  tituloPainel: { fontSize: 20, fontWeight: '700', color: CORES.texto },
  conteudoPainel: { paddingHorizontal: 20, paddingBottom: 24 },
  secao: { fontSize: 15, fontWeight: '700', color: CORES.texto, marginTop: 22, marginBottom: 10 },
  opcao: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: CORES.borda,
  },
  textoOpcao: { fontSize: 16, color: CORES.texto },
  textoOpcaoMarcada: { fontWeight: '600' },
  detalheOpcao: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  detalheEscolha: { flexDirection: 'row', gap: 8, paddingVertical: 12 },
  detalheLocal: { paddingTop: 14 }, // cada seletor já traz sua margem de baixo
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  erroPainel: { color: CORES.erro, fontSize: 14, paddingHorizontal: 20, paddingTop: 10 },
  rodapePainel: {
    flexDirection: 'row', gap: 12, padding: 16, paddingBottom: 28,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: CORES.borda,
  },
  botaoLimpar: {
    flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda,
  },
  textoLimpar: { fontSize: 16, fontWeight: '600', color: CORES.texto },
  botaoAplicar: { flex: 2, alignItems: 'center', paddingVertical: 14, borderRadius: 12, backgroundColor: CORES.primaria },
  textoAplicar: { fontSize: 16, fontWeight: '700', color: CORES.sobreCor },
});
