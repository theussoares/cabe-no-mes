import { expect, test } from 'vitest';
import { diaEmSaoPaulo, hojeEmSaoPaulo } from '#lib/dominio/datas.ts';
import { MesInvalidoError, MesReferencia } from '#lib/dominio/MesReferencia.ts';

test('vira o ano', () => {
	expect(MesReferencia.de('2026-12').proximo.texto).toBe('2027-01');
	expect(MesReferencia.de('2027-01').anterior.texto).toBe('2026-12');
	expect(MesReferencia.de('2026-03').nome).toBe('Março');
	expect(MesReferencia.de('2026-03').primeiroDia).toBe('2026-03-01');
});

test('nasce de um dia e compara pelo mês', () => {
	expect(MesReferencia.doDia('2026-12-31').igual(MesReferencia.de('2026-12'))).toBe(true);
	expect(MesReferencia.doDia('2026-12-31').igual(MesReferencia.de('2025-12'))).toBe(false);
});

test.each(['2026-13', '2026-00', '26-01', '2026-1', '', '2026-01-01'])('recusa "%s"', (texto) => {
	expect(() => MesReferencia.de(texto)).toThrow(MesInvalidoError);
});

test('situação do mês', () => {
	const s = (m: string) => MesReferencia.de(m).situacao('2026-12-15');
	expect([s('2026-11'), s('2026-12'), s('2027-01')]).toEqual(['passado', 'atual', 'futuro']);
});

test('o dia é o de São Paulo', () => {
	expect(hojeEmSaoPaulo(new Date('2027-01-01T02:59:00Z'))).toBe('2026-12-31');
	expect(hojeEmSaoPaulo(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01-01');
	expect(diaEmSaoPaulo('2026-12-05')).toBe('2026-12-05');
	expect(diaEmSaoPaulo('2027-01-01T01:00:00.000Z')).toBe('2026-12-31');
	expect(diaEmSaoPaulo('2026-02-30')).toBeNull();
	expect(diaEmSaoPaulo('ontem')).toBeNull();
});
