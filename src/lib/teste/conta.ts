import type { LancamentoDTO, ResumoDTO } from '#lib/contrato.ts';

/** Conta fictícia como a tela recebe. */
export const conta = (outros: Partial<LancamentoDTO> = {}): LancamentoDTO => ({
	id: 'energia',
	descricao: 'Energia',
	centavos: 18000,
	tipo: 'saida',
	pago: false,
	atrasado: true,
	dia: 12,
	data: '2026-12-12',
	fixa: true,
	reservado: false,
	grupo: 'casa',
	icone: 'raio',
	...outros
});

export const resumo = (outros: Partial<ResumoDTO> = {}): ResumoDTO => ({
	entradas: 580000,
	despesas: 380000,
	pagas: 206000,
	aReceber: 80000,
	aPagar: 174000,
	sobra: 200000,
	fecha: true,
	...outros
});
