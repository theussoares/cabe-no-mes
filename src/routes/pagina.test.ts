import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import EstadoErro from '#lib/componentes/EstadoErro.svelte';
import type { MesResposta } from '#lib/contrato.ts';
import { conta, resumo } from '#lib/teste/conta.ts';
import { movimento } from '#lib/teste/preparar.ts';
import { desde } from '#lib/visual/formato.ts';
import Pagina from './+page.svelte';

const resposta = (mes: string, outros: Partial<MesResposta> = {}): MesResposta => ({
	mes,
	situacao: 'atual',
	resumo: resumo(),
	lancamentos: [conta()],
	revisar: [],
	fixasFaltando: [],
	buscadoEm: '2026-12-15T17:32:00.000Z',
	...outros
});
let responder: (mes: string) => Response | Promise<Response>;

beforeEach(() => {
	vi.useFakeTimers({ now: new Date('2026-12-15T18:00:00Z'), toFake: ['Date'] });
	movimento.reduzir = true;
	vi.stubGlobal('fetch', async (url: string) => responder(url.slice(-7)));
});
afterEach(() => {
	vi.useRealTimers();
	movimento.reduzir = false;
});

const abrir = (demo = false) => render(Pagina, { data: { demo }, params: {}, form: null } as never);
const barra = () => screen.getByText(/sobrar|faltar|Sobrou|Faltou/).parentElement as HTMLElement;
/** O último é o da tela; carregando, o pote também tem um. */
const aviso = () => screen.getAllByRole('status')[0];

test('mostra o mês atual com a sobra', async () => {
	responder = (mes) => Response.json(resposta(mes));
	abrir();
	expect(await screen.findByText('R$ 2.000')).toBeVisible();
	expect(screen.getByRole('button', { name: 'Dezembro', pressed: true })).toBeVisible();
	expect(aviso()).toHaveTextContent('toque ou arraste');
});

test('tocar numa conta mostra ela no aviso; trocar de mês limpa', async () => {
	responder = (mes) => Response.json(resposta(mes));
	abrir();
	await fireEvent.click(await screen.findByRole('button', { name: /^Energia/ }));
	expect(aviso()).toHaveTextContent('Energia R$ 180,00 atrasada, dia 12');
	await fireEvent.click(screen.getByRole('button', { name: 'Janeiro' }));
	await vi.waitFor(() => expect(aviso()).toHaveTextContent('toque ou arraste'));
});

test('conta a revisar vem antes de conta fixa faltando', async () => {
	responder = (mes) =>
		Response.json(
			resposta(mes, {
				revisar: [{ id: 'r', descricao: 'Estacionamento', motivo: 'Sem valor' }],
				fixasFaltando: ['Cartão']
			})
		);
	abrir();
	expect(await screen.findByText('1 conta fora do total.')).toBeVisible();
	await fireEvent.click(within(aviso()).getByRole('button', { name: 'Ver' }));
	expect(screen.getByRole('dialog')).toBeVisible();
});

test('sem dados, o erro aparece e a barra não mostra zero', async () => {
	responder = () => Promise.reject(new TypeError('Failed to fetch'));
	abrir();
	expect(await screen.findByText('Sem internet')).toBeVisible();
	expect(barra()).toHaveTextContent('R$ …');
	responder = (mes) => Response.json(resposta(mes));
	await fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
	expect(await screen.findByText('R$ 2.000')).toBeVisible();
	expect(screen.queryByText('Sem internet')).toBeNull();
});

test('com dados, a falha vira aviso com a hora e os números ficam', async () => {
	responder = (mes) => Response.json(resposta(mes));
	abrir();
	await screen.findByText('R$ 2.000');
	responder = () => Promise.reject(new TypeError('Failed to fetch'));
	await fireEvent(document, new Event('visibilitychange'));
	expect(await screen.findByText('Sem atualizar desde 14:32')).toBeVisible();
	expect(barra()).toHaveTextContent('R$ 2.000');
});

test('na demonstração, a abertura vem primeiro e sai no botão', async () => {
	responder = (mes) => Response.json(resposta(mes));
	abrir(true);
	expect(screen.getByRole('heading', { name: 'Seu mês cabe no seu salário?' })).toBeVisible();
	await fireEvent.click(screen.getByRole('button', { name: 'Testar com dados de exemplo' }));
	await vi.waitFor(() => expect(screen.queryByText('Seu mês cabe no seu salário?')).toBeNull());
});

test('com dados de verdade, abre direto no mês', async () => {
	responder = (mes) => Response.json(resposta(mes));
	abrir();
	expect(screen.queryByText('Seu mês cabe no seu salário?')).toBeNull();
	await screen.findByText('R$ 2.000');
});

test.each([
	['sem-internet', 'Sem internet', 'Tentar de novo'],
	['notion', 'O Notion não respondeu', 'Tentar de novo'],
	['entrada-expirada', 'Sua entrada expirou', 'Entrar de novo']
] as const)('erro %s', async (falha, titulo, botao) => {
	const aoTentar = vi.fn();
	render(EstadoErro, { falha, carregando: false, aoTentar });
	expect(screen.getByRole('alert')).toHaveTextContent(titulo);
	await fireEvent.click(screen.getByRole('button', { name: botao }));
	expect(aoTentar).toHaveBeenCalledOnce();
});

test('erro de configuração leva à página que diz o que falta', () => {
	render(EstadoErro, { falha: 'configuracao', carregando: false, aoTentar: () => {} });
	expect(screen.getByRole('alert')).toHaveTextContent('Falta ajustar a conexão com o Notion');
	expect(screen.getByRole('link', { name: 'Ver o que falta' })).toHaveAttribute(
		'href',
		'/conferir'
	);
});

test('a hora da última busca diz o dia quando não foi hoje', () => {
	const agora = new Date('2026-12-15T18:00:00Z');
	expect(desde('2026-12-15T17:32:00.000Z', agora)).toBe('14:32');
	expect(desde('2026-12-14T17:32:00.000Z', agora)).toBe('14/12, 14:32');
});

const comRevisar = { revisar: [{ id: 'r', descricao: 'Estacionamento', motivo: 'Sem valor' }] };

test('a conta tocada dá lugar ao alerta depois de alguns segundos', async () => {
	vi.useFakeTimers({
		now: new Date('2026-12-15T18:00:00Z'),
		toFake: ['Date', 'setTimeout', 'clearTimeout']
	});
	responder = (mes) => Response.json(resposta(mes, comRevisar));
	abrir();
	await vi.waitFor(() => expect(aviso()).toHaveTextContent('1 conta fora do total.'));
	const energia = screen.getByRole('button', { name: /^Energia/ });
	await fireEvent.click(energia);
	expect(aviso()).toHaveTextContent('Energia R$ 180,00');
	await vi.advanceTimersByTimeAsync(5000);
	await fireEvent.click(energia);
	await vi.advanceTimersByTimeAsync(5000);
	expect(aviso()).toHaveTextContent('Energia R$ 180,00');
	await vi.advanceTimersByTimeAsync(4000);
	expect(aviso()).toHaveTextContent('1 conta fora do total.');
});

test('entrada vencida com números na tela: diz o motivo, mesmo com conta tocada', async () => {
	responder = (mes) => Response.json(resposta(mes));
	abrir();
	await fireEvent.click(await screen.findByRole('button', { name: /^Energia/ }));
	responder = () => Response.json({ erro: 'sem-acesso' }, { status: 403 });
	await fireEvent(document, new Event('visibilitychange'));
	await vi.waitFor(() =>
		expect(aviso()).toHaveTextContent('Sua entrada expirou. Números de 14:32.')
	);
	expect(within(aviso()).getByRole('button', { name: 'Entrar de novo' })).toBeVisible();
	expect(barra()).toHaveTextContent('R$ 2.000');
});
