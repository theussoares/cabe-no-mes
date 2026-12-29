import { flushSync } from 'svelte';
import { expect, test, vi } from 'vitest';
import type { CodigoErro, MesResposta } from '#lib/contrato.ts';
import { resumo } from '#lib/teste/conta.ts';
import { CarregadorMes } from '#lib/tela/CarregadorMes.svelte.ts';

const resposta = (mes: string, entradas = 580000): MesResposta => ({
	mes,
	situacao: 'atual',
	resumo: resumo({ entradas }),
	lancamentos: [],
	revisar: [],
	fixasFaltando: [],
	buscadoEm: '2026-12-15T17:32:00.000Z'
});
const ok = (mes: string, entradas?: number) => Response.json(resposta(mes, entradas));
const erro = (codigo: CodigoErro, status = 502) => Response.json({ erro: codigo }, { status });

/** Cada pedido espera o teste responder, na ordem que ele quiser. */
function servidor() {
	const pedidos: {
		url: string;
		opcoes?: RequestInit;
		responder: (r: Response) => void;
		falhar: (e: Error) => void;
	}[] = [];
	const buscar = vi.fn(
		(url: string | URL | Request, opcoes?: RequestInit) =>
			new Promise<Response>((responder, falhar) =>
				pedidos.push({ url: url as string, opcoes, responder, falhar })
			)
	);
	return { pedidos, buscar };
}

const DEZEMBRO = new Date('2026-12-15T15:00:00Z');

test('começa no mês de hoje, com o anterior e o próximo', () => {
	const c = new CarregadorMes({ buscar: servidor().buscar, agora: () => DEZEMBRO });
	expect(c.aberto).toBe('2026-12');
	expect(c.meses).toEqual([
		{ texto: '2026-11', nome: 'Novembro' },
		{ texto: '2026-12', nome: 'Dezembro' },
		{ texto: '2027-01', nome: 'Janeiro' }
	]);
	expect(c.dados).toBeNull();
});

test('"hoje" é o de São Paulo', () => {
	const c = new CarregadorMes({
		buscar: servidor().buscar,
		agora: () => new Date('2027-01-01T01:00:00Z')
	});
	expect(c.aberto).toBe('2026-12');
});

test('busca sem guardar e sem seguir a página de login', async () => {
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => DEZEMBRO });
	const fim = c.atualizar();
	expect(c.carregando).toBe(true);
	expect(pedidos[0].url).toBe('/api/meses/2026-12');
	expect(pedidos[0].opcoes).toMatchObject({ cache: 'no-store', redirect: 'manual' });
	expect(pedidos[0].opcoes?.signal).toBeInstanceOf(AbortSignal);
	pedidos[0].responder(ok('2026-12'));
	await fim;
	expect(c.carregando).toBe(false);
	expect(c.dados?.mes).toBe('2026-12');
});

test('resposta atrasada não troca o mês', async () => {
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => DEZEMBRO });
	const novembro = c.abrir('2026-11');
	const janeiro = c.abrir('2027-01');
	pedidos[1].responder(ok('2027-01'));
	await janeiro;
	pedidos[0].responder(ok('2026-11'));
	await novembro;
	expect(c.dados?.mes).toBe('2027-01');
	expect(c.carregando).toBe(false);
});

test('falha atrasada de outro mês não aparece', async () => {
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => DEZEMBRO });
	const novembro = c.abrir('2026-11');
	const janeiro = c.abrir('2027-01');
	pedidos[0].falhar(new TypeError('Failed to fetch'));
	await novembro;
	expect(c.falha).toBeNull();
	expect(c.carregando).toBe(true);
	pedidos[1].responder(ok('2027-01'));
	await janeiro;
	expect(c.falha).toBeNull();
});

test('pedido antigo do mesmo mês não desfaz o novo', async () => {
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => DEZEMBRO });
	const primeiro = c.atualizar();
	const segundo = c.atualizar();
	pedidos[1].responder(ok('2026-12', 900000));
	await segundo;
	pedidos[0].responder(ok('2026-12', 100000));
	await primeiro;
	expect(c.dados?.resumo.entradas).toBe(900000);
});

test('atualizar mantém os números até chegar o novo', async () => {
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => DEZEMBRO });
	const primeiro = c.atualizar();
	pedidos[0].responder(ok('2026-12'));
	await primeiro;
	const segundo = c.atualizar();
	expect(c.carregando).toBe(true);
	expect(c.dados?.resumo.entradas).toBe(580000);
	pedidos[1].responder(ok('2026-12', 600000));
	await segundo;
	expect(c.dados?.resumo.entradas).toBe(600000);
});

test('mês já visto aparece na hora e é buscado de novo', async () => {
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => DEZEMBRO });
	const primeiro = c.atualizar();
	pedidos[0].responder(ok('2026-12'));
	await primeiro;
	void c.abrir('2026-11');
	expect(c.dados).toBeNull();
	void c.abrir('2026-12');
	expect(c.dados?.mes).toBe('2026-12');
	expect(buscar).toHaveBeenCalledTimes(3);
});

test.each([
	['redirecionado para o login', { type: 'opaqueredirect', status: 0, ok: false } as Response],
	['403', erro('sem-acesso', 403)],
	['401', new Response(null, { status: 401 })]
])('login expirado: %s', async (_, r) => {
	const c = new CarregadorMes({ buscar: async () => r, agora: () => DEZEMBRO });
	await c.atualizar();
	expect(c.falha).toBe('entrada-expirada');
	expect(c.carregando).toBe(false);
});

test('sem internet com dados mantém os dados', async () => {
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => DEZEMBRO });
	const primeiro = c.atualizar();
	pedidos[0].responder(ok('2026-12'));
	await primeiro;
	const segundo = c.atualizar();
	pedidos[1].falhar(new TypeError('Failed to fetch'));
	await segundo;
	expect(c.falha).toBe('sem-internet');
	expect(c.dados?.mes).toBe('2026-12');
});

test('a falha some quando a próxima busca dá certo', async () => {
	const respostas = [erro('notion-fora'), ok('2026-12')];
	const c = new CarregadorMes({
		buscar: async () => respostas.shift() as Response,
		agora: () => DEZEMBRO
	});
	await c.atualizar();
	expect(c.falha).toBe('notion');
	await c.atualizar();
	expect(c.falha).toBeNull();
});

test.each([
	['configuracao', 'configuracao'],
	['chave-invalida', 'configuracao'],
	['tabela', 'configuracao'],
	['limite', 'notion'],
	['notion-fora', 'notion']
] as const)('erro do servidor %s vira %s', async (codigo, falha) => {
	const c = new CarregadorMes({ buscar: async () => erro(codigo), agora: () => DEZEMBRO });
	await c.atualizar();
	expect(c.falha).toBe(falha);
});

test('demora demais vira Notion sem resposta', async () => {
	const c = new CarregadorMes({
		buscar: async () => Promise.reject(new DOMException('tempo', 'TimeoutError')),
		agora: () => DEZEMBRO
	});
	await c.atualizar();
	expect(c.falha).toBe('notion');
});

test('resposta que não é do app vira falha, não tela quebrada', async () => {
	const c = new CarregadorMes({
		buscar: async () => new Response('<html></html>', { status: 200 }),
		agora: () => DEZEMBRO
	});
	await c.atualizar();
	expect(c.falha).toBe('notion');
	expect(c.dados).toBeNull();
});

test('virada do mês', async () => {
	let hoje = new Date('2026-12-31T15:00:00Z');
	const { pedidos, buscar } = servidor();
	const c = new CarregadorMes({ buscar, agora: () => hoje });
	hoje = new Date('2027-01-01T15:00:00Z');
	void c.voltar();
	expect(c.aberto).toBe('2027-01');
	expect(c.meses[0].texto).toBe('2026-12');
	expect(pedidos[0].url).toBe('/api/meses/2027-01');
});

test('virada não tira quem via outro mês ainda disponível', () => {
	let hoje = new Date('2026-12-31T15:00:00Z');
	const c = new CarregadorMes({ buscar: servidor().buscar, agora: () => hoje });
	void c.abrir('2027-01');
	hoje = new Date('2027-01-01T15:00:00Z');
	void c.voltar();
	expect(c.aberto).toBe('2027-01');
});

test('virada leva ao atual quem via um mês que saiu da lista', () => {
	let hoje = new Date('2026-12-31T15:00:00Z');
	const c = new CarregadorMes({ buscar: servidor().buscar, agora: () => hoje });
	void c.abrir('2026-11');
	hoje = new Date('2027-01-01T15:00:00Z');
	void c.voltar();
	expect(c.aberto).toBe('2027-01');
});

test('a situação do mês aberto existe antes de os dados chegarem', () => {
	const c = new CarregadorMes({ buscar: servidor().buscar, agora: () => DEZEMBRO });
	expect(c.situacao).toBe('atual');
	void c.abrir('2026-11');
	expect(c.situacao).toBe('passado');
});

test('a tela é avisada quando os dados mudam', async () => {
	const c = new CarregadorMes({ buscar: async () => ok('2026-12'), agora: () => DEZEMBRO });
	const vistos: (string | undefined)[] = [];
	const parar = $effect.root(() => {
		$effect(() => {
			vistos.push(c.dados?.mes);
		});
	});
	flushSync();
	await c.atualizar();
	flushSync();
	expect(vistos).toEqual([undefined, '2026-12']);
	parar();
});
