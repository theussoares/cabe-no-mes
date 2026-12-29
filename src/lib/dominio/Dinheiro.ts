/** Valor em reais guardado em centavos inteiros, para a soma nunca perder precisão. */
export class Dinheiro {
	static readonly ZERO = new Dinheiro(0);

	readonly centavos: number;

	private constructor(centavos: number) {
		this.centavos = centavos;
	}

	static deCentavos(centavos: number): Dinheiro {
		if (!Number.isSafeInteger(centavos)) throw new RangeError('Centavos precisam ser inteiros.');
		return new Dinheiro(centavos);
	}

	static deReais(reais: number): Dinheiro {
		if (!Number.isFinite(reais)) throw new RangeError('Valor inválido.');
		// 1.005 * 100 daria 100.49999; mover a vírgula no texto evita o erro.
		return Dinheiro.deCentavos(Math.round(Number(`${reais.toFixed(6)}e2`)));
	}

	static somar(valores: Iterable<Dinheiro>): Dinheiro {
		let total = Dinheiro.ZERO;
		for (const valor of valores) total = total.mais(valor);
		return total;
	}

	mais(outro: Dinheiro): Dinheiro {
		return Dinheiro.deCentavos(this.centavos + outro.centavos);
	}

	menos(outro: Dinheiro): Dinheiro {
		return Dinheiro.deCentavos(this.centavos - outro.centavos);
	}

	get negativo(): boolean {
		return this.centavos < 0;
	}
}
