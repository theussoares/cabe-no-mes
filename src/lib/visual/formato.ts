import type { Grupo, LancamentoDTO } from '#lib/contrato.ts';

export type Cor = Grupo | 'renda' | 'neutro';

const numero = (centavos: number, casas: number) =>
	'R$ ' +
	(centavos / 100).toLocaleString('pt-BR', {
		minimumFractionDigits: casas,
		maximumFractionDigits: casas
	});

export const reaisCompleto = (centavos: number) => numero(centavos, 2);

/** Sem centavos, para os números grandes. Abaixo de um real eles aparecem, para não virar R$ 0. */
export function reais(centavos: number): string {
	const poucos = centavos !== 0 && Math.abs(centavos) < 100;
	return numero(centavos, poucos ? 2 : 0);
}

export function situacaoTexto({ tipo, pago, atrasado }: LancamentoDTO): string {
	if (tipo === 'entrada') {
		if (pago) return 'recebido';
		return atrasado ? 'a receber, atrasada' : 'a receber';
	}
	if (pago) return 'paga';
	return atrasado ? 'atrasada' : 'a pagar';
}

/** O que o leitor de tela diz de uma conta. */
export const rotulo = (l: LancamentoDTO) =>
	`${l.descricao}, ${reaisCompleto(l.centavos)}, ${situacaoTexto(l)}, dia ${l.dia}`;

/** Variáveis de cor que `Pele` e os textos em cima dela usam. */
export const pintar = (cor: Cor) =>
	`--c: var(--${cor}); --em-c: var(--em-${cor}); --borda-c: var(--borda-${cor})`;
