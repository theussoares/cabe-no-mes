import { expect, test } from 'vitest';
import type { LancamentoDTO } from '#lib/contrato.ts';
import { montarBolas } from '#lib/pote/montarBolas.ts';

const conta = (centavos: number, tipo: LancamentoDTO['tipo'] = 'saida') =>
	({ id: `c${centavos}`, centavos, tipo }) as LancamentoDTO;
const saidas = (n: number) => Array.from({ length: n }, (_, i) => conta(i + 1));

test('até 30 contas, uma bola para cada', () => {
	expect(montarBolas(saidas(30)).map((b) => b.id)).toEqual(saidas(30).map((c) => c.id));
});

test('acima de 30, as menores viram uma bola só, sem perder valor', () => {
	const bolas = montarBolas(saidas(41));
	expect(bolas).toHaveLength(30);
	expect(bolas.at(-1)).toEqual({ id: 'mais', quantidade: 12, peso: 78 });
	expect(bolas.reduce((t, b) => t + b.peso, 0)).toBe((41 * 42) / 2);
});

test('entradas não viram bola', () => {
	expect(montarBolas([conta(500, 'entrada'), conta(3)]).map((b) => b.id)).toEqual(['c3']);
});
