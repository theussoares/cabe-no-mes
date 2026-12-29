# Visualizador de finanças para Notion: plano de construção da etapa 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** um app instalável que lê a tabela de finanças do Notion e mostra o mês passado, o atual e o próximo na tela das bolas.

**Architecture:** o servidor lê o Notion, valida, calcula e entrega o mês pronto em `GET /api/meses/AAAA-MM`. A tela só desenha o que recebe. A origem dos dados fica atrás da interface `LancamentoRepository`, com uma versão Notion e uma fictícia, que serve à demonstração e aos testes.

**Tech Stack:** SvelteKit 3, Svelte 5 (runes), TypeScript, `@notionhq/client` 5, `jose` 6, `@sveltejs/adapter-cloudflare` 10, `cf` 1, Vitest 5, Testing Library, jsdom.

**Spec:** `docs/superpowers/specs/2026-12-28-visualizador-financas-notion-design.md`. Referência de aparência e movimento: `prototipo/bolas.html`. Quando os dois discordam, vale o documento.

## Global Constraints

- Node 22.19 ou mais novo. Caminhos relativos à raiz do projeto. Imports internos por `#lib/...`, com extensão.
- Código do domínio em português, com classes. Telas são componentes Svelte sem classes.
- Dinheiro é sempre inteiro em centavos. A tela não soma nem subtrai valores.
- "Hoje" é no fuso `America/Sao_Paulo`.
- Só leitura no Notion. Nenhum dado real, chave ou nome de pessoa em código, teste, log ou commit.
- Toda resposta com dados leva `cache-control: private, no-store`. Não há service worker nesta etapa.
- Erro nunca vira zero: a barra mostra `R$ …`.
- Texto de 14 px ou mais, toque de 44 px ou mais, contraste de 4,5 para texto e 3 para borda das bolas. Vermelho só para alerta. Ícones em SVG, sem emoji.
- Letra Gabarito servida pelo próprio app. Nenhuma chamada a terceiros pelo navegador.
- Sem biblioteca de física ou de componentes.
- Teste descrito em comentário é escrito com as entradas e os resultados indicados ali.
- Cada commit termina com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Fatos conferidos em 28/12/2026

Testados num projeto descartável ou lidos na documentação oficial. Contrariam o que muita gente lembra de versões antigas.

- **SvelteKit 3:** a configuração fica em `vite.config.ts`, não em `svelte.config.js`. Variáveis de ambiente são declaradas em `src/env.ts` e importadas de `$app/env/private`. `$lib` virou `#lib`.
- **Notion, versão `2026-12-01`:** a consulta é em *data source*, não em *database*, e devolve **só o título** se `filter_properties` não listar as outras colunas.
- **Notion, limites:** uma consulta para em 10.000 linhas e avisa em `request_status.type === "incomplete"`. O SDK espera o `Retry-After` e tenta de novo sozinho em 429 e 529.
- **Cloudflare Access:** `ctx.access` **não chega** ao app quando há arquivos estáticos, que é o nosso caso. O login é validado pelo cabeçalho `Cf-Access-Jwt-Assertion`.
- **Publicação:** `cloudflare.config.ts` e o comando `cf` substituem o Wrangler. `cf deploy --mode demo` **falha** com o SvelteKit; a demonstração sai com `vite build --mode demo` seguido de `cf deploy --prebuilt`. Testado com `--dry-run`, sem publicar.
- **Protótipo das bolas:** com uma conta só e o mês no vermelho, a bola fica maior que o pote e não para. Em pote baixo, pode parar antes do ajuste de tamanho. A Task 8 corrige os dois.

## Boas práticas de Svelte adotadas

Do guia oficial (`svelte.dev/docs/svelte/best-practices`) e de discussões do repositório do Svelte.

- `$state` só para o que muda a tela. Resposta da API usa `$state.raw`: é trocada inteira, nunca editada.
- Valor calculado é `$derived`. `$effect` fica para o que é externo ao Svelte e nunca altera estado.
- Elemento do DOM controlado por código próprio usa `{@attach}`. A posição das bolas não passa por `$state`: 60 mudanças por segundo vão direto ao `style`.
- `window` e `document` por `<svelte:window>` e `<svelte:document>`.
- Prop é tratada como algo que muda. Filho avisa o pai por função recebida como prop.
- Estado compartilhado é uma classe com campos `$state`, criada dentro do componente. Nada de estado em variável de módulo, que no servidor vazaria entre pessoas.
- `{#each}` sempre com chave única. Classes condicionais por objeto em `class`, não `class:`.
- Teste que usa runes tem nome `.svelte.test.ts`. ESLint e Prettier com os plugins oficiais.

## Review Focus

1. **Entrada expirada com o app instalado aberto:** o Access redireciona a busca para a tela de login. O app deve dizer "Sua entrada expirou" e oferecer "Entrar de novo", não culpar o Notion. (Task 11)
2. **Trocar de mês rápido em rede lenta:** a resposta atrasada de um mês não pode aparecer sob o nome de outro. (Task 11)
3. **App aberto na virada do mês:** ao voltar, "atual" precisa ser o mês novo. (Task 11)
4. **Data do Notion com hora e fuso:** `2027-01-01T01:00:00.000Z` ainda é 31 de dezembro em São Paulo. (Task 5)
5. **Coluna renomeada no Notion:** o app deve dizer qual coluna falta, e não mostrar um mês vazio. (Tasks 6 e 12)

## Mapa de arquivos

```
src/env.ts                          variáveis de ambiente
src/hooks.server.ts                 exige login em toda requisição
src/lib/contrato.ts                 tipos que servidor e tela compartilham
src/lib/dominio/                    Dinheiro, datas, MesReferencia, Lancamento, ResumoMes
src/lib/server/repositorio/         LancamentoRepository, Fake..., Notion..., NotionLancamentoMapper
src/lib/server/ResumoMesService.ts  monta a resposta do mês
src/lib/server/GuardaAcesso.ts      valida o login
src/lib/server/configNotion.ts      nomes de colunas e opções
src/lib/server/Conferencia.ts       verifica chave, tabela e colunas
src/lib/server/app.ts               escolhe Notion ou demonstração
src/lib/visual/                     aparencia.ts, icones.ts, cores.css, formato.ts
src/lib/pote/                       SimulacaoPote, montarBolas
src/lib/componentes/                componentes da lista do documento
src/lib/tela/CarregadorMes.svelte.ts  busca e guarda os três meses
src/routes/                         tela, /conferir, /api/meses/[mes], /api/conferencia
```

---

### Task 1: Base do projeto e `Dinheiro`

**Files:**
- Create: estrutura do SvelteKit, `cloudflare.config.ts`, `src/env.ts`, `.env.example`, `LICENSE`, `src/lib/dominio/Dinheiro.ts`
- Modify: `vite.config.ts`, `package.json`, `.gitignore`
- Test: `src/lib/dominio/Dinheiro.test.ts`

**Interfaces:**
- Produces: `class Dinheiro { static readonly ZERO; static deCentavos(c: number): Dinheiro; static deReais(r: number): Dinheiro; static somar(l: Iterable<Dinheiro>): Dinheiro; readonly centavos: number; mais(o): Dinheiro; menos(o): Dinheiro; get negativo(): boolean }`

- [ ] **Step 1: Definir o autor dos commits.** Perguntar ao autor qual e-mail usar. O histórico será público, então recomendar o endereço `noreply` do GitHub. Depois `git init -b main` e `git config user.email <resposta>`, só neste repositório.

- [ ] **Step 2: Criar o projeto**

```bash
npx sv@1.12.1 create . --template minimal --types ts --no-add-ons --no-dir-check --install npm
npm i @notionhq/client jose
npm i -D @sveltejs/adapter-cloudflare cf vitest @testing-library/svelte jsdom @fontsource-variable/gabarito
npm rm @sveltejs/adapter-auto
npx sv@1.12.1 add eslint prettier --install npm
```

Conferir que `docs/` e `prototipo/` continuam iguais. Acrescentar `.dev.vars` e `.claude/` ao `.gitignore`.

- [ ] **Step 3: Configurar.** Em `vite.config.ts`: `defineConfig` de `vitest/config`, `adapter()` da Cloudflare, plugin `svelteTesting()` de `@testing-library/svelte/vite`, `test: { environment: 'jsdom', include: ['src/**/*.test.ts'] }`, mantendo o `compilerOptions.runes` gerado. Scripts: `"test": "vitest run"`.

`src/env.ts` declara `MODO`, `NOTION_TOKEN`, `NOTION_DATA_SOURCE_ID`, `NOTION_CONFIG`, `ACCESS_DOMINIO`, `ACCESS_AUD`, todas com `schema: (v) => v ?? ''`. Assim o app abre e explica o que falta, em vez de cair.

```ts
// cloudflare.config.ts
import { bindings, defineConfig } from 'cf/config';
const segredos = ['NOTION_TOKEN', 'NOTION_DATA_SOURCE_ID', 'NOTION_CONFIG', 'ACCESS_DOMINIO', 'ACCESS_AUD'];
export default defineConfig(({ mode }) => ({
	worker: {
		name: mode === 'demo' ? 'financas-demo' : 'financas',
		compatibilityDate: '2026-12-01',
		env: mode === 'demo'
			? { MODO: bindings.text('demo') }
			: { MODO: bindings.text('notion'), ...Object.fromEntries(segredos.map((s) => [s, bindings.secret()])) }
	}
}));
```

`.env.example` traz as variáveis vazias e um comentário por linha. `LICENSE` é MIT, com o nome de titular que o autor informar.

- [ ] **Step 4: Escrever o teste**

```ts
test('guarda centavos inteiros', () => {
	expect(Dinheiro.deReais(0.1).mais(Dinheiro.deReais(0.2)).centavos).toBe(30);
	expect(Dinheiro.deReais(1.005).centavos).toBe(101);
	expect(Dinheiro.deReais(819.9).centavos).toBe(81990);
});
test('soma, subtrai e reconhece negativo', () => {
	const d = Dinheiro.somar([Dinheiro.deCentavos(150), Dinheiro.deCentavos(50)]);
	expect(d.centavos).toBe(200);
	expect(d.menos(Dinheiro.deCentavos(201)).negativo).toBe(true);
	expect(Dinheiro.somar([]).negativo).toBe(false);
});
test('recusa o que não é número', () => {
	expect(() => Dinheiro.deReais(NaN)).toThrow(RangeError);
	expect(() => Dinheiro.deCentavos(1.5)).toThrow(RangeError);
});
```

- [ ] **Step 5: Rodar e ver falhar.** `npx vitest run src/lib/dominio/Dinheiro.test.ts` → FAIL, módulo não encontrado.
- [ ] **Step 6: Implementar `Dinheiro`,** imutável. Em `deReais`, arredondar com `Math.round(Number(r.toFixed(6) + 'e2'))`, que trata o caso 1,005.
- [ ] **Step 7: Verificar.** `npm test`, `npm run check`, `npm run lint` e `npm run build` → tudo passa, 0 erros.
- [ ] **Step 8: Commit** `chore: base do projeto e Dinheiro`, incluindo `docs/` e `prototipo/`.

---

### Task 2: Datas e `MesReferencia`

**Files:**
- Create: `src/lib/dominio/datas.ts`, `src/lib/dominio/MesReferencia.ts`
- Test: `src/lib/dominio/MesReferencia.test.ts`

**Interfaces:**
- Produces: `hojeEmSaoPaulo(agora: Date): string` e `diaEmSaoPaulo(valor: string): string | null`, ambos em `AAAA-MM-DD`
- Produces: `type SituacaoMes = 'passado' | 'atual' | 'futuro'`; `class MesReferencia { static de(texto: string): MesReferencia; static doDia(dia: string): MesReferencia; readonly texto: string; get nome(): string; get anterior(): MesReferencia; get proximo(): MesReferencia; get primeiroDia(): string; situacao(hoje: string): SituacaoMes; igual(o): boolean }`. `de` lança `MesInvalidoError`.

- [ ] **Step 1: Escrever o teste**

```ts
test('vira o ano', () => {
	expect(MesReferencia.de('2026-12').proximo.texto).toBe('2027-01');
	expect(MesReferencia.de('2027-01').anterior.texto).toBe('2026-12');
	expect(MesReferencia.de('2026-03').nome).toBe('Março');
	expect(MesReferencia.de('2026-03').primeiroDia).toBe('2026-03-01');
});
test.each(['2026-13', '2026-00', '26-01', '2026-1', '', '2026-01-01'])('recusa %s', (t) => {
	expect(() => MesReferencia.de(t)).toThrow(MesInvalidoError);
});
test('situação do mês', () => {
	const s = (m: string) => MesReferencia.de(m).situacao('2026-12-15');
	expect([s('2026-11'), s('2026-12'), s('2027-01')]).toEqual(['passado', 'atual', 'futuro']);
});
test('o dia é o de São Paulo', () => {
	expect(hojeEmSaoPaulo(new Date('2027-01-01T02:59:00Z'))).toBe('2026-12-31');
	expect(hojeEmSaoPaulo(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01-01');
	expect(diaEmSaoPaulo('2026-12-05')).toBe('2026-12-05');
	expect(diaEmSaoPaulo('2027-01-01T01:00:00.000Z')).toBe('2026-12-31');
	expect(diaEmSaoPaulo('2026-02-30')).toBeNull();
	expect(diaEmSaoPaulo('ontem')).toBeNull();
});
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/dominio/MesReferencia.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** Fuso com `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })`. Data sem hora nunca passa por fuso.
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat: datas e MesReferencia`

---

### Task 3: `Lancamento` e `ResumoMes`

**Files:**
- Create: `src/lib/contrato.ts`, `src/lib/dominio/Lancamento.ts`, `src/lib/dominio/ResumoMes.ts`
- Test: `src/lib/dominio/ResumoMes.test.ts`, `src/lib/dominio/Lancamento.test.ts`

**Interfaces:**
- Consumes: `Dinheiro`, `MesReferencia`, `SituacaoMes`
- Produces, em `contrato.ts`:

```ts
export type Grupo = 'casa' | 'comida' | 'banco' | 'saude' | 'rua' | 'outro';
export type Tipo = 'entrada' | 'saida';
export type NomeIcone = 'casa' | 'wifi' | 'raio' | 'papel' | 'academia' | 'cartao' | 'assinatura' | 'carrinho' | 'carro'
	| 'remedio' | 'talher' | 'presente' | 'escudo' | 'ferramenta' | 'trabalho' | 'mais';
export interface LancamentoDTO { id: string; descricao: string; centavos: number; tipo: Tipo; pago: boolean; atrasado: boolean;
	dia: number; data: string; fixa: boolean; reservado: boolean; grupo: Grupo; icone: NomeIcone }
export interface RevisarDTO { id: string; descricao: string; motivo: string }
export interface ResumoDTO { entradas: number; despesas: number; pagas: number; aReceber: number; aPagar: number; sobra: number; fecha: boolean }
export interface MesResposta { mes: string; situacao: SituacaoMes; resumo: ResumoDTO; lancamentos: LancamentoDTO[];
	revisar: RevisarDTO[]; fixasFaltando: string[]; buscadoEm: string }
export type CodigoErro = 'mes-invalido' | 'sem-acesso' | 'configuracao' | 'chave-invalida' | 'tabela' | 'limite' | 'notion-fora';
export interface ErroResposta { erro: CodigoErro; detalhe?: string }
```

- Produces: `class Lancamento { constructor(d: { id; descricao; valor: Dinheiro; tipo: Tipo; pago: boolean; data: string; mes: MesReferencia; fixa: boolean; reservado: boolean; grupo: Grupo; icone: NomeIcone }); atrasado(hoje: string): boolean; paraDTO(hoje: string): LancamentoDTO }`. Lança `LancamentoInvalidoError` se a descrição for vazia ou o valor não for positivo.
- Produces: `class ResumoMes { constructor(l: readonly Lancamento[], situacao: SituacaoMes); entradas; despesas; pagas; aReceber; aPagar; sobra: Dinheiro; fecha: boolean; paraDTO(): ResumoDTO }`

- [ ] **Step 1: Escrever os testes.** Helper `lanc(tipo, reais, pago, data = '2026-12-10')`.

```ts
const mes = [lanc('entrada', 5000, true), lanc('entrada', 800, false), lanc('saida', 2060, true), lanc('saida', 1740, false)];
test.each(['atual', 'futuro'] as const)('%s soma o previsto', (s) => {
	expect(new ResumoMes(mes, s).paraDTO()).toEqual({ entradas: 580000, despesas: 380000, pagas: 206000, aReceber: 80000, aPagar: 174000, sobra: 200000, fecha: true });
});
test('mês passado conta só o que aconteceu', () => {
	expect(new ResumoMes(mes, 'passado').paraDTO()).toEqual({ entradas: 500000, despesas: 206000, pagas: 206000, aReceber: 80000, aPagar: 174000, sobra: 294000, fecha: true });
});
test('sobra zero fecha, um centavo a menos não', () => {
	expect(new ResumoMes([lanc('entrada', 100, true), lanc('saida', 100, true)], 'atual').fecha).toBe(true);
	expect(new ResumoMes([lanc('entrada', 100, true), lanc('saida', 100.01, true)], 'atual').fecha).toBe(false);
});
test('sem entradas fica no vermelho; vazio fecha em zero', () => {
	expect(new ResumoMes([lanc('saida', 10, false)], 'atual').fecha).toBe(false);
	expect(new ResumoMes([], 'atual').paraDTO()).toMatchObject({ sobra: 0, fecha: true });
});
// Lancamento.test.ts
test('atrasa no dia seguinte, em qualquer mês, e nunca se foi pago', () => {
	expect(lanc('saida', 10, false, '2026-12-15').atrasado('2026-12-15')).toBe(false);
	expect(lanc('saida', 10, false, '2026-12-14').atrasado('2026-12-15')).toBe(true);
	expect(lanc('entrada', 10, false, '2026-11-14').atrasado('2026-12-15')).toBe(true);
	expect(lanc('saida', 10, true, '2026-12-14').atrasado('2026-12-15')).toBe(false);
});
test('recusa valor zero e descrição vazia', () => {
	expect(() => lanc('saida', 0, true)).toThrow(LancamentoInvalidoError);
	expect(() => lanc('saida', 10, true, '2026-12-10', '  ')).toThrow(LancamentoInvalidoError);
});
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/dominio` → FAIL nos dois arquivos novos.
- [ ] **Step 3: Implementar** os três arquivos. `contrato.ts` só tem tipos.
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat: Lancamento e ResumoMes`

---

### Task 4: Demonstração e `ResumoMesService`

**Files:**
- Create: `src/lib/server/repositorio/LancamentoRepository.ts`, `src/lib/server/repositorio/FakeLancamentoRepository.ts`, `src/lib/server/ResumoMesService.ts`, `src/lib/dominio/texto.ts`
- Test: `src/lib/server/ResumoMesService.test.ts`

**Interfaces:**
- Produces: `interface LancamentosDoMes { lancamentos: Lancamento[]; revisar: RevisarDTO[] }`; `interface LancamentoRepository { listarPorMes(mes: MesReferencia): Promise<LancamentosDoMes> }`
- Produces: `class FakeLancamentoRepository implements LancamentoRepository { constructor(hoje: string) }`
- Produces: `class ResumoMesService { constructor(repo: LancamentoRepository, relogio?: () => Date); resumir(mes: MesReferencia): Promise<MesResposta> }`
- Produces: `normalizar(t: string): string`, sem acento, em minúsculas, com espaços únicos

**Dados fictícios:** os do `DATA` em `prototipo/bolas.html`, relativos ao mês de `hoje`. No mês passado, tudo pago menos Assinatura. No atual, pago se o dia for anterior a hoje, menos Energia, que fica sempre prevista. No próximo, nada pago. Dia maior que o fim do mês vira o último dia. O mês atual traz em `revisar` a linha "Estacionamento", com motivo "Sem valor". São "fixa" os itens `fix`; "Imposto" do mês atual é também `reservado`.

- [ ] **Step 1: Escrever o teste**

```ts
const servico = (repo = new FakeLancamentoRepository('2026-12-15')) => new ResumoMesService(repo, () => new Date('2026-12-15T15:00:00Z'));
test.each([['2026-11', 550000, 407000, 143000], ['2026-12', 580000, 380000, 200000], ['2027-01', 500000, 390000, 110000]])
('demonstração de %s', async (m, entradas, despesas, sobra) => {
	expect((await servico().resumir(MesReferencia.de(m))).resumo).toMatchObject({ entradas, despesas, sobra });
});
test('ordena por data e marca atraso', async () => {
	const r = await servico().resumir(MesReferencia.de('2026-12'));
	expect(r.lancamentos.map((l) => l.data)).toEqual(r.lancamentos.map((l) => l.data).toSorted());
	expect(r.lancamentos.filter((l) => l.atrasado).map((l) => l.descricao)).toEqual(['Energia']);
	expect(r.revisar[0].motivo).toBe('Sem valor');
});
test('avisa fixa que falta no próximo mês, sem se confundir com acento', async () => {
	// repositório de teste: atual tem fixas 'Água', 'Internet', 'Cartão'; próximo tem 'agua' e, em revisar, 'INTERNET'
	expect((await servico(repoFixas).resumir(MesReferencia.de('2027-01'))).fixasFaltando).toEqual(['Cartão']);
	expect((await servico(repoFixas).resumir(MesReferencia.de('2026-12'))).fixasFaltando).toEqual([]);
});
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/server/ResumoMesService.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** Só saídas fixas entram na comparação, sem repetir nomes. No próximo mês, as duas buscas são paralelas. Se uma falhar, `resumir` falha.
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat: demonstração e ResumoMesService`

---

### Task 5: Configuração, aparência e `NotionLancamentoMapper`

**Files:**
- Create: `src/lib/server/configNotion.ts`, `src/lib/visual/aparencia.ts`, `src/lib/server/repositorio/NotionLancamentoMapper.ts`
- Test: `src/lib/server/repositorio/NotionLancamentoMapper.test.ts`, `src/lib/server/configNotion.test.ts`

**Interfaces:**
- Produces:

```ts
export type Campo = 'descricao' | 'valor' | 'tipo' | 'status' | 'data' | 'mes' | 'categoria' | 'fixa' | 'reservado';
export interface ConfigNotion {
	colunas: Record<Exclude<Campo, 'mes'>, string> & { mes: string | null };
	opcoes: { entrada: string[]; saida: string[]; previsto: string[]; pago: string[] };
	categorias: Record<string, Grupo>;
}
export function lerConfigNotion(json: string): ConfigNotion; // '' vira o padrão; lança ConfigInvalidaError
export function aparencia(categoria: string | null, descricao: string, categorias: Record<string, Grupo>): { grupo: Grupo; icone: NomeIcone };
export class NotionLancamentoMapper {
	constructor(config: ConfigNotion);
	converter(pagina: PageObjectResponse): Lancamento | RevisarDTO;
}
```

**Valores:** colunas padrão `Descrição, Valor, Tipo, Status, Data, Mês de referência, Categoria, Conta fixa, Reservado`. Opções padrão `Entrada`, `Saída`, `Previsto`, `Pago`. `NOTION_CONFIG` traz só o que muda, por exemplo `{"colunas":{"valor":"Preço","mes":null},"opcoes":{"pago":["Pago","Quitado"]},"categorias":{"Moradia":"casa"}}`. Chave desconhecida é erro, para um erro de digitação não passar calado. Nomes de colunas são exatos; opções e categorias comparam com `normalizar`.

**Ícones:** padrão por grupo: casa `casa`, comida `talher`, banco `cartao`, saude `remedio`, rua `carro`, outro `papel`; entrada `trabalho`. Palavras na descrição que trocam só o ícone: `internet|wifi` wifi, `energia|luz` raio, `imposto|boleto` papel, `academia` academia, `cartao|fatura` cartao, `assinatura|streaming` assinatura, `mercado|feira` carrinho, `farmacia` remedio, `presente` presente, `seguro` escudo, `conserto|manutencao` ferramenta. Comparação por palavra inteira.

**Motivos, nesta ordem, só o primeiro:** `Sem descrição`, `Sem valor`, `Valor precisa ser maior que zero`, `Tipo não reconhecido`, `Situação não reconhecida`, `Sem data`, `Sem mês de referência`. Linha sem descrição aparece como "Sem descrição".

- [ ] **Step 1: Escrever os testes.** Helper `pagina(props)` com dados fictícios, no formato da API.

```ts
test('linha completa', () => {
	const l = mapper.converter(pagina({})) as Lancamento;
	expect(l.paraDTO('2026-12-15')).toMatchObject({ descricao: 'Energia', centavos: 18050, tipo: 'saida', pago: false, atrasado: true, dia: 12, grupo: 'casa', icone: 'raio' });
	expect(l.mes.texto).toBe('2026-12');
});
test.each([
	[{ Descrição: titulo('') }, 'Sem descrição'], [{ Valor: numero(null) }, 'Sem valor'], [{ Valor: numero(-5) }, 'Valor precisa ser maior que zero'],
	[{ Valor: numero(0.001) }, 'Valor precisa ser maior que zero'], [{ Tipo: selecao('Troca') }, 'Tipo não reconhecido'],
	[{ Status: selecao(null) }, 'Situação não reconhecida'], [{ Data: data(null) }, 'Sem data'], [{ 'Mês de referência': data(null) }, 'Sem mês de referência']
])('vai para revisar: %o', (props, motivo) => expect(mapper.converter(pagina(props))).toMatchObject({ motivo }));
test('mês de referência vence a data', () => expect(mes(pagina({ Data: data('2026-12-31'), 'Mês de referência': data('2027-01-01') }))).toBe('2027-01'));
test('data com hora usa o dia de São Paulo', () => expect((mapper.converter(pagina({ Data: data('2027-01-01T01:00:00.000Z') })) as Lancamento).data).toBe('2026-12-31'));
test('aceita coluna do tipo status e título em pedaços', () => { /* Status: { type: 'status', status: { name: 'pago' } } → pago true; título 'Ener' + 'gia' → 'Energia' */ });
test('sem coluna de mês, usa o mês da data', () => { /* config com mes: null, Data 2026-11-20 → '2026-11' */ });
test('categoria vazia ou desconhecida vira outro, sem revisar', () => { /* selecao(null) e selecao('Pets') → grupo 'outro' */ });
// configNotion.test.ts
test('junta com o padrão e recusa engano', () => {
	expect(lerConfigNotion('').colunas.valor).toBe('Valor');
	expect(lerConfigNotion('{"colunas":{"valor":"Preço"}}').colunas).toMatchObject({ valor: 'Preço', tipo: 'Tipo' });
	expect(() => lerConfigNotion('{"coluna":{}}')).toThrow(ConfigInvalidaError);
	expect(() => lerConfigNotion('{')).toThrow(ConfigInvalidaError);
});
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/server` → FAIL nos arquivos novos.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat: leitura das linhas do Notion`

---

### Task 6: `NotionLancamentoRepository`

**Files:**
- Create: `src/lib/server/repositorio/NotionLancamentoRepository.ts`, `src/lib/server/erros.ts`
- Test: `src/lib/server/repositorio/NotionLancamentoRepository.test.ts`

**Interfaces:**
- Consumes: `ConfigNotion`, `NotionLancamentoMapper`, `LancamentoRepository`
- Produces: `class FonteError extends Error { constructor(readonly codigo: CodigoErro, readonly detalhe?: string) }`
- Produces: `criarClienteNotion(token: string, fetchFn?: typeof fetch): Client`
- Produces: `class NotionLancamentoRepository implements LancamentoRepository { constructor(cliente: Client, dataSourceId: string, config: ConfigNotion) }`
- Produces: `conferirColunas(esquema: DataSourceObjectResponse, config: ConfigNotion): { existentes: string[]; problemas: string[] }`, usada também na Task 12

**Regras:**
- Cliente com `notionVersion: '2026-12-01'`, `logLevel: LogLevel.ERROR`, `timeoutMs: 15000`, `retry: { maxRetries: 2 }` e `fetch: (u, i) => fetchFn(u, i)`.
- Primeiro `dataSources.retrieve`, para conferir colunas. Coluna obrigatória ausente ou de tipo errado lança `FonteError('tabela', 'Coluna "Valor" não encontrada')`. Opcionais ausentes são ignoradas. Tipos aceitos: `title`; `number`; `select` ou `status` em tipo, status e categoria; `date`; `checkbox`.
- Consultas com `filter_properties: existentes`, `page_size: 100` e filtro de data `on_or_after` o primeiro dia e `before` o primeiro dia do mês seguinte. O filtro usa a coluna de mês. Sem ela (`mes: null`), usa Data.
- Em paralelo, linhas com a coluna de mês vazia (`is_empty: true`). Sem coluna de mês, a busca é por Data vazia. O resultado vai para `revisar` em qualquer mês.
- Seguir `next_cursor` até o fim, sem repetir `id`. `request_status.type === 'incomplete'` lança `FonteError('limite')`.
- Erros do SDK: `unauthorized` e `restricted_resource` → `chave-invalida`; `object_not_found` e `validation_error` → `tabela`; `rate_limited` → `limite`; todo o resto → `notion-fora`. O `detalhe` nunca leva a mensagem do Notion.

- [ ] **Step 1: Escrever o teste.** `fetch` falso com fila de respostas e registro das chamadas.

```ts
test('junta todas as páginas, sem repetir', async () => { /* página 1 [a, b] has_more, página 2 [b, c] → ids ['a','b','c']; 2ª chamada com start_cursor 'x' */ });
test('pede só as colunas que existem', async () => { /* esquema sem Reservado → filter_properties da URL tem 'Valor' e não tem 'Reservado' */ });
test('filtra o mês inteiro', async () => { /* corpo contém on_or_after '2026-12-01' e before '2027-01-01' na coluna 'Mês de referência' */ });
test('linha sem mês aparece em revisar', async () => expect((await repo.listarPorMes(dez)).revisar[0].motivo).toBe('Sem mês de referência'));
test('falha no meio não devolve parte', async () => { /* página 1 ok, página 2 com 500 */ await expect(repo.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'notion-fora' }); });
test('resultado cortado é erro', async () => { /* request_status incomplete */ await expect(repo.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'limite' }); });
test('espera e tenta de novo no 429', async () => { /* 429 com retry-after 0, depois 200 → resolve, 1 chamada a mais */ });
test('chave inválida e coluna renomeada', async () => {
	/* 401 */ await expect(repoSemChave.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'chave-invalida' });
	/* esquema com 'Preço' no lugar de 'Valor' */ await expect(repoRenomeado.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'tabela', detalhe: 'Coluna "Valor" não encontrada' });
});
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/server/repositorio/NotionLancamentoRepository.test.ts` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS, em menos de 10 s.
- [ ] **Step 5: Commit** `feat: leitura do Notion`

---

### Task 7: Login e API

**Files:**
- Create: `src/lib/server/GuardaAcesso.ts`, `src/lib/server/app.ts`, `src/hooks.server.ts`, `src/routes/api/meses/[mes]/+server.ts`
- Test: `src/lib/server/GuardaAcesso.test.ts`, `src/routes/api/meses/[mes]/server.test.ts`

**Interfaces:**
- Produces: `class GuardaAcesso { constructor(o: { modo: string; desenvolvimento: boolean; dominio: string; aud: string; chaves?: JWTVerifyGetKey }); autorizar(r: Request): Promise<boolean> }`
- Produces: `criarGuarda(): GuardaAcesso`, `criarServico(agora?: () => Date): ResumoMesService`, `responderErro(e: unknown): Response`
- Produces: `GET /api/meses/[mes]` → `MesResposta` ou `ErroResposta`

**Regras:**
- Demonstração só com `MODO === 'demo'` exato; nela, `app.ts` nunca lê as variáveis do Notion. Qualquer outro valor exige login.
- Login livre só com `dev` de `$app/env`, que é `false` em todo build publicado.
- Sem `ACCESS_DOMINIO` ou `ACCESS_AUD`: recusa. Qualquer exceção na validação também recusa. Com eles: `jwtVerify` do cabeçalho `cf-access-jwt-assertion`, com `issuer`, `audience` e `algorithms: ['RS256']`, e chaves de `${dominio}/cdn-cgi/access/certs`. `criarGuarda` guarda uma instância só, para reaproveitar as chaves.
- O hook cobre toda requisição. Recusa: 403, com `ErroResposta` em `/api/` e, nas páginas, o texto "Acesso não autorizado. Entre pelo Cloudflare Access."
- Só os três meses em volta de hoje. Fora disso ou mal escrito: 400 `mes-invalido`.
- Códigos: `sem-acesso` 403, `configuracao` 500, `limite` 503, os demais 502. Erro desconhecido: 500 `notion-fora`. O log registra só o código.

- [ ] **Step 1: Escrever os testes.** Chaves geradas com `generateKeyPair('RS256')` e `createLocalJWKSet`.

```ts
test('aceita só o token certo', async () => {
	expect(await guarda.autorizar(req(await token({})))).toBe(true);
	expect(await guarda.autorizar(req(await token({ aud: 'outro' })))).toBe(false);
	expect(await guarda.autorizar(req(await token({ iss: 'https://outro.cloudflareaccess.com' })))).toBe(false);
	expect(await guarda.autorizar(req(await token({ exp: '-1m' })))).toBe(false);
	expect(await guarda.autorizar(req(await token({ chave: outraChave })))).toBe(false);
	expect(await guarda.autorizar(req(null))).toBe(false);
});
test('sem configuração, fecha', async () => {
	for (const modo of ['notion', '', 'Demo']) expect(await new GuardaAcesso({ modo, desenvolvimento: false, dominio: '', aud: '' }).autorizar(req(null))).toBe(false);
	expect(await new GuardaAcesso({ modo: 'demo', desenvolvimento: false, dominio: '', aud: '' }).autorizar(req(null))).toBe(true);
});
// server.test.ts, com vi.mock de '$app/env/private' em MODO 'demo'
test('devolve o mês e não deixa guardar', async () => { /* mês atual → 200, 'cache-control' === 'private, no-store', corpo.mes === mês atual */ });
test.each(['2026-13', 'abc', '2020-01'])('recusa %s', async (mes) => { /* 400 e { erro: 'mes-invalido' } */ });
test('erro não expõe detalhe interno', () => { /* responderErro(new Error('segredo')) → 500, corpo sem 'segredo' */ });
test('hook barra /api sem login', async () => { /* MODO 'notion' sem ACCESS_* → handle devolve 403 e resolve não é chamado */ });
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/server/GuardaAcesso.test.ts src/routes/api` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS.
- [ ] **Step 5: Conferir no ambiente da Cloudflare.** `npx vite build --mode demo && npx vite preview --mode demo`, depois `curl -i localhost:4173/api/meses/<mês atual>` → 200. Repetir sem `--mode demo` → 403.
- [ ] **Step 6: Commit** `feat: login e API do mês`

---

### Task 8: `SimulacaoPote`

**Files:**
- Create: `src/lib/pote/SimulacaoPote.ts`, `src/lib/pote/montarBolas.ts`
- Test: `src/lib/pote/SimulacaoPote.test.ts`, `src/lib/pote/montarBolas.test.ts`

**Interfaces:**
- Produces:

```ts
export interface ItemPote { id: string; peso: number }
export interface PosicaoBola { readonly id: string; x: number; y: number; r: number; giro: number }
export class SimulacaoPote {
	static readonly FOLGA = 104;
	constructor(largura: number, altura: number);
	definir(itens: ItemPote[], capacidade: number, passou: boolean): void;   // solta todas do alto
	atualizar(itens: ItemPote[], capacidade: number, passou: boolean): void; // mantém as que já existem
	redimensionar(largura: number, altura: number): void;
	avancar(segundos: number): void;
	assentar(): void;                                                         // reduzir movimento: resultado final direto
	segurar(id: string, x: number, y: number): void; mover(x: number, y: number): void; soltar(): void; pular(id: string): void;
	get bolas(): readonly PosicaoBola[]; get linhaY(): number; get parada(): boolean;
}
export type BolaDoMes = { id: string; peso: number; lancamento: LancamentoDTO } | { id: 'mais'; peso: number; quantidade: number };
export function montarBolas(lancamentos: LancamentoDTO[], limite?: number): BolaDoMes[]; // limite padrão 30
```

**Algoritmo:** portar `radius`, `drop`, `fit` e `step` de `prototipo/bolas.html`, com os mesmos números, e mudar quatro pontos:
1. Raio limitado a `largura / 2 - 1`. Se o mês passou e uma bola chegou nesse limite sem a pilha cruzar a linha, a linha desce: `linhaY = max(linhaY, topo + 20)`. Fora disso, `linhaY = FOLGA`.
2. `parada` só fica `true` depois de 70 quadros e com o último ajuste de tamanho terminado.
3. `passou` vem de fora (`!resumo.fecha`), não da soma das bolas. No mês passado as duas coisas diferem.
4. `capacidade` zero usa a soma dos pesos.

Em `atualizar`, bola existente guarda posição e vai ao novo raio aos poucos; bola nova cai do alto. Pesos e raios são números comuns: a classe não conhece dinheiro nem Svelte.

- [ ] **Step 1: Escrever os testes**

```ts
const casos = [[320, 250], [375, 470], [430, 560]].flatMap(([l, a]) => [1, 13, 31].flatMap((n) => [false, true].map((p) => [l, a, n, p] as const)));
test.each(casos)('%i x %i, %i contas, passou %s', (l, a, n, passou) => {
	const itens = Array.from({ length: n }, (_, i) => ({ id: String(i), peso: 20 + ((i * 7919) % 900) }));
	const soma = itens.reduce((t, x) => t + x.peso, 0);
	const s = new SimulacaoPote(l, a);
	s.definir(itens, passou ? soma * 0.92 : soma * 1.5, passou);
	for (let q = 0; q < 900 && !s.parada; q++) s.avancar(1 / 60);
	expect(s.parada).toBe(true);
	const topo = Math.min(...s.bolas.map((b) => b.y - b.r));
	if (passou) expect(topo).toBeLessThan(s.linhaY); else expect(topo).toBeGreaterThanOrEqual(s.linhaY);
	for (const b of s.bolas) { expect(b.x - b.r).toBeGreaterThan(-0.5); expect(b.x + b.r).toBeLessThan(l + 0.5); expect(b.y + b.r).toBeLessThan(a + 0.5); }
	for (const b of s.bolas) for (const c of s.bolas) if (b.id < c.id) expect(b.r + c.r - Math.hypot(b.x - c.x, b.y - c.y)).toBeLessThan(1);
});
test('área acompanha o valor', () => { /* pesos 100 e 400, capacidade 2000, 375x470 → r2/r1 perto de 2 (toBeCloseTo, 1) */ });
test('atualizar não mexe em quem ficou', () => { /* assentar com a,b,c; atualizar sem c → a e b no mesmo x (±1) logo depois; bolas.length 2 */ });
test('capacidade zero não quebra', () => { /* definir([{id:'a',peso:10}], 0, true); assentar() → r finito */ });
test('segurar leva a bola e nunca passa da parede', () => { /* segurar, mover(-500, 200), 60 quadros → x - r > -1; soltar → para */ });
// montarBolas.test.ts
test('até 30 fica igual, acima junta as menores', () => {
	expect(montarBolas(saidas(30))).toHaveLength(30);
	const b = montarBolas(saidas(41)); // valores 1..41
	expect(b).toHaveLength(30);
	expect(b.at(-1)).toMatchObject({ id: 'mais', quantidade: 12, peso: 78 });
});
test('entradas não viram bola', () => expect(montarBolas([entrada])).toEqual([]));
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/pote` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS, em menos de 20 s.
- [ ] **Step 5: Commit** `feat: simulação do pote`

---

### Task 9: Cores e componentes simples

**Files:**
- Create: `src/lib/visual/cores.css`, `src/lib/visual/icones.ts`, `src/lib/visual/formato.ts`, e em `src/lib/componentes/`: `Icone.svelte`, `Botao.svelte`, `Bola.svelte`, `Meses.svelte`, `Totais.svelte`, `LinhaLimite.svelte`, `BarraSobra.svelte`
- Modify: `src/routes/+layout.svelte`, `src/app.html`
- Test: `src/lib/visual/visual.test.ts`, `src/lib/componentes/componentes.test.ts`

**Interfaces:**
- Produces: `reais(c: number): string` ("R$ 1.430"), `reaisCompleto(c: number): string` ("R$ 1.430,00"), `situacaoTexto(l: LancamentoDTO): string`, `rotulo(l: LancamentoDTO): string`
- Produces, props: `Icone { nome: NomeIcone; tamanho?: number }`, `Botao { carregando?, desativado?, onclick, children }`, `Bola { bola: BolaDoMes; comTexto: boolean; tocada: boolean; aoTocar }`, `Meses { meses: { texto; nome }[]; aberto: string; aoTrocar }`, `Totais { resumo: ResumoDTO | null; situacao: SituacaoMes }`, `LinhaLimite { y: number; passou: boolean }`, `BarraSobra { resumo: ResumoDTO | null; situacao: SituacaoMes; aoVerContas }`

**Visual:** copiar CSS, desenhos dos ícones e medidas de `prototipo/bolas.html`. `cores.css` declara os valores das duas tabelas de cor do documento com os nomes de variável do protótipo: claro no `:root`, escuro em `@media (prefers-color-scheme: dark)`. Tamanhos de texto só 48, 32, 29, 17 e 14. Bola com raio menor que 22 px ganha área de toque de 44 px por `::after`.

**Textos fixos:** situação: `paga`, `a pagar`, `atrasada`, `recebido`, `a receber`, `a receber, atrasada`. Rótulo: `Energia, R$ 180,00, atrasada, dia 12`. Totais: `R$ 800 a receber`, `tudo recebido`, `R$ 1.740 a pagar`, `tudo pago`; no mês passado, `não recebido` e `em aberto`. Barra: `Deve sobrar`, `Vai faltar`, `Sobrou`, `Faltou`. Linha: `até aqui cabe`, `passou do que você ganha`. Bola "mais": `+12`, com nome acessível `Mais 12 contas. Ver lista`. Sem resumo: `R$ …`.

- [ ] **Step 1: Escrever os testes**

```ts
test('formata', () => { expect(reais(143000)).toBe('R$ 1.430'); expect(reaisCompleto(18050)).toBe('R$ 180,50'); }); // espaço comum
test('contraste das cores do documento', () => { /* lê cores.css; claro e escuro: ink, apoio, alerta e texto nas bolas ≥ 4.5; borda-* sobre o fundo ≥ 3 */ });
test.each([['atual', 200000, 'Deve sobrar'], ['atual', -50000, 'Vai faltar'], ['passado', 143000, 'Sobrou'], ['passado', -1, 'Faltou'], ['futuro', 0, 'Deve sobrar']])
('barra %s %i', (situacao, sobra, texto) => { /* mostra o texto; valor sem sinal de menos */ });
test('sem resumo mostra R$ … e nunca R$ 0', () => { /* BarraSobra e Totais com resumo null */ });
test('bola é botão com nome completo e selo de atraso', () => { /* getByRole('button', { name: 'Energia, R$ 180,00, atrasada, dia 12' }) contém '!' */ });
test('nome dentro da bola só com comTexto', () => { /* true mostra 'Aluguel'; false só o ícone, com o mesmo nome acessível */ });
test('mês aberto tem aria-pressed', () => { /* um só com 'true' */ });
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/visual src/lib/componentes` → FAIL.
- [ ] **Step 3: Implementar.** Importar `@fontsource-variable/gabarito` no layout. `app.html` com `lang="pt-BR"`, `viewport-fit=cover` e zoom liberado.
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat: cores Chiclete e componentes`

---

### Task 10: Pote, aviso e painel de contas

**Files:**
- Create: `src/lib/componentes/Pote.svelte`, `Aviso.svelte`, `PainelContas.svelte`, `ItemConta.svelte`
- Test: `src/lib/componentes/painel.test.ts`

**Interfaces:**
- Consumes: `SimulacaoPote`, `montarBolas`, componentes da Task 9
- Produces, props: `Pote { mes: MesResposta | null; carregando: boolean; tocada: string | null; aoTocar(id: string); aoVerLista() }`, `PainelContas { mes: MesResposta; nomeMes: string; aberto: boolean; aoFechar() }`, `Aviso { tipo: 'legenda' | 'conta' | 'revisar' | 'fixas' | 'velho'; conta?: LancamentoDTO; quantidade?: number; nomeMes?: string; hora?: string; aoVer?() }`

**Comportamento:**
- `Pote` guarda a simulação fora do `$state` e escreve `transform` e tamanho direto em cada bola, por `{@attach}`. Só `comTexto` (raio acima de 50 px) é estado, e só muda quando cruza o limite.
- `Pote` usa um `requestAnimationFrame` que para quando `parada` e volta ao tocar, atualizar ou mudar de tamanho (`ResizeObserver`). Mês diferente chama `definir`; mesmo mês chama `atualizar`. Bola que sai some em 0,42 s; conta paga enche em 0,7 s e pula.
- Arrastar usa Pointer Events com captura, solta em `pointercancel` e limita a velocidade a 1500, como no protótipo. `touch-action: none` só nas bolas.
- "Reduzir movimento": `assentar()`, sem arrastar e sem transições.
- Carregando sem dados: seis bolas vazias flutuando e "Buscando no Notion". Mês sem saídas e sem entradas: "Nenhuma conta em fevereiro" e "Mande a primeira para a Zapia no WhatsApp".
- `Pote` passa à simulação `capacidade = resumo.entradas` e `passou = !resumo.fecha`.
- Painel: seções `Faltam em janeiro` (só os nomes de `fixasFaltando`, sem valor, quando houver), `A revisar`, `Falta pagar`, `Já pagas`, `Entradas`, por dia, com o total de cada uma vindo pronto do resumo: `aPagar`, `pagas` e `entradas`. Item mostra centavos, `fixa` e `já separado`. Usa `<dialog>` com `showModal()`, que já prende o foco e fecha com Esc; ao fechar, o foco volta a "Ver contas".
- Avisos: `1 conta fora do total. Ver`, `Faltam 3 contas fixas em janeiro. Ver` ("Falta 1 conta fixa" no singular). Ordem quando há mais de um: conta tocada, dados velhos, revisar, fixas, legenda. O aviso é `role="status"`.

- [ ] **Step 1: Escrever os testes.** O jsdom não tem `showModal`; criar um substituto em `src/lib/teste/preparar.ts` e registrá-lo em `setupFiles`.

```ts
test('separa as contas e mostra os totais', () => { /* demonstração de dezembro em 15/12 → 'Falta pagar' com 'R$ 1.740,00', 'Já pagas' com 'R$ 2.060,00', 'Estacionamento' com 'Sem valor' */ });
test('mostra quais contas fixas faltam', () => { /* fixasFaltando ['Cartão'] → seção 'Faltam em janeiro' com 'Cartão'; vazio → sem a seção */ });
test('mês passado chama de em aberto', () => { /* título 'Em aberto' no lugar de 'Falta pagar' */ });
test('mostra fixa e já separado', () => { /* item Imposto contém 'fixa' e 'já separado' */ });
test('singular e plural', () => { /* 1 → 'Falta 1 conta fixa em janeiro. Ver'; 3 → 'Faltam 3 contas fixas em janeiro. Ver'; revisar 2 → '2 contas fora do total. Ver' */ });
test('mês vazio convida', () => { /* Pote sem lançamentos → 'Nenhuma conta em fevereiro' */ });
test('com reduzir movimento, as bolas já estão no lugar', () => { /* matchMedia true → nenhum requestAnimationFrame pedido */ });
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/componentes/painel.test.ts` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar.** Mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat: pote e lista de contas`

---

### Task 11: Tela completa e busca dos meses

**Files:**
- Create: `src/lib/tela/CarregadorMes.svelte.ts`, `src/lib/componentes/Abertura.svelte`, `src/lib/componentes/EstadoErro.svelte`, `src/routes/+page.server.ts`
- Modify: `src/routes/+page.svelte`
- Test: `src/lib/tela/CarregadorMes.svelte.test.ts`

**Interfaces:**
- Produces:

```ts
export type Falha = 'sem-internet' | 'entrada-expirada' | 'notion' | 'configuracao';
export class CarregadorMes {
	constructor(o?: { buscar?: typeof fetch; agora?: () => Date });
	readonly meses: { texto: string; nome: string }[]; // três, do servidor de hoje
	readonly aberto: string; readonly dados: MesResposta | null;
	readonly carregando: boolean; readonly falha: Falha | null;
	abrir(mes: string): Promise<void>; atualizar(): Promise<void>; voltar(): Promise<void>;
}
```

**Regras:**
- Guarda os meses já vistos em memória, só enquanto o app está aberto. Atualização mantém os números anteriores na tela. Só a resposta do pedido mais recente do mês aberto muda a tela.
- `fetch` com `redirect: 'manual'`, `cache: 'no-store'` e `AbortSignal.timeout(30000)`. Resposta `opaqueredirect`, 401 ou 403 → `entrada-expirada`. Falha de rede → `sem-internet`. `configuracao`, `chave-invalida` e `tabela` → `configuracao`, com link para `/conferir`. O resto → `notion`.
- `voltar()` roda em `visibilitychange` visível e em `pageshow`. Recalcula os três meses; se o mês aberto era o atual e o mês virou, abre o novo atual.
- Falha com dados já na tela: números ficam, com o aviso `Sem atualizar desde 14:32`. Sem dados: `EstadoErro` no pote e `R$ …` na barra.
- Textos: `Sem internet`, `O Notion não respondeu`, `Sua entrada expirou`, `Falta ajustar a conexão com o Notion`. Botões: `Tentar de novo`, `Entrar de novo` (recarrega a página), `Ver o que falta`.
- `+page.server.ts` devolve só `{ demo: boolean }`. Nenhum dado financeiro vai no HTML. `Abertura` ("Seu mês cabe no seu salário?") aparece só com `demo`.
- Com o painel aberto e troca de dados, a lista atualiza sem fechar. Se a conta tocada sumir, o aviso volta à legenda.

- [ ] **Step 1: Escrever os testes**

```ts
test('resposta atrasada não troca o mês', async () => { /* abrir('2026-11') pendente, abrir('2027-01') responde, depois nov responde → dados.mes === '2027-01' */ });
test('atualizar mantém os números até chegar o novo', async () => { /* durante a busca: dados não é null e carregando é true */ });
test('login expirado', async () => { /* buscar devolve { type: 'opaqueredirect', status: 0 } → falha 'entrada-expirada'; idem 403 */ });
test('sem internet com dados mantém os dados', async () => { /* buscar rejeita TypeError → falha 'sem-internet', dados iguais */ });
test('virada do mês', async () => { /* agora passa de 2026-12-31 para 2027-01-01; voltar() → aberto '2027-01', meses[0].texto '2026-12' */ });
test('virada não tira quem via outro mês ainda disponível', async () => { /* aberto '2027-01' em dezembro; vira janeiro → continua '2027-01' */ });
test('erros do servidor', async () => { /* 'tabela' → 'configuracao'; 'limite' → 'notion' */ });
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/tela` → FAIL.
- [ ] **Step 3: Implementar** o carregador, os dois componentes e a página.
- [ ] **Step 4: Rodar e ver passar.** `npm test` e `npm run check` → PASS, 0 erros.
- [ ] **Step 5: Olhar a tela** com `npm run dev -- --mode demo`, em 375×812, 320×568 e 1280×800, claro e escuro. Comparar com `prototipo/bolas.html`. Conferir: três meses com os totais da Task 4, sem rolagem lateral, sem erro no console, bola arrastável, painel com Esc, foco visível. Simular rede desligada.
- [ ] **Step 6: Commit** `feat: tela do mês`

---

### Task 12: Instalação no celular e página de conferência

**Files:**
- Create: `static/icone.svg`, `static/icone-192.png`, `static/icone-512.png`, `static/icone-mascara-512.png`, `static/apple-touch-icon.png`, `static/manifest.webmanifest`, `src/lib/server/Conferencia.ts`, `src/routes/api/conferencia/+server.ts`, `src/routes/conferir/+page.svelte`
- Modify: `src/app.html`
- Test: `src/lib/server/Conferencia.test.ts`, `src/lib/visual/manifesto.test.ts`

**Interfaces:**
- Consumes: `conferirColunas`, `criarClienteNotion`, `lerConfigNotion`
- Produces: `interface ItemConferencia { nome: string; ok: boolean; ajuda?: string }`; `class Conferencia { constructor(o: { token: string; dataSourceId: string; configJson: string; fetchFn?: typeof fetch }); verificar(): Promise<ItemConferencia[]> }`

**Regras:**
- Itens, nesta ordem, parando no primeiro que impede o seguinte: `Configuração`, `Chave do Notion`, `Tabela`, um por coluna obrigatória, `Opções de Tipo e Status`. A ajuda diz o que fazer e em que tela do Notion. Nunca mostra chave, identificador ou valor.
- `/conferir` e a API passam pelo mesmo login. Na demonstração, a lista tem um item só: `Modo demonstração`, certo.
- Manifesto: `name` "Finanças", `short_name` "Finanças", `lang` "pt-BR", `display` "standalone", `start_url` "/", `background_color` e `theme_color` `#ffc9dd`, ícones 192, 512 e 512 `maskable`. Em `app.html`, `<link rel="manifest" crossorigin="use-credentials">`: sem isso o Access barra o arquivo e o app não instala. Dois `theme-color`, claro `#ffc9dd` e escuro `#2b0619`.
- Ícone: uma bola `#1733ff` sobre `#ffc9dd`; na versão com máscara, a bola ocupa 60% do quadro. PNGs com `npx sharp-cli@6 -i static/icone.svg -o static/icone-192.png resize 192 192`.

- [ ] **Step 1: Escrever os testes**

```ts
test('tudo certo', async () => expect((await conferencia.verificar()).every((i) => i.ok)).toBe(true));
test('coluna renomeada é apontada pelo nome', async () => { /* item 'Valor' com ok false e ajuda contendo 'Valor' */ });
test('chave errada para na chave e não a mostra', async () => { /* 401 → último item 'Chave do Notion'; JSON do resultado não contém o token */ });
test('opção faltando', async () => { /* Status sem 'Pago' → item de opções com ajuda contendo 'Pago' */ });
test('manifesto instalável', () => { /* campos acima; arquivos de ícone existem; app.html tem crossorigin="use-credentials" */ });
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/lib/server/Conferencia.test.ts src/lib/visual/manifesto.test.ts` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar.** `npm test`, `npm run check` e `npm run build` → PASS.
- [ ] **Step 5: Commit** `feat: app instalável e página de conferência`

---

### Task 13: README e publicação

**Files:**
- Create: `README.md`, `docs/instrucoes-zapia.md`, `docs/modelo-tabela.csv`, `.github/workflows/testes.yml`

**Conteúdo do README,** para quem não programa, um passo por vez: o que é, com imagem da demonstração; o que precisa (contas grátis no Notion, GitHub e Cloudflare, e a Zapia); criar a tabela pelo CSV e ajustar os tipos; criar a conexão do Notion só com leitura e só nessa tabela; achar o identificador do *data source*; publicar; ligar o Access em **Workers & Pages → app → Access → Protect this Worker behind Access → All traffic**; preencher `ACCESS_DOMINIO` e `ACCESS_AUD`; abrir `/conferir`; instalar no celular; adaptar uma tabela que já existe com `NOTION_CONFIG`; problemas comuns; tecnologias; licença.

**Avisos obrigatórios:** a conexão por MCP age com todas as permissões de quem conecta, então usar um espaço do Notion só para finanças; compra de cartão lançada junto com a fatura conta duas vezes e o app não percebe; nunca colocar a chave no repositório.

**`instrucoes-zapia.md`,** texto pronto para colar: preencher todas as colunas; valor sempre positivo; Mês de referência no dia 1º; no cartão, lançar só a fatura, como conta fixa, no mês em que vence, e nunca as compras; estimativa é o que ainda falta gastar; criar as contas fixas do mês seguinte como Previsto, com o mesmo nome; ao pagar, mudar a linha existente para Pago em vez de criar outra.

- [ ] **Step 1: Escrever os arquivos.** Exemplos só com dados fictícios. O passo da conexão da Zapia com o Notion depende do relato do autor: pedir antes de escrever essa seção. O workflow roda `npm ci`, `npm test`, `npm run check`, `npm run lint` e `npm run build` em Node 22.
- [ ] **Step 2: Procurar vazamento.** `git log -p | grep -nEi 'ntn_|secret_|cloudflareaccess\.com'` → só textos de exemplo e testes. Conferir também que `.env*` não está no histórico, fora `.env.example`.
Antes do Step 3, o código inteiro passa por uma revisão independente, com atenção ao login e aos cálculos. Nada é publicado com problema aberto.

- [ ] **Step 3: Publicar a demonstração,** com o sim do autor e depois de ele entrar com `npx cf auth login`: `npx vite build --mode demo && npx cf deploy --prebuilt`. Antes, repetir com `--dry-run` e conferir na saída `env.MODO ("demo")`. Abrir o endereço e conferir os três meses.
- [ ] **Step 4: Publicar a versão privada,** com o sim do autor. Ele preenche `.env.production`, que o Git ignora, com `ACCESS_*` vazio, e roda `npx cf deploy --secrets-file .env.production`. Abrir o endereço → **403**. Ligar o Access, preencher `ACCESS_*` e publicar de novo. Em janela anônima → tela de login. Depois do login → `/conferir` todo certo.
- [ ] **Step 5: Conferir com dados reais.** O autor compara os três meses com o Notion e responde só "bate" ou "não bate, na parte tal", sem mandar valores.
- [ ] **Step 6: Testar num celular de verdade:** instalar, arrastar com o dedo, claro e escuro, "reduzir movimento", leitor de tela, modo avião, voltar ao app depois de outro. Anotar o que falhou e corrigir antes de seguir.
- [ ] **Step 7: Commit** `docs: README e instruções da Zapia`
- [ ] **Step 8: Publicar o repositório no GitHub,** só com o sim do autor, que escolhe nome e conta.

## O que depende do autor

| Quando | O quê |
|---|---|
| Task 1 | E-mail dos commits e nome na licença |
| Task 13 | Como ligou a Zapia ao Notion |
| Task 13 | Contas da Cloudflare e do GitHub, a chave do Notion e o sim para cada publicação |
| Task 13 | Só nomes e tipos das colunas da tabela, se forem diferentes do modelo |
| Task 13 | Teste no celular e nome do projeto |
