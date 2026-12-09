// Aba "Perfil" ("/perfil"): o perfil de quem está logado.
//
// A conta é uma só: qualquer pessoa contrata E pode oferecer serviços.
// Quem ainda não oferece nada vê o convite "Oferecer meus serviços"; depois do
// primeiro serviço, vê o atalho "Meus anúncios" e ganha a vitrine pública.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import {
  enviarFotoPerfil, ErroDaApi, listarMeusServicos, removerFotoPerfil,
} from '../../../api';
import Avatar from '../../../componentes/Avatar';
import { CORES, TEMA_ESCOLHIDO } from '../../../config';
import {
  contar, formatarNota,
} from '../../../formatar';
import { escolherFoto, formularioComFoto } from '../../../imagens';
import { useSessao } from '../../../sessao';
import { useToqueNaAba } from '../../../toqueNaAba';

const NOME_DO_TEMA = { sistema: 'Igual ao celular', claro: 'Tema claro', escuro: 'Tema escuro' };

export default function TelaPerfil() {
  const { usuario, chamarLogado, atualizarUsuario, sair } = useSessao();
  const router = useRouter();
  const ofereceServicos = usuario.oferece_servicos;
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  // Ao voltar para a aba, pega os dados frescos da conta (ex.: acabou de
  // publicar o 1º serviço -> "oferece_servicos" virou true; nota nova etc.)
  useFocusEffect(useCallback(() => {
    chamarLogado('/auth/me').then(atualizarUsuario).catch(() => {});
  }, [chamarLogado, atualizarUsuario]));

  // Tocar de novo na aba Perfil: sobe ao topo e recarrega os dados da conta
  const rolagem = useRef(null);
  useToqueNaAba(rolagem, () => {
    chamarLogado('/auth/me').then(atualizarUsuario).catch(() => {});
  });

  async function trocarFoto() {
    if (enviandoFoto) return;
    try {
      // O "carregando" aparece assim que a foto é escolhida, enquanto ela é preparada
      const foto = await escolherFoto({ quadrada: true, aoPreparar: () => setEnviandoFoto(true) });
      if (!foto) return; // desistiu de escolher
      atualizarUsuario(await enviarFotoPerfil(chamarLogado, formularioComFoto(foto)));
    } catch (e) {
      Alert.alert('Não deu para trocar a foto', e instanceof ErroDaApi ? e.message : 'Tente outra imagem.');
    } finally {
      setEnviandoFoto(false);
    }
  }

  // Tocar na foto abre um menu: trocar ou remover (ação que apaga: com opção de cancelar)
  function menuDaFoto() {
    if (!usuario.foto_perfil) {
      trocarFoto();
      return;
    }
    Alert.alert('Foto de perfil', undefined, [
      { text: 'Escolher outra foto', onPress: trocarFoto },
      {
        text: 'Remover foto',
        style: 'destructive',
        onPress: async () => {
          try {
            setEnviandoFoto(true);
            await removerFotoPerfil(chamarLogado);
            atualizarUsuario({ ...usuario, foto_perfil: null });
          } catch (e) {
            Alert.alert('Não deu para remover', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
          } finally {
            setEnviandoFoto(false);
          }
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  function perguntarSair() {
    Alert.alert('Sair da conta?', 'Você vai precisar entrar com e-mail e senha de novo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: sair },
    ]);
  }

  return (
    <ScrollView ref={rolagem} style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      {/* ---------- Cabeçalho: foto, nome e tipo de conta ---------- */}
      <View style={estilos.topo}>
        <Pressable onPress={menuDaFoto} disabled={enviandoFoto} accessibilityRole="button" accessibilityLabel="Trocar foto de perfil">
          <Avatar nome={usuario.nome} foto={usuario.foto_perfil} tamanho={96} />
          {enviandoFoto ? (
            <View style={estilos.carregandoFoto}>
              <ActivityIndicator color={CORES.sobreCor} />
            </View>
          ) : (
            <View style={estilos.iconeCamera}>
              <Ionicons name="camera" size={16} color={CORES.sobreCor} />
            </View>
          )}
        </Pressable>
        <Text style={estilos.nome}>{usuario.nome}</Text>
        <Text style={estilos.tipo}>
          {ofereceServicos ? 'Profissional no Home In Work' : 'Membro do Home In Work'}
          {usuario.cidade ? ` · ${usuario.cidade}` : ''}
        </Text>
        {ofereceServicos ? (
          <Text style={estilos.nota}>
            ★ {formatarNota(usuario.media_avaliacoes)}
            {usuario.total_avaliacoes > 0 ? ` · ${contar(usuario.total_avaliacoes, 'avaliação', 'avaliações')}` : ''}
          </Text>
        ) : null}
      </View>

      {/* ---------- Serviços: quem já oferece vê os seus; quem não, o convite ---------- */}
      {ofereceServicos ? <AtalhoMeusAnuncios /> : (
        <View style={estilos.convite}>
          <Ionicons name="briefcase-outline" size={28} color={CORES.primaria} />
          <Text style={estilos.tituloConvite}>Você também trabalha com algum serviço?</Text>
          <Text style={estilos.textoConvite}>
            Com a mesma conta, você pode anunciar o que faz e receber pedidos de clientes da sua cidade.
          </Text>
          <Pressable
            style={({ pressed }) => [estilos.botaoAnunciar, { alignSelf: 'stretch', marginTop: 8, marginBottom: 0 }, pressed && { opacity: 0.8 }]}
            onPress={() => router.push('/servico/editar')}
            accessibilityRole="button"
          >
            <Ionicons name="add-circle" size={22} color={CORES.sobreCor} />
            <Text style={estilos.textoAnunciar}>Oferecer meus serviços</Text>
          </Pressable>
        </View>
      )}

      {/* ---------- Conta (todos) ---------- */}
      <Text style={estilos.secao}>Minha conta</Text>
      <View style={estilos.grupo}>
        <ItemMenu icone="person-outline" texto="Dados pessoais" detalhe="Nome, telefone, cidade" onPress={() => router.push('/conta/editar')} />
        {ofereceServicos ? (
          <>
            <ItemMenu icone="stats-chart-outline" texto="Meu painel" detalhe="Ganhos, visitas e avaliações" onPress={() => router.push('/conta/painel')} />
            <ItemMenu icone="eye-outline" texto="Ver meu perfil público" detalhe="Como os clientes te veem" onPress={() => router.push(`/prestador/${usuario.id}`)} />
            <ItemMenu icone="map-outline" texto="Onde atendo" detalhe="Outras cidades e bairros" onPress={() => router.push('/conta/onde-atendo')} />
            <ItemMenu icone="calendar-outline" texto="Minha agenda" detalhe="Dias e horário que você atende" onPress={() => router.push('/conta/agenda')} />
          </>
        ) : null}
        {usuario.eh_admin ? (
          <ItemMenu icone="shield-half-outline" texto="Área da equipe" detalhe="Disputas, denúncias e mensagens" onPress={() => router.push('/equipe')} />
        ) : null}
        <ItemMenu icone="notifications-outline" texto="Avisos no celular" detalhe="O que faz o celular tocar" onPress={() => router.push('/conta/avisos')} />
        <ItemMenu icone="contrast-outline" texto="Aparência" detalhe={NOME_DO_TEMA[TEMA_ESCOLHIDO]} onPress={() => router.push('/conta/aparencia')} />
        <ItemMenu icone="help-circle-outline" texto="Como usar o app" detalhe="Guia rápido com o principal" onPress={() => router.push('/guia')} />
        <ItemMenu icone="chatbubbles-outline" texto="Ajuda e contato" detalhe="Dúvidas e fale com a equipe" onPress={() => router.push('/conta/ajuda')} />
        <ItemMenu icone="heart-outline" texto="Profissionais favoritos" detalhe="Quem você salvou para chamar de novo" onPress={() => router.push('/conta/favoritos')} />
        <ItemMenu
          icone={usuario.email_confirmado ? 'mail-outline' : 'mail-unread-outline'}
          texto="E-mail"
          detalhe={usuario.email_confirmado ? 'Trocar o e-mail de acesso' : 'Confirme seu e-mail'}
          onPress={() => router.push('/conta/email')}
        />
        <ItemMenu icone="lock-closed-outline" texto="Trocar senha" onPress={() => router.push('/conta/senha')} />
        <ItemMenu icone="ban-outline" texto="Pessoas bloqueadas" onPress={() => router.push('/conta/bloqueados')} />
        <ItemMenu icone="shield-checkmark-outline" texto="Privacidade e dados" detalhe="Baixar seus dados, excluir conta" onPress={() => router.push('/conta/privacidade')} ultimo />
      </View>

      <Pressable
        style={({ pressed }) => [estilos.botaoSair, pressed && { opacity: 0.7 }]}
        onPress={perguntarSair}
        accessibilityRole="button"
      >
        <Text style={estilos.textoSair}>Sair da conta</Text>
      </Pressable>
      <Text style={estilos.email}>Conectado como {usuario.email}</Text>
    </ScrollView>
  );
}

// Atalho "Meus anúncios": a lista completa mora em /conta/servicos.
// Aqui fica só o resumo, para o Perfil não crescer a cada anúncio novo.
function AtalhoMeusAnuncios() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [servicos, setServicos] = useState(null); // null = ainda carregando

  // Recarrega quando a aba volta a aparecer (ex.: acabou de anunciar ou pausar)
  useFocusEffect(
    useCallback(() => {
      let ativa = true;
      listarMeusServicos(chamarLogado)
        .then((lista) => ativa && setServicos(lista))
        .catch(() => ativa && setServicos(null));
      return () => { ativa = false; };
    }, [chamarLogado]),
  );

  let resumo = 'Anunciar, editar e pausar seus serviços';
  if (servicos) {
    const ativos = servicos.filter((s) => s.ativo).length;
    resumo = servicos.length === 0
      ? 'Você ainda não tem anúncios'
      : `${contar(servicos.length, 'anúncio', 'anúncios')} · ${contar(ativos, 'ativo', 'ativos')}`;
  }

  return (
    <Pressable
      style={({ pressed }) => [estilos.atalho, pressed && { opacity: 0.8 }]}
      onPress={() => router.push('/conta/servicos')}
      accessibilityRole="button"
    >
      <View style={estilos.iconeAtalho}>
        <Ionicons name="megaphone-outline" size={22} color={CORES.sobreCor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={estilos.tituloAtalho}>Meus anúncios</Text>
        <Text style={estilos.detalhe}>{resumo}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={CORES.textoSecundario} />
    </Pressable>
  );
}

// Uma linha do menu: ícone, texto, detalhe pequeno e a setinha ›
function ItemMenu({ icone, texto, detalhe, onPress, ultimo }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.item, !ultimo && estilos.itemComLinha, pressed && { backgroundColor: CORES.pressionado }]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons name={icone} size={22} color={CORES.primaria} />
      <View style={{ flex: 1 }}>
        <Text style={estilos.textoItem}>{texto}</Text>
        {detalhe ? <Text style={estilos.detalhe}>{detalhe}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={CORES.textoSecundario} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  topo: { alignItems: 'center', gap: 2, marginBottom: 8 },
  carregandoFoto: {
    ...StyleSheet.absoluteFillObject, borderRadius: 48,
    backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center',
  },
  iconeCamera: {
    position: 'absolute', right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15,
    backgroundColor: CORES.primaria, borderWidth: 2, borderColor: CORES.fundo,
    alignItems: 'center', justifyContent: 'center',
  },
  nome: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginTop: 10 },
  tipo: { fontSize: 14, color: CORES.textoSecundario },
  nota: { fontSize: 14, color: CORES.douradoEscuro, fontWeight: '600', marginTop: 2 },
  secao: { fontSize: 17, fontWeight: '700', color: CORES.texto, marginTop: 24, marginBottom: 10 },
  grupo: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  itemComLinha: { borderBottomWidth: 1, borderBottomColor: CORES.borda },
  textoItem: { fontSize: 15, color: CORES.texto, fontWeight: '500' },
  detalhe: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  botaoAnunciar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 13, marginBottom: 12,
  },
  textoAnunciar: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
  convite: {
    marginTop: 20, padding: 18, borderRadius: 16, backgroundColor: CORES.primariaClara,
    alignItems: 'center', gap: 6,
  },
  tituloConvite: { fontSize: 17, fontWeight: '700', color: CORES.texto, textAlign: 'center' },
  textoConvite: { fontSize: 14, color: CORES.texto, textAlign: 'center', lineHeight: 20 },
  atalho: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, padding: 14,
    borderRadius: 14, borderWidth: 1, borderColor: CORES.borda, backgroundColor: CORES.primariaClara,
  },
  iconeAtalho: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: CORES.primaria,
    alignItems: 'center', justifyContent: 'center',
  },
  tituloAtalho: { fontSize: 16, fontWeight: '700', color: CORES.texto },
  botaoSair: {
    marginTop: 24, paddingVertical: 14, borderRadius: 12, alignItems: 'center',
    borderWidth: 1, borderColor: CORES.borda,
  },
  textoSair: { color: CORES.erro, fontSize: 16, fontWeight: '600' },
  email: { textAlign: 'center', color: CORES.textoSecundario, fontSize: 12, marginTop: 10 },
});
