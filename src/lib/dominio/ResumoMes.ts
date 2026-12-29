import type { ResumoDTO, Tipo } from '#lib/contrato.ts';
import { Dinheiro } from '#lib/dominio/Dinheiro.ts';
import type { Lancamento } from '#lib/dominio/Lancamento.ts';
import type { SituacaoMes } from '#lib/dominio/MesReferencia.ts';

/** Totais de um mês. Mês passado conta só o que aconteceu; os outros contam o previsto. */
export class ResumoMes {
	readonly entradas: Dinheiro;
	readonly despesas: Dinheiro;
	readonly pagas: Dinheiro;
	readonly aReceber: Dinheiro;
	readonly aPagar: Dinheiro;
	readonly sobra: Dinheiro;

	constructor(lancamentos: readonly Lancamento[], situacao: SituacaoMes) {
		const total = (tipo: Tipo, pago: boolean) =>
			Dinheiro.somar(
				lancamentos.filter((l) => l.tipo === tipo && l.pago === pago).map((l) => l.valor)
			);
		const recebidas = total('entrada', true);
		const passado = situacao === 'passado';

		this.aReceber = total('entrada', false);
		this.pagas = total('saida', true);
		this.aPagar = total('saida', false);
		this.entradas = passado ? recebidas : recebidas.mais(this.aReceber);
		this.despesas = passado ? this.pagas : this.pagas.mais(this.aPagar);
		this.sobra = this.entradas.menos(this.despesas);
	}

	get fecha(): boolean {
		return !this.sobra.negativo;
	}

	paraDTO(): ResumoDTO {
		return {
			entradas: this.entradas.centavos,
			despesas: this.despesas.centavos,
			pagas: this.pagas.centavos,
			aReceber: this.aReceber.centavos,
			aPagar: this.aPagar.centavos,
			sobra: this.sobra.centavos,
			fecha: this.fecha
		};
	}
}
