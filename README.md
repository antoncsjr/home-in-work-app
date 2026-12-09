# 🏠 Home In Work (app)

App para celular do **Home In Work**, que conecta **clientes** a **profissionais autônomos**
(eletricistas, diaristas, pintores...). Feito com **Expo (React Native)** e testado no iPhone pelo
**Expo Go**. Os dados vêm da [API Home In Work](https://github.com/antoncsjr/api-servicos-autonomos).

> Projeto de estudo desenvolvido durante o curso de Análise e Desenvolvimento de Sistemas.

## O que o app faz

**Para quem contrata**
- Apresentação em 3 telas na primeira vez; cadastro, login e "esqueci minha senha" (código por e-mail)
- E-mail da conta: confirmação por código e troca de e-mail com a senha atual + código no e-mail novo
- Início com os trabalhos mais recentes da sua cidade; busca com filtros (preço, nota, só verificados),
  5 ordens e rolagem infinita
- Perfil do profissional com selo de verificado, cidades e bairros onde atende, serviços, fotos e
  avaliações (com as respostas do profissional); favoritos com o coração
- Pedido escolhendo o dia num calendário (só os dias livres do profissional) e o horário; orçamento para aceitar ou recusar
- Pagamento protegido, código de início, confirmação, contestação com fotos e avaliação
- Chat do pedido com fotos; avisos no sininho e por push

**Para quem oferece serviços**
- Anunciar serviços (inclusive "sob orçamento"), com fotos de trabalhos feitos
- Onde atendo (cidades e bairros), minha agenda (calendário: toque nos dias em que atende)
- Mandar orçamento; responder às avaliações
- Meu painel: ganhos de 6 meses, a receber, pedidos esperando, nota e visitas ao perfil

**Para a equipe** (contas com `eh_admin`, promovidas só no servidor)
- Área da equipe: disputas (provas dos dois lados e decisão com justificativa) e denúncias
- Dar ou tirar o selo de perfil verificado

**Para todos**
- Modo escuro (segue o tema do iPhone ao abrir o app), rótulos para o VoiceOver e menos animação
  para quem pediu isso no iPhone
- Esqueleto de carregamento e aviso de "sem internet"
- Privacidade: baixar os próprios dados, excluir a conta, bloquear e denunciar

## Documentação

A documentação do sistema inteiro (arquitetura, fluxo do pedido e do dinheiro, decisões e como colocar no ar)
fica no repositório da API, na pasta [`docs/`](https://github.com/antoncsjr/api-servicos-autonomos/tree/main/docs).

## Como rodar

Pré-requisitos: Node.js, o app **Expo Go** no celular e a API rodando no computador.

**Jeito rápido (API e app juntos):** dois cliques no arquivo **`Iniciar Home In Work.bat`**, nesta pasta. Ou,
no terminal:

```powershell
npm run iniciar
```

Use sempre um desses: o `npx expo start` sozinho **não liga a API**, e o app mostra "Não achei a API".

O [iniciar.ps1](iniciar.ps1) atualiza o banco da API (`alembic upgrade head`), abre a API numa janela
própria ouvindo a rede de casa, espera ela responder, descobre o IP do computador e inicia o Expo já
apontando para ele. Se a API já estiver rodando, ele usa a que está aberta. Para ligar só a API:
`powershell -ExecutionPolicy Bypass -File .\iniciar.ps1 -SemExpo`.

**Jeito manual:**

```powershell
npm install
npx expo start
```

Leia o QR code com a câmera do iPhone. O celular e o computador precisam estar **na mesma rede**, e o
app acha sozinho o IP do computador que roda o Expo e procura a API na porta 8000 (veja
[src/enderecoApi.js](src/enderecoApi.js)). A API precisa estar ligada antes, ouvindo a rede
(`--host 0.0.0.0`). O [.env.example](.env.example) só serve para fixar outro endereço.

## Demonstração fora de casa (sem pagar nada)

Para mostrar o app a profissionais em qualquer lugar (4G ou outro Wi-Fi): dois cliques em
**`Demonstração Home In Work.bat`**, nesta pasta. O [demonstracao.ps1](demonstracao.ps1):

1. cria um banco **separado** de demonstração (pasta `demonstracao/` da API) com 5 profissionais
   **fictícios**, avaliações, fotos e duas contas para você entrar (cliente e profissional). A senha aparece
   na tela e fica em `demonstracao/senhas-da-demonstracao.txt` (fora do Git);
2. liga uma API só para a demonstração (porta 8002, **pagamento simulado**, nenhum dinheiro de verdade);
3. abre um túnel gratuito da **Cloudflare**: a API ganha um endereço `https://….trycloudflare.com`;
4. inicia o Expo em **modo túnel**: o QR code abre o app no Expo Go de qualquer lugar.

Cuidados:
- o computador precisa ficar **ligado e na internet** durante a demonstração;
- os endereços mudam a cada vez que o atalho é aberto (é só ler o QR code novo);
- quem testa **não** se cadastra com dados reais: use as contas de demonstração;
- `-Recomecar` (no `demonstracao.ps1`) apaga a demonstração e volta tudo ao começo;
- para encerrar: Ctrl+C na janela do Expo (o túnel fecha junto) e feche a janela da API de demonstração.

O `cloudflared.exe` fica em `ferramentas/` (fora do Git). Se faltar, baixe de
https://github.com/cloudflare/cloudflared/releases (arquivo `cloudflared-windows-amd64.exe`) e renomeie.

## Publicar nas lojas (ainda não feito)

O [eas.json](eas.json) já tem os perfis `preview` (APK para testar no Android) e `production`. Já está
configurado:

- o identificador do app nas lojas: `br.com.homeinwork.app` (`ios.bundleIdentifier` e `android.package` no
  `app.json`). **Confira antes do primeiro envio:** depois de publicado, ele não muda mais;
- os endereços da API no `eas.json`: `https://api.homeinwork.com.br` (lojas) e
  `https://api-testes.homeinwork.com.br` (APK de testes). Troque se o domínio ou o servidor forem outros;
- só iPhone (sem iPad), localização só aproximada e a declaração de criptografia da Apple.

Antes do primeiro `eas build`, falta:

1. Comprar o domínio e pôr a API no ar com https nesses endereços.
2. Criar as contas de desenvolvedor (Apple e Google) e no Expo (`npx eas-cli login`).

No cadastro do app nas lojas, use estes links da API (já prontos, trocando pelo endereço do servidor):

- Política de privacidade: `https://<servidor>/politica-de-privacidade`
- Termos de uso: `https://<servidor>/termos`
- Exclusão de conta (a Google Play exige): `https://<servidor>/conta/excluir`

Os termos que a tela "Termos" do app mostra vêm da API, do mesmo texto dessas páginas.

## Comandos úteis

```powershell
npm run lint                    # confere o código (ESLint)
npm test                        # testes automáticos (Jest): contas de dinheiro, regras do pedido, telas
node scripts/gerar-icones.js    # gera de novo o ícone e a tela de abertura com a marca
```

## Estrutura

```
src/
  app/            -> telas (cada arquivo vira uma rota do Expo Router)
    (abas)/                        -> a barra de abas, como nas redes sociais
      (inicio)/ (servicos)/ (ganhos)/ (perfil)/   -> a tela principal de cada aba
      (inicio,servicos,ganhos,perfil)/            -> as outras telas (pedido, perfil, chat,
                                                     conta/, equipe/...), dentro de TODAS as abas
    login.js, cadastro.js...       -> telas de antes de entrar na conta
  componentes/    -> peças usadas por várias telas (Chip, Esqueleto, SeloVerificado...)
  api.js          -> todas as chamadas à API
  config.js       -> endereço da API e as cores (paleta clara e escura)
  sessao.js       -> login, tokens e o usuário logado
  toqueNaAba.js   -> tocar de novo na aba: sobe ao topo e recarrega
assets/           -> ícone e tela de abertura (gerados por scripts/gerar-icones.js)
```
