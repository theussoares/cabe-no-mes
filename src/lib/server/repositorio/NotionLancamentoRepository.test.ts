import { expect, test } from 'vitest';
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

test('filtra o mês inteiro pela coluna de mês', async () => {
	const { repo, consultas } = montar(() => ({ corpo: lista([]) }));
	await repo.listarPorMes(dez);
	expect(consultas()[0].corpo.filter).toEqual({
		and: [
			{ property: 'Mês de referência', date: { on_or_after: '2026-12-01' } },
			{ property: 'Mês de referência', date: { before: '2027-01-01' } }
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
