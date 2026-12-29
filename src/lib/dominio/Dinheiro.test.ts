import { expect, test } from 'vitest';
import { Dinheiro } from '#lib/dominio/Dinheiro.ts';

test('guarda centavos inteiros', () => {
	expect(Dinheiro.deReais(0.1).mais(Dinheiro.deReais(0.2)).centavos).toBe(30);
	expect(Dinheiro.deReais(1.005).centavos).toBe(101);
	expect(Dinheiro.deReais(819.9).centavos).toBe(81990);
});

test('soma, subtrai e reconhece negativo', () => {
	const d = Dinheiro.somar([Dinheiro.deCentavos(150), Dinheiro.deCentavos(50)]);
	expect(d.centavos).toBe(200);
	expect(d.menos(Dinheiro.deCentavos(201)).negativo).toBe(true);
	expect(Dinheiro.somar([]).negativo).toBe(false);
});

test('recusa o que não é número', () => {
	expect(() => Dinheiro.deReais(NaN)).toThrow(RangeError);
	expect(() => Dinheiro.deCentavos(1.5)).toThrow(RangeError);
});
