import type { Grupo, LancamentoDTO, NomeIcone, Tipo } from '#lib/contrato.ts';
import type { Dinheiro } from '#lib/dominio/Dinheiro.ts';
import type { MesReferencia } from '#lib/dominio/MesReferencia.ts';

export interface DadosLancamento {
	id: string;
	descricao: string;
	valor: Dinheiro;
	tipo: Tipo;
	pago: boolean;
	/** Dia em `AAAA-MM-DD`. */
	data: string;
	mes: MesReferencia;
	fixa: boolean;
	reservado: boolean;
	grupo: Grupo;
	icone: NomeIcone;
}

export class LancamentoInvalidoError extends Error {
	constructor(motivo: string) {
		super(motivo);
		this.name = 'LancamentoInvalidoError';
	}
}

/** Uma entrada ou saída de um mês. Só existe se for válida. */
export class Lancamento {
	readonly #dados: Readonly<DadosLancamento>;

	constructor(dados: DadosLancamento) {
		if (!dados.descricao.trim()) throw new LancamentoInvalidoError('Sem descrição');
		if (dados.valor.centavos <= 0) throw new LancamentoInvalidoError('Sem valor');
		this.#dados = { ...dados };
	}

	get descricao(): string {
		return this.#dados.descricao;
	}

	get valor(): Dinheiro {
		return this.#dados.valor;
	}

	get tipo(): Tipo {
		return this.#dados.tipo;
	}

	get pago(): boolean {
		return this.#dados.pago;
	}

	get data(): string {
		return this.#dados.data;
	}

	get mes(): MesReferencia {
		return this.#dados.mes;
	}

	get fixa(): boolean {
		return this.#dados.fixa;
	}

	atrasado(hoje: string): boolean {
		return !this.pago && this.data < hoje;
	}

	paraDTO(hoje: string): LancamentoDTO {
		const { id, descricao, valor, tipo, pago, data, fixa, reservado, grupo, icone } = this.#dados;
		return {
			id,
			descricao,
			centavos: valor.centavos,
			tipo,
			pago,
			atrasado: this.atrasado(hoje),
			dia: Number(data.slice(8, 10)),
			data,
			fixa,
			reservado,
			grupo,
			icone
		};
	}
}
