import { expect, test } from 'vitest';
import { Conferencia } from '#lib/server/Conferencia.ts';
import { erroNotion, esquema, notionFalso } from '#lib/teste/notion.ts';

const TOKEN = 'token-de-teste-que-nao-pode-aparecer';
const TABELA = 'id-da-tabela-que-nao-pode-aparecer';

function criar(
	responder: Parameters<typeof notionFalso>[0] = () => ({ corpo: esquema() }),
	outros: Partial<{ token: string; dataSourceId: string; configJson: string }> = {}
) {
	const { buscar, chamadas } = notionFalso(responder);
	const conferencia = new Conferencia({
		token: TOKEN,
		dataSourceId: TABELA,
		configJson: '',
		...outros,
		fetchFn: buscar
	});
	return { conferencia, chamadas };
}

const soTipos = (colunas: Record<string, string>) =>
	Object.fromEntries(Object.entries(colunas).map(([name, type]) => [name, { name, type }]));

test('tudo certo', async () => {
	const { conferencia, chamadas } = criar();
	const itens = await conferencia.verificar();
	expect(itens.every((i) => i.ok)).toBe(true);
	expect(itens.map((i) => i.nome).slice(0, 5)).toEqual([
		'Configuração',
		'Chave do Notion',
		'Tabela',
		'Coluna Descrição',
		'Coluna Valor'
	]);
	expect(itens.at(-1)?.nome).toBe('Opções de Tipo e Status');
	// Só olha a estrutura: nenhum lançamento é lido.
	expect(chamadas.map((c) => c.metodo)).toEqual(['GET']);
});

test('coluna renomeada é apontada pelo nome', async () => {
	const { conferencia } = criar(() => ({ corpo: esquema({ Valor: null, Preço: 'number' }) }));
	const item = (await conferencia.verificar()).find((i) => i.nome === 'Coluna Valor');
	expect(item?.ok).toBe(false);
	expect(item?.ajuda).toContain('Valor');
});

test('coluna do tipo errado diz o tipo certo', async () => {
	const { conferencia } = criar(() => ({ corpo: esquema({ Valor: 'rich_text' }) }));
	const item = (await conferencia.verificar()).find((i) => i.nome === 'Coluna Valor');
	expect(item).toMatchObject({ ok: false, ajuda: expect.stringContaining('número') as string });
});

test('coluna opcional pode faltar, mas a página diz o que se perde', async () => {
	const { conferencia } = criar(() => ({ corpo: esquema({ 'Conta fixa': null }) }));
	const itens = await conferencia.verificar();
	expect(itens.every((i) => i.ok)).toBe(true);
	const item = itens.find((i) => i.nome === 'Coluna Conta fixa');
	expect(item).toMatchObject({ ausente: true });
	expect(item?.ajuda).toContain('conta fixa que falta');
	expect(item?.ajuda).toContain('NOTION_CONFIG');
});

test('sem a coluna de categoria, a página diz o que muda na tela', async () => {
	const { conferencia } = criar(() => ({ corpo: esquema({ Categoria: null }) }));
	const item = (await conferencia.verificar()).find((i) => i.nome === 'Coluna Categoria');
	expect(item?.ajuda).toContain('todas as bolas de despesa ficam da mesma cor');
});

test('chave errada para na chave e não a mostra', async () => {
	const { conferencia } = criar(() => erroNotion(401, 'unauthorized'));
	const itens = await conferencia.verificar();
	expect(itens.at(-1)).toMatchObject({ nome: 'Chave do Notion', ok: false });
	expect(JSON.stringify(itens)).not.toContain(TOKEN);
	expect(JSON.stringify(itens)).not.toContain('texto interno');
});

test('tabela não encontrada: a chave está certa, a tabela não', async () => {
	const { conferencia } = criar(() => erroNotion(404, 'object_not_found'));
	const itens = await conferencia.verificar();
	expect(itens.map((i) => [i.nome, i.ok])).toEqual([
		['Configuração', true],
		['Chave do Notion', true],
		['Tabela', false]
	]);
	expect(JSON.stringify(itens)).not.toContain(TABELA);
});

test('Notion fora do ar não culpa a chave', async () => {
	const { conferencia } = criar(() => erroNotion(503, 'service_unavailable'));
	const ultimo = (await conferencia.verificar()).at(-1);
	expect(ultimo).toMatchObject({ nome: 'Notion', ok: false });
	expect(ultimo?.ajuda).toContain('de novo');
});

test.each([
	[{ token: '' }, 'NOTION_TOKEN'],
	[{ dataSourceId: '' }, 'NOTION_DATA_SOURCE_ID'],
	[{ configJson: '{' }, 'NOTION_CONFIG']
])('configuração incompleta %o para antes de chamar o Notion', async (outros, nome) => {
	const { conferencia, chamadas } = criar(undefined, outros);
	const itens = await conferencia.verificar();
	expect(itens).toHaveLength(1);
	expect(itens[0]).toMatchObject({ nome: 'Configuração', ok: false });
	expect(itens[0].ajuda).toContain(nome);
	expect(chamadas).toHaveLength(0);
});

test('opção faltando', async () => {
	const { conferencia } = criar(() => ({ corpo: esquema({}, { Status: ['Previsto', 'Feito'] }) }));
	const item = (await conferencia.verificar()).at(-1);
	expect(item).toMatchObject({ nome: 'Opções de Tipo e Status', ok: false });
	expect(item?.ajuda).toContain('Pago');
	expect(item?.ajuda).not.toContain('Previsto');
});

test('opções também valem em coluna do tipo status e com outro nome', async () => {
	const { conferencia } = criar(
		() => ({ corpo: esquema({ Status: 'status' }, { Status: ['A fazer', 'quitado'] }) }),
		{ configJson: '{"opcoes":{"previsto":["A fazer"],"pago":["Pago","Quitado"]}}' }
	);
	expect((await conferencia.verificar()).at(-1)?.ok).toBe(true);
});

test('com coluna errada, não reclama das opções dela', async () => {
	const { conferencia } = criar(() => ({ corpo: esquema({ Status: null }) }));
	const itens = await conferencia.verificar();
	expect(itens.map((i) => i.nome)).not.toContain('Opções de Tipo e Status');
});

test('coluna opcional configurada e ausente é falta', async () => {
	const { conferencia } = criar(undefined, { configJson: '{"colunas":{"fixa":"Todo mês"}}' });
	const item = (await conferencia.verificar()).find((i) => i.nome === 'Coluna Todo mês');
	expect(item).toMatchObject({ ok: false, ajuda: expect.stringContaining('Todo mês') as string });
});

test.each([
	[{ Início: 'date' }, true, ''],
	[{ Nome: 'title' }, false, 'uma só coluna de data']
])('mês em outra tabela: confere também a tabela ligada %o', async (colunasDosMeses, ok, ajuda) => {
	const { conferencia, chamadas } = criar(
		({ url }) =>
			url.pathname.includes('ligada-')
				? { corpo: { properties: soTipos(colunasDosMeses) } }
				: { corpo: esquema({ Mês: 'relation' }) },
		{ configJson: '{"colunas":{"mes":"Mês"}}' }
	);
	const item = (await conferencia.verificar()).find((i) => i.nome === 'Tabela ligada à coluna Mês');
	expect(item?.ok).toBe(ok);
	expect(item?.ajuda ?? '').toContain(ajuda);
	expect(chamadas.map((c) => c.metodo)).toEqual(['GET', 'GET']);
});

test('tabela ligada sem acesso diz como liberar', async () => {
	const { conferencia } = criar(
		({ url }) =>
			url.pathname.includes('ligada-')
				? erroNotion(404, 'object_not_found')
				: { corpo: esquema({ Mês: 'relation' }) },
		{ configJson: '{"colunas":{"mes":"Mês"}}' }
	);
	const item = (await conferencia.verificar()).find((i) => i.nome === 'Tabela ligada à coluna Mês');
	expect(item).toMatchObject({ ok: false, ajuda: expect.stringContaining('Conexões') as string });
});

test.each([
	[['Manual', 'Todo mês'], true],
	[['Manual'], false]
])('conta fixa por opção: a coluna com %o', async (opcoes, ok) => {
	const { conferencia } = criar(
		() => ({ corpo: esquema({ Repete: 'select' }, { Repete: opcoes }) }),
		{ configJson: '{"colunas":{"fixa":"Repete"},"opcoes":{"fixa":["Todo mês"]}}' }
	);
	const item = (await conferencia.verificar()).find((i) => i.nome === 'Opção de conta fixa');
	expect(item?.ok).toBe(ok);
	if (!ok) expect(item?.ajuda).toContain('"Todo mês" na coluna "Repete"');
});
