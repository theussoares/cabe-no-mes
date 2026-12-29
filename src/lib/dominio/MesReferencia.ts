export type SituacaoMes = 'passado' | 'atual' | 'futuro';

const NOMES = [
	'Janeiro',
	'Fevereiro',
	'Março',
	'Abril',
	'Maio',
	'Junho',
	'Julho',
	'Agosto',
	'Setembro',
	'Outubro',
	'Novembro',
	'Dezembro'
];

export class MesInvalidoError extends Error {
	constructor(texto: string) {
		super(`Mês inválido: "${texto}". Use AAAA-MM.`);
		this.name = 'MesInvalidoError';
	}
}

/** Um mês do calendário. Imutável. */
export class MesReferencia {
	readonly texto: string;

	private constructor(ano: number, mes: number) {
		this.texto = `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}`;
	}

	static de(texto: string): MesReferencia {
		const partes = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(texto);
		if (!partes) throw new MesInvalidoError(texto);
		return new MesReferencia(Number(partes[1]), Number(partes[2]));
	}

	static doDia(dia: string): MesReferencia {
		return MesReferencia.de(dia.slice(0, 7));
	}

	get nome(): string {
		return NOMES[this.mes - 1];
	}

	get anterior(): MesReferencia {
		return this.mes === 1
			? new MesReferencia(this.ano - 1, 12)
			: new MesReferencia(this.ano, this.mes - 1);
	}

	get proximo(): MesReferencia {
		return this.mes === 12
			? new MesReferencia(this.ano + 1, 1)
			: new MesReferencia(this.ano, this.mes + 1);
	}

	get primeiroDia(): string {
		return `${this.texto}-01`;
	}

	situacao(hoje: string): SituacaoMes {
		const atual = hoje.slice(0, 7);
		if (this.texto === atual) return 'atual';
		return this.texto < atual ? 'passado' : 'futuro';
	}

	igual(outro: MesReferencia): boolean {
		return this.texto === outro.texto;
	}

	private get ano(): number {
		return Number(this.texto.slice(0, 4));
	}

	private get mes(): number {
		return Number(this.texto.slice(5));
	}
}
