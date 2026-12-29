import type { Grupo, LancamentoDTO } from '#lib/contrato.ts';
import { hojeEmSaoPaulo } from '#lib/dominio/datas.ts';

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

const HORA = new Intl.DateTimeFormat('pt-BR', {
	timeZone: 'America/Sao_Paulo',
	hour: '2-digit',
	minute: '2-digit'
});

/** Quando os números foram buscados: só a hora se foi hoje, dia e hora se não foi. */
export function desde(buscadoEm: string, agora = new Date()): string {
	const momento = new Date(buscadoEm);
	const hora = HORA.format(momento);
	const dia = hojeEmSaoPaulo(momento);
	if (dia === hojeEmSaoPaulo(agora)) return hora;
	return `${dia.slice(8)}/${dia.slice(5, 7)}, ${hora}`;
}
