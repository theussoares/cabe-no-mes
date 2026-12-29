import { expect, test } from 'vitest';
import { LancamentoInvalidoError } from '#lib/dominio/Lancamento.ts';
import { lanc } from '#lib/teste/lanc.ts';

test('atrasa no dia seguinte, em qualquer mês, e nunca se foi pago', () => {
	expect(lanc('saida', 10, false, '2026-12-15').atrasado('2026-12-15')).toBe(false);
	expect(lanc('saida', 10, false, '2026-12-14').atrasado('2026-12-15')).toBe(true);
	expect(lanc('entrada', 10, false, '2026-11-14').atrasado('2026-12-15')).toBe(true);
	expect(lanc('saida', 10, true, '2026-12-14').atrasado('2026-12-15')).toBe(false);
});

test('recusa valor zero, valor negativo e descrição vazia', () => {
	expect(() => lanc('saida', 0, true)).toThrow(LancamentoInvalidoError);
	expect(() => lanc('saida', -1, true)).toThrow(LancamentoInvalidoError);
	expect(() => lanc('saida', 10, true, '2026-12-10', { descricao: '  ' })).toThrow(
		LancamentoInvalidoError
	);
});

test('entrega os dados prontos para a tela', () => {
	expect(lanc('saida', 819.9, false, '2026-12-05', { fixa: true }).paraDTO('2026-12-15')).toEqual({
		id: 'x',
		descricao: 'Conta',
		centavos: 81990,
		tipo: 'saida',
		pago: false,
		atrasado: true,
		dia: 5,
		data: '2026-12-05',
		fixa: true,
		reservado: false,
		grupo: 'outro',
		icone: 'papel'
	});
});
