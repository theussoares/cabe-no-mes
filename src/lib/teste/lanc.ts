import type { Tipo } from '#lib/contrato.ts';
import { Dinheiro } from '#lib/dominio/Dinheiro.ts';
import { Lancamento, type DadosLancamento } from '#lib/dominio/Lancamento.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';

/** Cria um lançamento fictício para os testes. */
export function lanc(
	tipo: Tipo,
	reais: number,
	pago: boolean,
	data = '2026-12-10',
	outros: Partial<DadosLancamento> = {}
): Lancamento {
	return new Lancamento({
		id: 'x',
		descricao: 'Conta',
		valor: Dinheiro.deReais(reais),
		tipo,
		pago,
		data,
		mes: MesReferencia.doDia(data),
		fixa: false,
		reservado: false,
		grupo: 'outro',
		icone: 'papel',
		...outros
	});
}
