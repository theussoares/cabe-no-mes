import type { RequestEvent } from '@sveltejs/kit';
import { beforeEach, expect, test, vi } from 'vitest';
import type { MesResposta } from '#lib/contrato.ts';
import { hojeEmSaoPaulo } from '#lib/dominio/datas.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';

const env = vi.hoisted(() => ({
	MODO: 'demo',
	NOTION_TOKEN: '',
	NOTION_DATA_SOURCE_ID: '',
	NOTION_CONFIG: '',
	ACCESS_DOMINIO: '',
	ACCESS_AUD: ''
}));
vi.mock('$app/env/private', () => env);
vi.mock('$app/env', () => ({ dev: false }));

const atual = MesReferencia.doDia(hojeEmSaoPaulo(new Date()));

async function buscar(mes: string): Promise<Response> {
	const { GET } = await import('./+server.ts');
	return GET({ params: { mes } } as Parameters<typeof GET>[0]);
}

beforeEach(() => {
	vi.resetModules();
	vi.spyOn(console, 'error').mockImplementation(() => {});
	env.MODO = 'demo';
	env.NOTION_TOKEN = env.NOTION_DATA_SOURCE_ID = env.NOTION_CONFIG = '';
});

test.each([atual.anterior, atual, atual.proximo])(
	'devolve $texto e não deixa guardar',
	async (mes) => {
		const resposta = await buscar(mes.texto);
		expect(resposta.status).toBe(200);
		expect(resposta.headers.get('cache-control')).toBe('private, no-store');
		expect(((await resposta.json()) as MesResposta).mes).toBe(mes.texto);
	}
);

test.each(['2026-13', 'abc', '2020-01', atual.proximo.proximo.texto])(
	'recusa o mês %s',
	async (mes) => {
		const resposta = await buscar(mes);
		expect(resposta.status).toBe(400);
		expect(resposta.headers.get('cache-control')).toBe('private, no-store');
		expect(await resposta.json()).toEqual({ erro: 'mes-invalido' });
	}
);

test('diz qual configuração falta', async () => {
	env.MODO = 'notion';
	env.NOTION_TOKEN = 'valor-secreto';
	const resposta = await buscar(atual.texto);
	expect(resposta.status).toBe(500);
	expect(await resposta.json()).toEqual({
		erro: 'configuracao',
		detalhe: 'Falta preencher NOTION_DATA_SOURCE_ID.'
	});
});

test('configuração com engano é explicada', async () => {
	Object.assign(env, { MODO: 'notion', NOTION_TOKEN: 'a', NOTION_DATA_SOURCE_ID: 'b' });
	env.NOTION_CONFIG = '{"coluna":{}}';
	expect(await (await buscar(atual.texto)).json()).toEqual({
		erro: 'configuracao',
		detalhe: 'NOTION_CONFIG: "coluna" não existe.'
	});
});

test('cada erro tem o seu código, e o desconhecido não expõe nada', async () => {
	const { responderErro } = await import('#lib/server/app.ts');
	const { FonteError } = await import('#lib/server/erros.ts');
	expect(responderErro(new FonteError('sem-acesso')).status).toBe(403);
	expect(responderErro(new FonteError('limite')).status).toBe(503);
	expect(responderErro(new FonteError('tabela')).status).toBe(502);
	const desconhecido = responderErro(new Error('segredo'));
	expect(desconhecido.status).toBe(500);
	expect(await desconhecido.text()).toBe('{"erro":"notion-fora"}');
	expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('segredo');
});

test('sem login, o hook barra a API e as páginas', async () => {
	env.MODO = 'notion';
	const { handle } = await import('../../../../hooks.server.ts');
	const resolve = vi.fn();
	const passar = (caminho: string) => {
		const url = new URL(caminho, 'https://app.test');
		return handle({ event: { url, request: new Request(url) } as RequestEvent, resolve });
	};

	const api = await passar(`/api/meses/${atual.texto}`);
	expect(api.status).toBe(403);
	expect(await api.json()).toEqual({ erro: 'sem-acesso' });

	const tela = await passar('/');
	expect(tela.status).toBe(403);
	expect(await tela.text()).toContain('Entre pelo Cloudflare Access');
	expect(resolve).not.toHaveBeenCalled();
});

test('na demonstração, o hook deixa passar', async () => {
	const { handle } = await import('../../../../hooks.server.ts');
	const resolve = vi.fn(() => Promise.resolve(new Response('ok')));
	const url = new URL('https://app.test/');
	await handle({ event: { url, request: new Request(url) } as RequestEvent, resolve });
	expect(resolve).toHaveBeenCalledOnce();
});
