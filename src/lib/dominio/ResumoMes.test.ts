import { expect, test } from 'vitest';
import { ResumoMes } from '#lib/dominio/ResumoMes.ts';
import { lanc } from '#lib/teste/lanc.ts';

const mes = [
	lanc('entrada', 5000, true),
	lanc('entrada', 800, false),
	lanc('saida', 2060, true),
	lanc('saida', 1740, false)
];

test.each(['atual', 'futuro'] as const)('mês %s soma o previsto', (situacao) => {
	expect(new ResumoMes(mes, situacao).paraDTO()).toEqual({
		entradas: 580000,
		despesas: 380000,
		pagas: 206000,
		aReceber: 80000,
		aPagar: 174000,
		sobra: 200000,
		fecha: true
	});
});

test('mês passado conta só o que aconteceu', () => {
	expect(new ResumoMes(mes, 'passado').paraDTO()).toEqual({
		entradas: 500000,
		despesas: 206000,
		pagas: 206000,
		aReceber: 80000,
		aPagar: 174000,
		sobra: 294000,
		fecha: true
	});
});

test('sobra zero fecha, um centavo a menos não', () => {
	const com = (saida: number) =>
		new ResumoMes([lanc('entrada', 100, true), lanc('saida', saida, true)], 'atual');
	expect(com(100).fecha).toBe(true);
	expect(com(100.01).fecha).toBe(false);
});

test('sem entradas fica no vermelho; vazio fecha em zero', () => {
	expect(new ResumoMes([lanc('saida', 10, false)], 'atual').fecha).toBe(false);
	expect(new ResumoMes([], 'atual').paraDTO()).toMatchObject({ sobra: 0, fecha: true });
});
