import { expect, test } from 'vitest';
import { normalizar } from '#lib/dominio/texto.ts';

test('compara sem acento, maiúscula ou espaço sobrando', () => {
	expect(normalizar('  Cartão   de CRÉDITO ')).toBe('cartao de credito');
});
