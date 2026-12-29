import type { CodigoErro } from '#lib/contrato.ts';

/** Falha ao buscar os dados, já com o código que a tela entende. */
export class FonteError extends Error {
	readonly codigo: CodigoErro;
	/** Texto escrito por nós, seguro para mostrar. Nunca a mensagem original do Notion. */
	readonly detalhe?: string;

	constructor(codigo: CodigoErro, detalhe?: string) {
		super(detalhe ?? codigo);
		this.name = 'FonteError';
		this.codigo = codigo;
		this.detalhe = detalhe;
	}
}
