import type { LancamentoDTO } from '#lib/contrato.ts';

export type BolaDoMes =
	| { id: string; peso: number; lancamento: LancamentoDTO }
	| { id: 'mais'; peso: number; quantidade: number };

/** Uma bola por despesa. Passando do limite, as menores se juntam em uma só. */
export function montarBolas(lancamentos: LancamentoDTO[], limite = 30): BolaDoMes[] {
	const bola = (lancamento: LancamentoDTO): BolaDoMes => ({
		id: lancamento.id,
		peso: lancamento.centavos,
		lancamento
	});
	const saidas = lancamentos.filter((l) => l.tipo === 'saida');
	if (saidas.length <= limite) return saidas.map(bola);

	const daMaior = saidas.toSorted((a, b) => b.centavos - a.centavos);
	const juntas = daMaior.slice(limite - 1);
	return [
		...daMaior.slice(0, limite - 1).map(bola),
		{
			id: 'mais',
			peso: juntas.reduce((soma, l) => soma + l.centavos, 0),
			quantidade: juntas.length
		}
	];
}
