import { describe, expect, test } from 'vitest';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { lerConfigNotion } from '#lib/server/configNotion.ts';
import {
	criarClienteNotion,
	NotionLancamentoRepository
} from '#lib/server/repositorio/NotionLancamentoRepository.ts';
import {
	data,
	erroNotion,
	esquema,
	lista,
	notionFalso,
	numero,
	pagina,
	relacao,
	type Chamada
} from '#lib/teste/notion.ts';

const dez = MesReferencia.de('2026-12');
const buscaVazias = (c: Chamada) => JSON.stringify(c.corpo.filter).includes('is_empty');

/** Responde o esquema e a busca de linhas sem mês; o teste cuida da busca do mês. */
function montar(
	doMes: (chamada: Chamada, vez: number) => ReturnType<Parameters<typeof notionFalso>[0]>,
	{ colunas = {}, semMes = [] as unknown[], config = '' } = {}
) {
	let vez = 0;
	const falso = notionFalso((chamada) => {
		if (chamada.metodo === 'GET') return { corpo: esquema(colunas) };
		if (buscaVazias(chamada)) return { corpo: lista(semMes) };
		return doMes(chamada, ++vez);
	});
	const repo = new NotionLancamentoRepository(
		criarClienteNotion('chave-de-teste', falso.buscar),
		'ds',
		lerConfigNotion(config)
	);
	const consultas = () => falso.chamadas.filter((c) => c.metodo === 'POST' && !buscaVazias(c));
	return { repo, consultas, chamadas: falso.chamadas };
}

test('junta todas as páginas, sem repetir', async () => {
	const { repo, consultas } = montar((_, vez) => ({
		corpo:
			vez === 1
				? lista([pagina({}, 'a'), pagina({}, 'b')], { has_more: true, next_cursor: 'x' })
				: lista([pagina({}, 'b'), pagina({}, 'c')])
	}));
	const { lancamentos } = await repo.listarPorMes(dez);
	expect(lancamentos.map((l) => l.paraDTO('2026-12-01').id)).toEqual(['a', 'b', 'c']);
	expect(consultas().map((c) => c.corpo.start_cursor)).toEqual([undefined, 'x']);
});

test('pede só as colunas que existem', async () => {
	const { repo, consultas } = montar(() => ({ corpo: lista([]) }), {
		colunas: { Reservado: null }
	});
	await repo.listarPorMes(dez);
	const pedidas = consultas()[0].url.searchParams.getAll('filter_properties');
	expect(pedidas).toHaveLength(8);
	expect(pedidas).toContain('Valor');
	expect(pedidas).not.toContain('Reservado');
});

test('filtra pela coluna de mês, com um dia de folga por causa do fuso', async () => {
	const { repo, consultas } = montar(() => ({ corpo: lista([]) }));
	await repo.listarPorMes(dez);
	expect(consultas()[0].corpo.filter).toEqual({
		and: [
			{ property: 'Mês de referência', date: { on_or_after: '2026-11-30' } },
			{ property: 'Mês de referência', date: { before: '2027-01-02' } }
		]
	});
});

test('sem coluna de mês, filtra pela data', async () => {
	const { repo, consultas } = montar(() => ({ corpo: lista([]) }), {
		colunas: { 'Mês de referência': null },
		config: '{"colunas":{"mes":null}}'
	});
	await repo.listarPorMes(dez);
	expect(JSON.stringify(consultas()[0].corpo.filter)).toContain('"property":"Data"');
});

test('separa o que soma do que precisa de revisão', async () => {
	const { repo } = montar(
		() => ({ corpo: lista([pagina({}, 'a'), pagina({ Valor: numero(null) }, 'b')]) }),
		{ semMes: [pagina({ 'Mês de referência': data(null) }, 'c')] }
	);
	const { lancamentos, revisar } = await repo.listarPorMes(dez);
	expect(lancamentos).toHaveLength(1);
	expect(revisar.map((r) => [r.id, r.motivo])).toEqual([
		['b', 'Sem valor'],
		['c', 'Sem mês de referência']
	]);
});

test('falha no meio não devolve parte', async () => {
	const { repo } = montar((_, vez) =>
		vez === 1
			? { corpo: lista([pagina()], { has_more: true, next_cursor: 'x' }) }
			: erroNotion(500, 'internal_server_error')
	);
	await expect(repo.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'notion-fora' });
});

test('resultado cortado pelo Notion é erro', async () => {
	const { repo } = montar(() => ({
		corpo: lista([pagina()], {
			request_status: { type: 'incomplete', incomplete_reason: 'query_result_limit_reached' }
		})
	}));
	await expect(repo.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'limite' });
});

test('espera e tenta de novo no 429', async () => {
	const { repo, consultas } = montar((_, vez) =>
		vez === 1 ? erroNotion(429, 'rate_limited') : { corpo: lista([pagina()]) }
	);
	expect((await repo.listarPorMes(dez)).lancamentos).toHaveLength(1);
	expect(consultas()).toHaveLength(2);
});

test.each([
	[401, 'unauthorized', 'chave-invalida'],
	[403, 'restricted_resource', 'chave-invalida'],
	[404, 'object_not_found', 'tabela'],
	[400, 'validation_error', 'tabela'],
	[429, 'rate_limited', 'limite'],
	[503, 'service_unavailable', 'notion-fora']
])('erro %i %s vira %s, sem levar o texto do Notion', async (status, code, codigo) => {
	const { repo } = montar(() => erroNotion(status, code));
	const erro: unknown = await repo.listarPorMes(dez).catch((e: unknown) => e);
	expect(erro).toMatchObject({ codigo });
	expect(JSON.stringify(erro) + String(erro)).not.toContain('texto interno');
});

test.each([
	[{ Valor: null, Preço: 'number' }, 'Coluna "Valor" não encontrada'],
	[{ Valor: 'rich_text' }, 'Coluna "Valor" precisa ser do tipo número'],
	[{ 'Mês de referência': null }, 'Coluna "Mês de referência" não encontrada'],
	[{ Categoria: 'number' }, 'Coluna "Categoria" precisa ser do tipo seleção']
])('coluna errada %o é explicada e nada é consultado', async (colunas, detalhe) => {
	const { repo, consultas } = montar(() => ({ corpo: lista([]) }), { colunas });
	await expect(repo.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'tabela', detalhe });
	expect(consultas()).toHaveLength(0);
});

test.each([
	['pela coluna de mês', 'Mês de referência', ''],
	['pela data', 'Data', '{"colunas":{"mes":null}}']
])('data com hora perto da virada fica no mês de São Paulo, %s', async (_, coluna, config) => {
	// O filtro do Notion compara em UTC; em São Paulo ainda é 31 de dezembro.
	const linhas = [
		pagina({ [coluna]: data('2027-01-01T01:00:00.000Z') }, 'virada'),
		pagina({ [coluna]: data('2027-01-01') }, 'janeiro'),
		pagina({ [coluna]: data('2027-01-01'), Valor: numero(null) }, 'janeiro sem valor')
	];
	const emUTC = (c: Chamada) => {
		const { and } = c.corpo.filter as { and: { date: Record<string, string> }[] };
		return linhas.filter((l) => {
			const p = l.properties[coluna] as { date: { start: string } };
			const quando = new Date(p.date.start).toISOString();
			return quando >= and[0].date.on_or_after && quando < and[1].date.before;
		});
	};
	const { repo } = montar((c) => ({ corpo: lista(emUTC(c)) }), { config });
	const ids = async (mes: MesReferencia) => {
		const { lancamentos, revisar } = await repo.listarPorMes(mes);
		return [...lancamentos.map((l) => l.paraDTO('2026-12-01').id), ...revisar.map((r) => r.id)];
	};
	expect(await ids(dez)).toEqual(['virada']);
	expect(await ids(dez.proximo)).toEqual(['janeiro', 'janeiro sem valor']);
});

test.each([
	['linha pela metade', lista([{ object: 'page', id: 'a' }])],
	['mais páginas sem dizer quais', lista([pagina()], { has_more: true, next_cursor: null })]
])('%s é erro, nunca um total parcial', async (_, corpo) => {
	const { repo } = montar(() => ({ corpo }));
	await expect(repo.listarPorMes(dez)).rejects.toMatchObject({ codigo: 'notion-fora' });
});

test('coluna opcional que a pessoa configurou precisa existir', async () => {
	const { repo } = montar(() => ({ corpo: lista([]) }), {
		config: '{"colunas":{"fixa":"Todo mês"}}'
	});
	await expect(repo.listarPorMes(dez)).rejects.toMatchObject({
		codigo: 'tabela',
		detalhe: 'Coluna "Todo mês" não encontrada'
	});
});

describe('mês ligado a outra tabela', () => {
	const config = '{"colunas":{"mes":"Mês"}}';
	const colunas = { 'Mês de referência': null, Mês: 'relation' };

	const COLUNAS_DOS_MESES: Record<string, string> = { Nome: 'title', Início: 'date' };

	/** Tabela de meses à parte, com a sua própria coluna de data. */
	function montarLigado({
		linhas = [] as unknown[],
		meses = [
			{ id: 'm-nov', properties: { Início: data('2026-11-30') } },
			{ id: 'm-dez', properties: { Início: data('2026-12-01') } }
		] as unknown[],
		colunasDosMeses = COLUNAS_DOS_MESES
	} = {}) {
		const falso = notionFalso(({ metodo, url }) => {
			const ligada = url.pathname.includes('ligada-');
			if (metodo === 'GET' && !ligada) return { corpo: esquema(colunas) };
			if (metodo === 'GET') {
				const properties = Object.fromEntries(
					Object.entries(colunasDosMeses).map(([name, type]) => [name, { id: name, name, type }])
				);
				return { corpo: { object: 'data_source', id: 'ligada-Mês', properties } };
			}
			if (!ligada) return { corpo: lista(linhas) };
			return {
				corpo: lista(
					meses.map((m) => ({ object: 'page', url: 'https://notion.test/m', ...(m as object) }))
				)
			};
		});
		const repo = new NotionLancamentoRepository(
			criarClienteNotion('chave-de-teste', falso.buscar),
			'ds',
			lerConfigNotion(config)
		);
		const consulta = (ligada: boolean) =>
			falso.chamadas.find(
				(c) => c.metodo === 'POST' && c.url.pathname.includes('ligada-') === ligada
			);
		return { repo, consulta, chamadas: falso.chamadas };
	}

	test('busca as linhas ligadas ao mês e as que têm data nele', async () => {
		const { repo, consulta } = montarLigado();
		await repo.listarPorMes(dez);
		expect(consulta(true)?.url.searchParams.getAll('filter_properties')).toEqual(['Início']);
		expect(consulta(false)?.corpo.filter).toEqual({
			or: [
				{ property: 'Mês', relation: { contains: 'm-dez' } },
				{
					and: [
						{ property: 'Data', date: { on_or_after: '2026-11-30' } },
						{ property: 'Data', date: { before: '2027-01-02' } }
					]
				},
				{
					and: [
						{ property: 'Mês', relation: { is_empty: true } },
						{ property: 'Data', date: { is_empty: true } }
					]
				}
			]
		});
	});

	test('soma pelo mês ligado e, sem ele, pela data', async () => {
		const { repo } = montarLigado({
			linhas: [
				pagina({ Mês: relacao('m-dez'), Data: data('2027-01-05') }, 'ligada'),
				pagina({ Mês: relacao(), Data: data('2026-12-10') }, 'pela data'),
				pagina({ Mês: relacao(), Data: data('2027-01-01') }, 'folga do filtro'),
				pagina({ Mês: relacao('m-nov'), Data: data('2026-12-02') }, 'de novembro'),
				pagina({ Mês: relacao('apagado'), Data: data('2026-12-02') }, 'mês apagado'),
				pagina({ Mês: relacao(), Data: data(null) }, 'sem nada')
			]
		});
		const { lancamentos, revisar } = await repo.listarPorMes(dez);
		expect(lancamentos.map((l) => l.paraDTO('2026-12-01').id)).toEqual(['ligada', 'pela data']);
		expect(revisar.map((r) => [r.id, r.motivo])).toEqual([
			['mês apagado', 'O mês ligado a ela não foi encontrado'],
			['sem nada', 'Sem data']
		]);
	});

	test('linha de um mês sem data não some: vai para revisar', async () => {
		const { repo, consulta } = montarLigado({
			meses: [{ id: 'm-vazio', properties: { Início: data(null) } }],
			linhas: [pagina({ Mês: relacao('m-vazio') }, 'a')]
		});
		const { lancamentos, revisar } = await repo.listarPorMes(dez);
		expect(JSON.stringify(consulta(false)?.corpo.filter)).toContain('"contains":"m-vazio"');
		expect(lancamentos).toHaveLength(0);
		expect(revisar[0]).toMatchObject({ id: 'a', motivo: 'O mês ligado a ela está sem data' });
	});

	test.each<[Record<string, string>]>([
		[{ Nome: 'title' }],
		[{ Nome: 'title', Início: 'date', Fim: 'date' }]
	])('a tabela ligada precisa de uma só coluna de data: %o', async (colunasDosMeses) => {
		const { repo, consulta } = montarLigado({ colunasDosMeses });
		await expect(repo.listarPorMes(dez)).rejects.toMatchObject({
			codigo: 'tabela',
			detalhe: 'A tabela ligada à coluna "Mês" precisa ter uma só coluna de data'
		});
		expect(consulta(false)).toBeUndefined();
	});

	test('sem acesso à tabela ligada, o erro diz qual é', async () => {
		const falso = notionFalso(({ url }) =>
			url.pathname.includes('ligada-')
				? erroNotion(404, 'object_not_found')
				: { corpo: esquema(colunas) }
		);
		const repo = new NotionLancamentoRepository(
			criarClienteNotion('chave-de-teste', falso.buscar),
			'ds',
			lerConfigNotion(config)
		);
		await expect(repo.listarPorMes(dez)).rejects.toMatchObject({
			codigo: 'tabela',
			detalhe: 'O app não consegue ler a tabela ligada à coluna "Mês"'
		});
	});

	test('dois meses pedidos juntos leem a estrutura uma vez só', async () => {
		const { repo, chamadas } = montarLigado();
		await Promise.all([repo.listarPorMes(dez), repo.listarPorMes(dez.proximo)]);
		expect(chamadas.filter((c) => c.metodo === 'GET')).toHaveLength(2);
	});
});

test('aceita categoria de tabela ligada e conta fixa por opção', async () => {
	const { repo, consultas } = montar(() => ({ corpo: lista([]) }), {
		colunas: { Área: 'rollup', Repete: 'select' },
		config: '{"colunas":{"categoria":"Área","fixa":"Repete"}}'
	});
	await repo.listarPorMes(dez);
	const pedidas = consultas()[0].url.searchParams.getAll('filter_properties');
	expect(pedidas).toEqual(expect.arrayContaining(['Área', 'Repete']));
});
