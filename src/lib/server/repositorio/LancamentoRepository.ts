import type { RevisarDTO } from '#lib/contrato.ts';
import type { Lancamento } from '#lib/dominio/Lancamento.ts';
import type { MesReferencia } from '#lib/dominio/MesReferencia.ts';

export interface LancamentosDoMes {
	lancamentos: Lancamento[];
	/** Linhas que existem na origem, mas não dá para somar. */
	revisar: RevisarDTO[];
}

/** De onde vêm os lançamentos. Trocar a origem é escrever outra classe com este contrato. */
export interface LancamentoRepository {
	listarPorMes(mes: MesReferencia): Promise<LancamentosDoMes>;
}
