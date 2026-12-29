import { beforeEach, expect, test, vi } from 'vitest';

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

async function buscar(): Promise<Response> {
	const { GET } = await import('./+server.ts');
	return GET({} as Parameters<typeof GET>[0]);
}
beforeEach(() => {
	env.MODO = 'demo';
});

test('na demonstração, um item só', async () => {
	const resposta = await buscar();
	expect(resposta.headers.get('cache-control')).toBe('private, no-store');
	expect(await resposta.json()).toEqual([{ nome: 'Modo demonstração', ok: true }]);
});

test('sem as chaves, diz o que preencher', async () => {
	env.MODO = 'notion';
	const itens = (await (await buscar()).json()) as { nome: string; ok: boolean }[];
	expect(itens).toHaveLength(1);
	expect(itens[0]).toMatchObject({ nome: 'Configuração', ok: false });
});
