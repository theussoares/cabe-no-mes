import { fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { expect, test, vi } from 'vitest';
import BarraSobra from '#lib/componentes/BarraSobra.svelte';
import Bola from '#lib/componentes/Bola.svelte';
import Botao from '#lib/componentes/Botao.svelte';
import LinhaLimite from '#lib/componentes/LinhaLimite.svelte';
import Meses from '#lib/componentes/Meses.svelte';
import Totais from '#lib/componentes/Totais.svelte';
import type { BolaDoMes } from '#lib/pote/montarBolas.ts';
import { conta, resumo } from '#lib/teste/conta.ts';

const bola = (outros = {}): BolaDoMes => {
	const lancamento = conta(outros);
	return { id: lancamento.id, peso: lancamento.centavos, lancamento };
};

test.each([
	['atual', 200000, 'Deve sobrar', 'R$ 2.000'],
	['atual', -50000, 'Vai faltar', 'R$ 500'],
	['passado', 143000, 'Sobrou', 'R$ 1.430'],
	['passado', -100, 'Faltou', 'R$ 1'],
	['futuro', 0, 'Deve sobrar', 'R$ 0']
] as const)('barra em mês %s com sobra %i', (situacao, sobra, texto, valor) => {
	render(BarraSobra, {
		resumo: resumo({ sobra, fecha: sobra >= 0 }),
		situacao,
		aoVerContas: () => {}
	});
	expect(screen.getByText(texto)).toBeVisible();
	expect(screen.getByText(valor)).toBeVisible();
});

test('sem resumo mostra R$ … e nunca R$ 0', () => {
	render(BarraSobra, { resumo: null, situacao: 'atual', aoVerContas: () => {} });
	render(Totais, { resumo: null, situacao: 'atual' });
	expect(screen.getAllByText('R$ …')).toHaveLength(3);
	expect(screen.queryByText(/R\$ 0/)).toBeNull();
	expect(screen.getByRole('button', { name: 'Ver contas' })).toBeDisabled();
});

test.each([
	['atual', {}, ['R$ 800 a receber', 'R$ 1.740 a pagar']],
	['passado', {}, ['R$ 800 não recebido', 'R$ 1.740 em aberto']],
	['atual', { aReceber: 0, aPagar: 0 }, ['tudo recebido', 'tudo pago']]
] as const)('totais em mês %s %o', (situacao, outros, textos) => {
	render(Totais, { resumo: resumo(outros), situacao });
	for (const texto of textos) expect(screen.getByText(texto)).toBeVisible();
	expect(screen.getByText('R$ 5.800')).toBeVisible();
});

test('mês sem nada não diz que está tudo pago', () => {
	const zerado = { entradas: 0, despesas: 0, pagas: 0, aReceber: 0, aPagar: 0, sobra: 0 };
	render(Totais, { resumo: resumo(zerado), situacao: 'futuro' });
	expect(screen.queryByText(/tudo/)).toBeNull();
});

test('bola é um botão com nome completo, selo de atraso e aviso de toque', async () => {
	const aoTocar = vi.fn();
	render(Bola, { bola: bola(), comTexto: false, tocada: false, aoTocar });
	const botao = screen.getByRole('button', { name: 'Energia, R$ 180,00, atrasada, dia 12' });
	expect(botao).toHaveTextContent('!');
	await fireEvent.click(botao);
	expect(aoTocar).toHaveBeenCalledOnce();
});

test('nome dentro da bola só com comTexto', () => {
	const props = { bola: bola(), tocada: false, aoTocar: () => {} };
	const { unmount } = render(Bola, { ...props, comTexto: true });
	expect(screen.getByText('Energia')).toBeVisible();
	unmount();
	render(Bola, { ...props, comTexto: false });
	expect(screen.queryByText('Energia')).toBeNull();
	expect(screen.getByRole('button', { name: /^Energia/ })).toBeVisible();
});

test('bola que junta as menores diz quantas são', () => {
	render(Bola, {
		bola: { id: 'mais', peso: 10, quantidade: 12 },
		comTexto: false,
		tocada: false,
		aoTocar: () => {}
	});
	expect(screen.getByRole('button', { name: 'Mais 12 contas. Ver lista' })).toHaveTextContent(
		'+12'
	);
});

test('só o mês aberto fica marcado', async () => {
	const aoTrocar = vi.fn();
	const meses = [
		{ texto: '2026-11', nome: 'novembro' },
		{ texto: '2026-12', nome: 'dezembro' }
	];
	render(Meses, { meses, aberto: '2026-12', aoTrocar });
	expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
	expect(screen.getByRole('button', { name: 'dezembro', pressed: true })).toBeVisible();
	await fireEvent.click(screen.getByRole('button', { name: 'novembro' }));
	expect(aoTrocar).toHaveBeenCalledWith('2026-11');
});

test('linha diz se cabe', () => {
	const { unmount } = render(LinhaLimite, { y: 104, passou: false });
	expect(screen.getByText('até aqui cabe')).toBeVisible();
	unmount();
	render(LinhaLimite, { y: 104, passou: true });
	expect(screen.getByText('passou do que você ganha')).toBeVisible();
});

test('botão carregando não aceita outro toque', async () => {
	const onclick = vi.fn();
	const children = createRawSnippet(() => ({ render: () => '<span>Tentar de novo</span>' }));
	render(Botao, { carregando: true, onclick, children });
	const botao = screen.getByRole('button', { name: 'Tentar de novo' });
	expect(botao).toHaveAttribute('aria-busy', 'true');
	await fireEvent.click(botao);
	expect(onclick).not.toHaveBeenCalled();
});
