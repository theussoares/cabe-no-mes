# Visualizador de finanças para Notion: desenho da etapa 1

Status: aprovado pelo autor em 28/12/2026. Nome do projeto: a definir.

Itens marcados com **(proposta)** foram sugeridos pelo Claude e confirmados pelo autor na aprovação.

## Intenção

App open source, em Svelte, para acompanhar finanças pessoais que já ficam em uma tabela do Notion. Os lançamentos entram pelo WhatsApp: a Zapia grava no Notion por MCP. O app só mostra. O autor usa no dia a dia e publica o projeto com instruções para outras pessoas instalarem a própria cópia.

```
WhatsApp → Zapia → (MCP) → Notion → (API, só leitura) → App
```

A tela precisa responder, sem esforço: **quanto entra, quanto sai e quanto vai sobrar no mês**. E precisa dar vontade de abrir.

## Objetivo da etapa 1

Conectar ao Notion e mostrar o mês na tela das bolas, com mês passado, atual e próximo.

**Pronto quando:**

- os três meses aparecem com dados do Notion, com entradas, despesas e sobra corretas;
- o modo demonstração funciona sem Notion, com dados fictícios;
- linhas com problema aparecem em "Revisar", com aviso na tela principal;
- o app pode ser instalado na tela inicial do celular;
- funciona num celular de verdade, com o dedo, e com "reduzir movimento" ligado;
- os testes passam;
- outra pessoa consegue instalar seguindo só o README.

## Fora desta etapa

Lançar e editar pelo app, guardar dados no celular para ver sem internet, navegar além dos três meses, notificações, IA, banco próprio, vários usuários na mesma instalação.

## O que seria um fracasso

- Dados financeiros acessíveis sem login.
- Chave ou dado real no repositório ou no histórico do Git.
- Um número errado mostrado sem aviso.
- Uma tela correta que ninguém tem vontade de abrir.

## Caminhos considerados

**De onde vêm os dados**

| Caminho | Prós | Contras |
|---|---|---|
| Bot próprio + Cloudflare D1 | Uma base só, com regras próprias | Chip, conta na Meta, mais código |
| Bot próprio + Supabase | Login e Postgres prontos | Tudo acima, mais um serviço |
| **Notion + Zapia, app só de leitura** | Menor esforço, custo zero, fácil de replicar | Depende do Notion e da Zapia |

Escolhido pelo autor: o terceiro.

O app lê pela API do Notion, e não por MCP. MCP serve para uma IA decidir o que chamar; o app faz sempre a mesma consulta e precisa de resultado previsível.

**Como é a tela**

| Caminho | Resultado |
|---|---|
| Painel comum, com cartões e lista | Recusado pelo autor: feio |
| Três direções mais trabalhadas (`prototipo/opcoes.html`) | Recusadas: não davam vontade de entrar |
| **Cada conta é uma bola e o mês é um pote** (`prototipo/bolas.html`) | Escolhido pelo autor |

**Cores:** entre Chiclete, Manga, Piscina e Nuvem (`prototipo/estudo.html`), o autor escolheu a **Chiclete**.

Os protótipos são descartáveis. O código do app é escrito do zero, e `prototipo/bolas.html` vale como referência de aparência e de movimento. Quando ele e este documento discordarem, vale o documento.

## A tela

```
┌──────────────────────────────┐
│ Novembro  DEZEMBRO  Janeiro  │  meses
│ Entradas      Despesas       │
│ R$ 5.800      R$ 3.800       │  totais do mês
│ R$ 800 a rec. R$ 1.740 a pag.│  o que falta acontecer
│ (● paga  ○ prevista  toque)  │  aviso
│- - - - - - - até aqui cabe - │  linha do limite
│   ○   ●  ○                   │
│  ●●  ○  ●  ○                 │  pote com as bolas
├──────────────────────────────┤
│ Deve sobrar                  │
│ R$ 2.000       [Ver contas]  │  barra da sobra
└──────────────────────────────┘
```

- **Só despesas viram bolas.** Entradas aparecem no total e na lista.
- **Tamanho:** a área da bola acompanha o valor, com raio mínimo de 17 px. Nome e valor só aparecem dentro quando o raio passa de 50 px; nas outras, só o ícone.
- **Prevista** é transparente. **Paga** é cheia. **Atrasada** tem o selo "!".
- **Tocar** numa bola mostra no aviso o nome, o valor, a situação e o dia. **Arrastar** é só diversão e não muda nada.
- **Linha do limite:** a pilha fica abaixo dela quando o mês fecha e passa dela quando falta dinheiro. Todas as bolas mudam de escala juntas para isso valer em qualquer tela.
- **Muitas contas (proposta):** até 30 bolas. Acima disso, as menores viram uma bola neutra "+12", que abre a lista.
- **Ver contas** abre a lista completa: a revisar, falta pagar, já pagas e entradas. Tudo o que as bolas mostram também está lá, em texto.
- **Abertura:** a tela "Seu mês cabe no seu salário?" aparece só na demonstração. Com dados reais, o app abre direto no mês atual.

## Regras dos números

"Hoje" é sempre no fuso de São Paulo. O mês de um lançamento é o **Mês de referência**, não a Data.

| Número | Mês atual e próximo | Mês passado |
|---|---|---|
| Entradas | recebidas + previstas | só recebidas |
| Despesas | pagas + previstas | só pagas |
| Texto pequeno embaixo | "a receber", "a pagar" | "não recebido", "em aberto" |
| Sobra | Entradas − Despesas | Entradas − Despesas |
| Texto | "Deve sobrar" ou "Vai faltar" | "Sobrou" ou "Faltou" |

- **A conta sempre fecha na tela:** a sobra é a diferença entre os dois totais que aparecem em cima. No mês passado, o que ficou em aberto continua como bola transparente, mas fora dos totais.
- **Mês no vermelho:** quando a sobra é negativa. Barra, linha e pilha mudam juntas, sempre por essa mesma regra. Sobra zero ainda cabe.
- **Atrasada (proposta):** saída prevista com Data anterior a hoje, em qualquer mês. Entrada prevista com Data passada aparece como "a receber, atrasada".
- **Sem entradas no mês:** o tamanho das bolas usa o total das despesas como base, e o mês fica no vermelho se houver despesa.
- **Centavos:** os cálculos usam centavos. O topo e a barra mostram reais arredondados; a lista mostra os centavos.
- **Próximo mês (proposta):** o app mostra só o que está no Notion e não inventa contas. As instruções da Zapia pedem para ela criar as contas fixas do mês seguinte como previstas. Se uma conta fixa do mês atual não estiver no próximo, o app avisa: "Faltam 3 contas fixas em janeiro. Ver". A comparação é pela descrição, sem diferenciar maiúsculas e acentos. O valor delas não entra na sobra.
- **Estimativas (proposta):** uma linha como "Mercado, estimativa" é uma despesa prevista comum. O app não desconta dela o que já foi gasto; o valor deve ser o que ainda falta gastar.
- **Cartão:** só a fatura entra na tabela, como uma despesa comum, e vira uma bola só. As compras feitas no cartão não são lançadas, para o mesmo gasto não contar duas vezes. A fatura entra no mês em que vence e é marcada como conta fixa, assim o app avisa quando a do próximo mês ainda não está lá **(proposta)**. As instruções da Zapia dizem isso com todas as letras. O app não tem como descobrir uma compra de cartão lançada por engano, e o README avisa.

## Quando os dados se atualizam (proposta)

- Ao abrir o app, ao trocar de mês e ao voltar para ele depois de usar outro app.
- Cada lançamento é reconhecido pelo identificador do Notion. Conta que foi paga enche no lugar; conta nova cai no pote; conta apagada sai. As outras não se mexem à toa.
- Durante a atualização, a tela continua com os números anteriores.

## Cores: Chiclete

| Papel | Claro | Escuro |
|---|---|---|
| Fundo | `#ffc9dd` | `#2b0619` |
| Texto | `#3b0823` | `#ffe3ee` |
| Texto de apoio | `#74304f` | `#dfa3bd` |
| Linhas | `#b0567d` | `#a4577a` |
| Aviso | `#fff4f8` | `#471230` |
| Barra da sobra | `#3b0823` | `#ffc9dd` |
| Texto na barra | `#ffe3ee` | `#3b0823` |
| Apoio na barra | `#e9a9c4` | `#74304f` |
| Botão da barra, fundo e texto | `#ffc9dd`, `#3b0823` | `#3b0823`, `#ffe3ee` |
| Painel da lista | `#fff6fa` | `#390c24` |
| Divisória do painel | `#f4d5e2` | `#5a2440` |
| Texto de alerta | `#a31905` | `#ff9a85` |
| Fundo de alerta, com texto branco | `#b51d08` | `#b51d08` |

| Categoria | Bola | Texto na bola cheia | Borda da prevista, claro | Borda da prevista, escuro |
|---|---|---|---|---|
| Casa | `#1733ff` | branco | `#2633db` | `#345cff` |
| Comida | `#fe7222` | `#3b0823` | `#c1522f` | `#ff854e` |
| Banco | `#a707b2` | branco | `#960c9b` | `#b640bc` |
| Saúde | `#18b46d` | `#3b0823` | `#478157` | `#55bc80` |
| Rua | `#f6d32b` | `#3b0823` | `#976b38` | `#f7d65c` |
| Outros | `#2bd1fe` | `#3b0823` | `#577898` | `#64d5fc` |

Regras:

- Vermelho é só para alerta: conta atrasada, erro e mês que não fecha.
- A categoria tem a mesma cor no claro e no escuro. O app segue o tema do celular.
- Entradas usam a cor do texto, para não parecerem uma categoria.
- A cor nunca é a única pista: sempre há ícone, texto ou forma.
- Contraste mínimo de 4,5 para texto e de 3 para a borda das bolas.

**Categoria e ícone (proposta):** a configuração liga cada categoria do Notion a um dos seis grupos, que define cor e ícone. Uma lista curta de palavras na descrição pode trocar só o ícone, como "energia" para o raio. Categoria vazia ou desconhecida vira Outros e não vai para "Revisar", porque não altera nenhum número.

## Componentes

| Componente | Estados |
|---|---|
| `Bola.svelte` | prevista, paga, atrasada, tocada; com texto ou só ícone |
| `Pote.svelte` | com contas, vazio, carregando |
| `LinhaLimite.svelte` | cabe; passou, com o texto numa etiqueta na frente das bolas |
| `Aviso.svelte` | legenda, conta tocada, contas a revisar, contas fixas faltando, sem internet |
| `Meses.svelte` | aberto, outros |
| `Totais.svelte` | com valor, carregando |
| `BarraSobra.svelte` | deve sobrar, vai faltar, sobrou, faltou, carregando |
| `PainelContas.svelte`, `ItemConta.svelte` | aberto, fechado; a pagar, paga, atrasada, entrada, a revisar |
| `Botao.svelte` | normal, apertado, foco, desativado, carregando |

- **Letra:** Gabarito, com os arquivos dentro do projeto, sem chamar o Google. Tamanhos 48, 32, 29, 17 e 14, que é o mínimo.
- **Medidas:** margem de 22 px, toque de pelo menos 44 px, cantos de 16 px, 30 px ou redondos.
- **Movimento:** bolas saem em 0,42 s, painel abre em 0,4 s, conta paga enche em 0,7 s. Com "reduzir movimento", as bolas já aparecem no lugar, sem queda e sem arrastar.
- **Teclado e leitor de tela:** toda bola é um botão com nome, valor, situação e dia. O painel prende o foco e fecha com Esc.

**Quando algo foge do normal**

| Situação | O que aparece |
|---|---|
| Carregando | bolas vazias flutuando, "Buscando no Notion" e "R$ …" |
| Mês sem contas | "Nenhuma conta em fevereiro" e o convite para mandar a primeira à Zapia |
| Contas fixas faltando no próximo mês | aviso na tela principal: "Faltam 3 contas fixas em janeiro. Ver" |
| Contas a revisar | aviso na tela principal: "1 conta fora do total. Ver" |
| Sem internet | mensagem e "Tentar de novo"; se o mês já estava aberto, ele continua na tela com a hora da última busca |
| Notion fora do ar | "O Notion não respondeu" e "Tentar de novo" |

Num erro, a barra mostra "R$ …", nunca "R$ 0".

## Tecnologias

- SvelteKit e TypeScript, com telas e API no mesmo projeto
- SDK oficial `@notionhq/client`, usado só no servidor
- Cloudflare Workers para hospedar e Cloudflare Access para o login
- Vitest para os testes
- Movimento das bolas com código próprio, sem biblioteca de física

Decididos pelo autor: Svelte, orientação a objetos e open source. O restante é proposta.

## Estrutura

```
Tela → GET /api/meses/AAAA-MM → ResumoMesService → LancamentoRepository
                                                    ├─ NotionLancamentoRepository
                                                    └─ FakeLancamentoRepository
```

A API devolve o resumo calculado, os lançamentos, os itens a revisar, as contas fixas que faltam e a hora da busca. As contas são feitas só no servidor; a tela não refaz nenhuma.

| Classe | Responsabilidade |
|---|---|
| `Dinheiro` | Valor em centavos inteiros: soma, subtração e formato em reais |
| `MesReferencia` | Mês e ano válidos, mês anterior e próximo, e se é passado, atual ou futuro |
| `Lancamento` | Entidade validada na criação; sabe dizer se está atrasada |
| `ResumoMes` | Entradas, despesas, a receber, a pagar, sobra e se o mês fecha |
| `LancamentoRepository` | Interface: `listarPorMes(mes)` devolve lançamentos e itens a revisar |
| `NotionLancamentoRepository` | Consulta o Notion, percorre todas as páginas de resultado e trata o limite de requisições |
| `NotionLancamentoMapper` | Converte uma linha do Notion em `Lancamento` ou em item a revisar |
| `FakeLancamentoRepository` | Dados fictícios para demonstração e testes |
| `ResumoMesService` | Busca o mês, ordena, monta o `ResumoMes` e, no próximo mês, compara as contas fixas com as do atual |
| `SimulacaoPote` | Posição, tamanho e colisão das bolas; não conhece Svelte nem dinheiro |

Telas são componentes Svelte normais, sem classes.

## Tabela no Notion

| Coluna | Tipo | Obrigatória |
|---|---|---|
| Descrição | título | sim |
| Valor | número positivo, em reais | sim |
| Tipo | seleção: Entrada, Saída | sim |
| Status | seleção: Previsto, Pago | sim |
| Data | data do pagamento, ou do vencimento se for prevista | sim |
| Mês de referência | data, dia 1º do mês | sim |
| Categoria | seleção: Casa, Comida, Banco, Saúde, Rua, Outros | não |
| Conta fixa | caixa de marcar; aparece como "fixa" na lista | não |
| Reservado | caixa de marcar; aparece como "já separado" na lista | não |

Para uma entrada, "Pago" quer dizer recebido. "Conta fixa" e "Reservado" não mudam nenhum cálculo.

**Quem já tem uma tabela** ajusta os nomes das colunas e das opções na configuração. Ela fica fora do código, junto com os segredos, para não ir parar numa cópia pública do projeto. O app também aceita **(proposta)**:

- coluna de situação do tipo "status" do Notion, além de "seleção";
- tabela sem a coluna Mês de referência: vale o mês da Data.

Outras diferenças, como valor negativo no lugar do Tipo, pedem ajuste na tabela.

**Para quem é o README (proposta):** alguém que não precisa programar, mas consegue seguir um passo a passo e criar contas no GitHub e na Cloudflare. No fim, uma página de conferência diz se a chave, a tabela e as colunas estão certas, sem mostrar valores.

O README traz um modelo da tabela e um texto pronto de instruções para a Zapia preencher sempre no mesmo formato.

## Erros

- **Linha inválida** (sem descrição, sem valor, valor zero ou negativo, opção desconhecida, sem data): fica fora dos totais e vai para "Revisar", com o motivo.
- **Linha sem mês de referência,** numa tabela que tem essa coluna: é buscada à parte e também vai para "Revisar", em qualquer mês.
- **Limite do Notion atingido:** espera o tempo indicado e tenta de novo, com número máximo de tentativas.
- **Busca incompleta:** se uma página de resultado falhar, o mês inteiro vira erro. Nunca mostra um total parcial.
- **Notion fora do ar ou chave inválida:** mensagem clara na tela, sem expor detalhes internos.

## Segurança

- A conexão do Notion tem só permissão de leitura e acesso só à tabela de finanças.
- A chave fica como segredo na Cloudflare. No computador, em um arquivo ignorado pelo Git.
- Com dados reais, o servidor valida o login do Cloudflare Access em cada requisição. Se o login não estiver configurado, o app recusa o acesso em vez de abrir.
- As respostas com dados não ficam guardadas no navegador nem na rede da Cloudflare.
- A demonstração é uma publicação separada do mesmo código, sem a chave do Notion, e pode ser pública.
- O README avisa que o MCP do Notion age com todas as permissões de quem conecta. Recomenda um espaço do Notion só para finanças.

## Testes

- `Dinheiro` e `MesReferencia`: arredondamento, soma, virada de ano e meses inválidos.
- `ResumoMes`: os três tipos de mês, mês passado com conta em aberto, sobra zero, mês no vermelho, mês sem entradas e mês vazio.
- `Lancamento`: atraso perto da meia-noite, no fuso de São Paulo.
- Mapper: linha válida, campos faltando, opção desconhecida, nomes de coluna trocados.
- Repositório do Notion: várias páginas de resultado, falha no meio, limite atingido e chave inválida, com respostas simuladas.
- `ResumoMesService`: conta fixa faltando no próximo mês, com diferença de acento e de maiúscula.
- API: mês inválido e acesso sem login.
- `SimulacaoPote`: as bolas param, não se sobrepõem, ficam abaixo da linha quando cabe e acima quando passa, com 1, 13 e 31 contas.
- Na mão: celular de verdade, tela pequena, claro e escuro, "reduzir movimento", teclado e leitor de tela.

Nenhum teste usa dado real.

## Custo

R$ 0 no uso pessoal, dentro dos planos grátis: Workers com 100 mil requisições por dia, Access até 50 usuários e API do Notion com média de 3 requisições por segundo.

## Em aberto

Nada aqui impede o começo:

- Nomes e tipos das colunas da tabela atual do autor, sem nenhum valor. São necessários antes de ligar os dados reais.
- Passo a passo da conexão da Zapia com o Notion, que o autor vai descrever para o README.
- Nome do projeto. O ícone do app é uma bola na cor da Chiclete até haver nome.

## Próximas etapas

1. Ver o último mês sem internet, com aviso da hora dos dados.
2. Lançar e editar pelo app, gravando no Notion.
3. IA no app, usando consultas prontas para os números.
4. Se o Notion limitar: banco próprio. Se a Zapia aceitar servidores MCP personalizados (a verificar), o app pode oferecer um, e o WhatsApp continua funcionando sem bot próprio.

Licença: MIT.
