# Cabe no mês

**Seu mês cabe no seu salário?** Um app para ver as contas do mês como bolas em um pote. Cada conta é uma bola: quanto mais cara, maior. Se as bolas passam da linha, o mês não cabe no que você ganha.

<img src="docs/imagens/demonstracao.jpg" alt="Tela do mês: entradas, despesas, as contas como bolas coloridas e quanto deve sobrar" width="300">

Você manda as contas para a [Zapia](https://zapia.com) no WhatsApp, ela grava em uma tabela do Notion, e o app mostra. Ele **só lê**: não cria, não muda e não apaga nada no Notion.

- Mês anterior, atual e próximo, com o que entrou, o que saiu, o que falta pagar e quanto sobra.
- Aviso de conta atrasada, de linha preenchida errado e de conta fixa que ainda não foi lançada.
- Instala no celular como um app, com tema claro e escuro.
- Nenhum número fica guardado no app. Fechou, sumiu.

## Baixe o projeto

1. Instale o [Node](https://nodejs.org), versão 22.19 ou mais nova.
2. Nesta página do GitHub, clique em **Code → Download ZIP** e descompacte o arquivo.
3. Abra o terminal na pasta descompactada. No Mac, clique nela com o botão direito e escolha **Serviços → Novo Terminal na Pasta**. No Windows, **Abrir no Terminal**.
4. Instale o que o projeto usa. Só precisa fazer isso uma vez:

```bash
npm install
```

Os comandos daqui para baixo são sempre nesse terminal.

## Testar com dados de exemplo

```bash
npm run dev -- --mode demo
```

Abra o endereço que aparecer no terminal.

## Usar com as suas contas

Dá para seguir sem saber programar. Você vai precisar de conta no [Notion](https://notion.com), na [Cloudflare](https://cloudflare.com) e da Zapia no WhatsApp. O app foi feito para caber nos planos grátis do Notion e da Cloudflare.

### 1. Separe um espaço no Notion

Crie um espaço (workspace) **só para finanças**. Isso é importante: a Zapia vai poder ler e mudar o que você autorizar no Notion. Em um espaço só de finanças, ela não chega perto das suas outras coisas.

### 2. Crie a tabela

1. Em **Settings → Import → CSV**, envie o arquivo [`docs/modelo-tabela.csv`](docs/modelo-tabela.csv) e escolha criar uma tabela nova.
2. Confira o tipo de cada coluna e troque o que vier diferente:

| Coluna            | Tipo            | Opções                                  | Obrigatória |
| ----------------- | --------------- | --------------------------------------- | ----------- |
| Descrição         | Título          |                                         | sim         |
| Valor             | Número          |                                         | sim         |
| Tipo              | Seleção         | Entrada, Saída                          | sim         |
| Status            | Seleção         | Previsto, Pago                          | sim         |
| Data              | Data            |                                         | sim         |
| Mês de referência | Data            | sempre o dia 1º                         | sim         |
| Categoria         | Seleção         | Casa, Comida, Banco, Saúde, Rua, Outros | não         |
| Conta fixa        | Caixa de marcar |                                         | não         |
| Reservado         | Caixa de marcar |                                         | não         |

3. Apague as linhas de exemplo.

### 3. Ligue a Zapia

1. Abra o aplicativo da Zapia ou [zapia.com](https://zapia.com).
2. No menu lateral, toque em **Conectores** e escolha **Notion**.
3. Siga as instruções de autorização. Se o Notion perguntar o espaço ou as páginas, escolha só o de finanças. No fim, o Notion aparece como conectado.
4. Mande para ela o texto de [`docs/instrucoes-zapia.md`](docs/instrucoes-zapia.md).
5. Faça um teste: peça para lançar uma conta inventada, veja se a linha ficou certa na tabela e apague.

Os passos 1 a 3 seguem o [guia da própria Zapia](https://zapia.com/blog/ai-integrations-how-to-connect-your-apps-and-automate-tasks?lang=pt), consultado em dezembro de 2026. Se a tela mudou, peça para ela: "quero conectar o Notion".

### 4. Crie a chave de leitura

A chave do app é separada da ligação da Zapia.

1. Abra [app.notion.com/developers/connections](https://app.notion.com/developers/connections) e clique em **New connection**.
2. Em **Authentication method**, escolha **API token** e depois **Create connection**.
3. Na aba **Configuration**, deixe só a permissão de **ler conteúdo** (_read content_). Tire as de inserir e de atualizar.
4. Copie a chave. Ela é uma senha: não mande para ninguém e nunca coloque no repositório.
5. No Notion, abra a tabela, clique em **••• → Connections → Add connection** e escolha a conexão. Não adicione em mais nenhuma página.
6. Nas configurações da tabela, em **Manage data sources**, clique em **Copy data source ID**. Não é o código que aparece no endereço da página.

### 5. Publique

No terminal da [pasta do projeto](#baixe-o-projeto), copie o arquivo de exemplo:

```bash
cp .env.example .env.production
```

O nome dele começa com ponto, por isso o computador costuma escondê-lo. Para abrir no Mac:

```bash
open -e .env.production
```

No Windows:

```bash
notepad .env.production
```

Preencha `NOTION_TOKEN` e `NOTION_DATA_SOURCE_ID` e deixe as duas linhas `ACCESS_` vazias por enquanto. Salve. O Git ignora esse arquivo.

Entre na sua conta da Cloudflare:

```bash
npx cf auth login
```

Publique:

```bash
npx cf deploy --secrets-file .env.production
```

Abra o endereço que aparecer. Tem que dar **"Acesso não autorizado"**: sem o login configurado, o app não mostra nada para ninguém.

### 6. Ligue o login

1. No painel da Cloudflare, abra **Workers & Pages →** seu app **→ Access → Protect this Worker behind Access** e escolha **All traffic**.
2. Em **Authentication policy**, escolha a opção que deixa entrar só você. **Cloudflare account** libera quem faz parte da sua conta da Cloudflare. Não use **Email domain** com um domínio público, como o do Gmail: qualquer pessoa com um e-mail dele entraria.
3. Confirme em **Apply Access**.
4. Em **Zero Trust → Access controls → Applications**, edite o app e copie o **Application Audience (AUD) Tag**, em **Additional settings**.
5. Em `.env.production`, preencha `ACCESS_AUD` com esse código e `ACCESS_DOMINIO` com o endereço do seu time, como `https://seu-time.cloudflareaccess.com`.
6. Publique de novo com o mesmo comando do passo 5.

Para testar, abra o app em uma janela anônima. Tem que aparecer a tela de login, e não as suas contas.

### 7. Confira e instale

1. Abra `/conferir` no endereço do app. A página diz se a chave, a tabela e as colunas estão certas e o que ajustar. Ela não mostra nenhum valor.
2. No celular, abra o app e entre. No iPhone, use **Compartilhar → Adicionar à Tela de Início**. No Android, **⋮ → Instalar app**.

## Já tenho uma tabela

Diga os nomes que você usa em `NOTION_CONFIG`, em uma linha só, e publique de novo. Coloque só o que for diferente do modelo:

```text
NOTION_CONFIG={"colunas":{"valor":"Preço","status":"Situação"},"opcoes":{"pago":["Pago","Quitado"]},"categorias":{"Pets":"outro"}}
```

- `colunas`: `descricao`, `valor`, `tipo`, `status`, `data`, `mes`, `categoria`, `fixa`, `reservado`. Se a sua tabela não tem mês de referência, use `"mes":null`, e vale o mês da Data.
- `opcoes`: `entrada`, `saida`, `previsto`, `pago`, `fixa`. Cada uma aceita uma lista de nomes.
- `categorias`: o nome da sua categoria e a cor dela: `casa`, `comida`, `banco`, `saude`, `rua` ou `outro`. Para escolher também o ícone, use `{"cor":"rua","icone":"presente"}`. Se errar o nome do ícone, `/conferir` mostra a lista.

### Tabelas ligadas

Funciona também quando o mês e a categoria ficam em outras tabelas, ligadas por relação:

```text
NOTION_CONFIG={"colunas":{"mes":"Mês","categoria":"Área","fixa":"Repete"},"opcoes":{"fixa":["Todo mês"]},"categorias":{"Moradia":"casa","Lazer":{"cor":"rua","icone":"presente"}}}
```

- **Mês:** a coluna pode ser uma relação com uma tabela de meses. Essa tabela precisa ter **uma só** coluna de data, com um dia de cada mês. Linha sem mês ligado usa o mês da Data. Linha ligada a dois meses não entra na soma e aparece em "Ver".
- **Categoria:** pode ser um rollup que mostra uma seleção da tabela ligada.
- **Conta fixa:** pode ser uma seleção. Diga em `opcoes.fixa` quais opções marcam uma conta fixa.

Adicione a conexão do app também nas tabelas ligadas. Sem isso, o app não consegue ler o mês nem a categoria.

## Cuidados

- **Cartão de crédito:** lance só a fatura. Se as compras também estiverem na tabela, o mesmo gasto conta duas vezes, e o app não tem como perceber.
- **Chave do Notion:** fica só em `.env.production` e na Cloudflare. Se ela vazar, troque no Notion na hora.
- **Demonstração:** não pede login, porque só mostra dados inventados. Ela nunca lê a sua tabela.

## Problemas comuns

| O que aparece                                      | O que fazer                                                                                   |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Acesso não autorizado                              | O login não está ligado, ou `ACCESS_DOMINIO` e `ACCESS_AUD` não conferem                      |
| Falta ajustar a conexão com o Notion               | Abra `/conferir` e siga a ajuda                                                               |
| Sua entrada expirou                                | Toque em "Entrar de novo"                                                                     |
| 1 conta fora do total                              | Toque em "Ver": a lista diz qual linha está incompleta e o que falta nela                     |
| Uma conta nova não apareceu                        | Veja no Notion se o Mês de referência está no mês certo                                       |
| Sem atualizar desde…                               | O app não conseguiu buscar agora; os números são os da hora indicada                          |
| O app avisa que falta uma conta fixa que já lancei | O nome precisa ser o mesmo nos dois meses. Só a observação entre parênteses no fim pode mudar |
| Falta conta fixa e o app não avisa                 | Abra `/conferir`: a coluna Conta fixa pode estar com outro nome                               |

## Como é feito

[Svelte 5](https://svelte.dev) e SvelteKit, em TypeScript, na Cloudflare Workers. A física das bolas é código próprio, sem biblioteca.

```
src/lib/dominio/      regras de dinheiro, datas e do resumo do mês
src/lib/server/       login, leitura do Notion e página de conferência
src/lib/pote/         simulação das bolas
src/lib/componentes/  partes da tela
src/lib/tela/         busca e memória dos três meses
```

| Comando         | O que faz             |
| --------------- | --------------------- |
| `npm test`      | roda os testes        |
| `npm run check` | confere os tipos      |
| `npm run lint`  | confere o estilo      |
| `npm run build` | monta para publicação |

Para publicar a demonstração:

```bash
npx vite build --mode demo && npx cf deploy --prebuilt
```

## Licença

[MIT](LICENSE). Pode usar, mudar e compartilhar.

Projeto independente, sem ligação com o Notion, a Zapia ou a Cloudflare.
