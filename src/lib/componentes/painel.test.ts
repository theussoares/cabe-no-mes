import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Aviso from '#lib/componentes/Aviso.svelte';
import PainelContas from '#lib/componentes/PainelContas.svelte';
import Pote from '#lib/componentes/Pote.svelte';
import type { MesResposta } from '#lib/contrato.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { FakeLancamentoRepository } from '#lib/server/repositorio/FakeLancamentoRepository.ts';
import { ResumoMesService } from '#lib/server/ResumoMesService.ts';
import { conta, resumo } from '#lib/teste/conta.ts';
import { movimento } from '#lib/teste/preparar.ts';

const mes = (outros: Partial<MesResposta> = {}): MesResposta => ({
	mes: '2026-12',
	situacao: 'atual',
	resumo: resumo(),
	lancamentos: [conta()],
	revisar: [],
	fixasFaltando: [],
	buscadoEm: '2026-12-15T15:00:00.000Z',
	...outros
});

/* ---------- lista ---------- */

function abrirPainel(dados: MesResposta, nomeMes = 'Dezembro') {
	const aoFechar = vi.fn();
	render(PainelContas, { mes: dados, nomeMes, aberto: true, aoFechar });
	return aoFechar;
}
const secao = (nome: string | RegExp) => within(screen.getByRole('region', { name: nome }));

test('separa as contas e mostra os totais', async () => {
	const servico = new ResumoMesService(
		new FakeLancamentoRepository('2026-12-15'),
		() => new Date('2026-12-15T15:00:00Z')
	);
	abrirPainel(await servico.resumir(MesReferencia.de('2026-12')));
	expect(secao('Falta pagar').getByText('R$ 1.740,00')).toBeVisible();
	expect(secao('Já pagas').getByText('R$ 2.060,00')).toBeVisible();
	expect(secao('Entradas').getByText('R$ 5.800,00')).toBeVisible();
	expect(secao('A revisar').getByText('Estacionamento')).toBeVisible();
	expect(secao('A revisar').getByText('Sem valor')).toBeVisible();
});

test('mostra quais contas fixas faltam', () => {
	abrirPainel(mes({ fixasFaltando: ['Cartão'] }), 'Janeiro');
	expect(secao('Faltam em janeiro').getByText('Cartão')).toBeVisible();
});

test('sem conta fixa faltando não abre a seção', () => {
	abrirPainel(mes());
	expect(screen.queryByText(/^Faltam em/)).toBeNull();
	expect(screen.queryByText('A revisar')).toBeNull();
});

test('mês passado chama de em aberto', () => {
	abrirPainel(mes({ situacao: 'passado' }));
	expect(secao('Em aberto').getByText('Energia')).toBeVisible();
	expect(screen.queryByText('Falta pagar')).toBeNull();
});

test('mostra fixa e já separado', () => {
	abrirPainel(mes({ lancamentos: [conta({ descricao: 'Imposto', reservado: true })] }));
	const item = screen.getByText('Imposto').closest('li');
	expect(item).toHaveTextContent('fixa');
	expect(item).toHaveTextContent('já separado');
	expect(item).toHaveTextContent('R$ 180,00');
});

test('botão Fechar avisa quem abriu', async () => {
	const aoFechar = abrirPainel(mes());
	await fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
	expect(aoFechar).toHaveBeenCalledOnce();
});

/* ---------- aviso ---------- */

test.each([
	[{ tipo: 'fixas', quantidade: 1 }, 'Falta 1 conta fixa em janeiro. Ver'],
	[{ tipo: 'fixas', quantidade: 3 }, 'Faltam 3 contas fixas em janeiro. Ver'],
	[{ tipo: 'revisar', quantidade: 1 }, '1 conta fora do total. Ver'],
	[{ tipo: 'revisar', quantidade: 2 }, '2 contas fora do total. Ver'],
	[{ tipo: 'velho', hora: '14:32' }, 'Sem atualizar desde 14:32'],
	[{ tipo: 'conta', conta: conta() }, 'Energia R$ 180,00 atrasada, dia 12'],
	[{ tipo: 'legenda' }, 'paga prevista toque ou arraste']
] as const)('aviso %o', (props, texto) => {
	render(Aviso, { nomeMes: 'Janeiro', aoVer: () => {}, ...props });
	expect(screen.getByRole('status')).toHaveTextContent(texto);
});

/* ---------- pote ---------- */

const pote = (outros = {}) => ({
	mes: mes(),
	carregando: false,
	tocada: null,
	aoTocar: vi.fn(),
	aoVerLista: vi.fn(),
	...outros
});
const pedirQuadro = vi.fn(() => 1);

beforeEach(() => {
	// O jsdom não calcula tamanhos.
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
	vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(480);
	vi.stubGlobal('requestAnimationFrame', pedirQuadro);
	pedirQuadro.mockClear();
});
afterEach(() => {
	movimento.reduzir = false;
	vi.restoreAllMocks();
});

test('mês vazio convida', () => {
	render(Pote, pote({ mes: mes({ mes: '2027-02', lancamentos: [] }) }));
	expect(screen.getByText('Nenhuma conta em fevereiro')).toBeVisible();
	expect(screen.getByText('Mande a primeira para a Zapia no WhatsApp')).toBeVisible();
});

test('mês só com entrada não é chamado de vazio', () => {
	render(Pote, pote({ mes: mes({ lancamentos: [conta({ tipo: 'entrada' })] }) }));
	expect(screen.queryByText(/Nenhuma conta/)).toBeNull();
	expect(screen.queryByRole('button')).toBeNull();
});

test('carregando avisa de onde vêm os dados', () => {
	render(Pote, pote({ mes: null, carregando: true }));
	expect(screen.getByRole('status')).toHaveTextContent('Buscando no Notion');
});

test('as bolas caem quadro a quadro', () => {
	render(Pote, pote());
	expect(pedirQuadro).toHaveBeenCalled();
});

test('com reduzir movimento, as bolas já estão no lugar', () => {
	movimento.reduzir = true;
	render(Pote, pote());
	expect(pedirQuadro).not.toHaveBeenCalled();
	const lugar = screen.getByRole('button', { name: /^Energia/ }).parentElement;
	const [, , y] = /translate\((.+)px, ?(.+)px\)/.exec(lugar?.style.transform ?? '') ?? [];
	expect(Number(y)).toBeGreaterThan(100);
});

test('tocar numa bola avisa qual foi', async () => {
	const props = pote();
	render(Pote, props);
	await fireEvent.click(screen.getByRole('button', { name: /^Energia/ }));
	expect(props.aoTocar).toHaveBeenCalledWith('energia');
});

test('a bola que junta as menores abre a lista', async () => {
	const lancamentos = Array.from({ length: 35 }, (_, i) =>
		conta({ id: `c${i}`, descricao: `Conta ${i}` })
	);
	const props = pote({ mes: mes({ lancamentos }) });
	render(Pote, props);
	await fireEvent.click(screen.getByRole('button', { name: 'Mais 6 contas. Ver lista' }));
	expect(props.aoVerLista).toHaveBeenCalledOnce();
	expect(props.aoTocar).not.toHaveBeenCalled();
});

test('atualizar o mesmo mês mantém a bola onde está', async () => {
	movimento.reduzir = true;
	const props = pote();
	const { rerender } = render(Pote, props);
	const antes = screen.getByRole('button', { name: /^Energia/ }).parentElement;
	const onde = antes?.style.transform;
	await rerender({ mes: mes({ lancamentos: [conta({ pago: true, atrasado: false })] }) });
	const depois = screen.getByRole('button', { name: 'Energia, R$ 180,00, paga, dia 12' });
	expect(depois.parentElement).toBe(antes);
	expect(antes?.style.transform).toBe(onde);
});
