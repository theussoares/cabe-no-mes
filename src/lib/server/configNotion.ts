import type { AparenciaCategoria, Grupo, NomeIcone } from '#lib/contrato.ts';
import { ICONES } from '#lib/visual/icones.ts';

export type Campo =
	'descricao' | 'valor' | 'tipo' | 'status' | 'data' | 'mes' | 'categoria' | 'fixa' | 'reservado';

export interface ConfigNotion {
	/** Nome de cada coluna na tabela. `mes: null` quer dizer que a tabela não tem essa coluna. */
	colunas: Record<Exclude<Campo, 'mes'>, string> & { mes: string | null };
	opcoes: {
		entrada: string[];
		saida: string[];
		previsto: string[];
		pago: string[];
		/** Só vale quando a coluna de conta fixa é uma seleção, e não uma caixa de marcar. */
		fixa: string[];
	};
	categorias: Record<string, AparenciaCategoria>;
}

export class ConfigInvalidaError extends Error {
	constructor(motivo: string) {
		super(`NOTION_CONFIG: ${motivo}`);
		this.name = 'ConfigInvalidaError';
	}
}

const PADRAO: ConfigNotion = {
	colunas: {
		descricao: 'Descrição',
		valor: 'Valor',
		tipo: 'Tipo',
		status: 'Status',
		data: 'Data',
		mes: 'Mês de referência',
		categoria: 'Categoria',
		fixa: 'Conta fixa',
		reservado: 'Reservado'
	},
	opcoes: {
		entrada: ['Entrada'],
		saida: ['Saída'],
		previsto: ['Previsto'],
		pago: ['Pago'],
		fixa: ['Fixa', 'Recorrente']
	},
	categorias: {
		Casa: 'casa',
		Comida: 'comida',
		Banco: 'banco',
		Saúde: 'saude',
		Rua: 'rua',
		Outros: 'outro'
	}
};

/** Verdade quando a pessoa disse o nome desta coluna em `NOTION_CONFIG`. */
export function colunaConfigurada({ colunas }: ConfigNotion, campo: Campo): boolean {
	return colunas[campo] !== PADRAO.colunas[campo];
}

const GRUPOS: readonly unknown[] = Object.values(PADRAO.categorias);
const NOMES_ICONES: readonly unknown[] = Object.keys(ICONES);

const ehTexto = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const ehLista = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every(ehTexto);
const ehGrupo = (v: unknown): v is Grupo => GRUPOS.includes(v);
const ehIcone = (v: unknown): v is NomeIcone => NOMES_ICONES.includes(v);

function ehAparencia(v: unknown): v is AparenciaCategoria {
	if (ehGrupo(v)) return true;
	if (typeof v !== 'object' || v === null || Object.keys(v).length !== 2) return false;
	return 'cor' in v && ehGrupo(v.cor) && 'icone' in v && ehIcone(v.icone);
}

/** Lê o JSON com o que muda na tabela da pessoa. Vazio vale o padrão. */
export function lerConfigNotion(json: string): ConfigNotion {
	if (!json.trim()) return structuredClone(PADRAO);

	const mudancas = objeto(interpretar(json), 'o conteúdo');
	recusarDesconhecidas(mudancas, PADRAO);
	const colunas = objeto(mudancas.colunas ?? {}, '"colunas"');
	const opcoes = objeto(mudancas.opcoes ?? {}, '"opcoes"');
	const categorias = objeto(mudancas.categorias ?? {}, '"categorias"');

	recusarDesconhecidas(colunas, PADRAO.colunas);
	recusarDesconhecidas(opcoes, PADRAO.opcoes);
	conferir(
		colunas,
		(v, campo) => ehTexto(v) || (campo === 'mes' && v === null),
		'precisa do nome da coluna'
	);
	conferir(opcoes, ehLista, 'precisa de uma lista de textos');
	conferir(
		categorias,
		ehAparencia,
		`precisa ser uma cor (${GRUPOS.join(', ')}) ou {"cor":"…","icone":"…"}, com um destes ícones: ${NOMES_ICONES.join(', ')}`
	);

	return {
		colunas: { ...PADRAO.colunas, ...colunas },
		opcoes: { ...PADRAO.opcoes, ...opcoes },
		categorias: { ...PADRAO.categorias, ...(categorias as Record<string, AparenciaCategoria>) }
	};
}

function interpretar(json: string): unknown {
	try {
		return JSON.parse(json);
	} catch {
		throw new ConfigInvalidaError('não é um JSON válido.');
	}
}

function objeto(valor: unknown, nome: string): Record<string, unknown> {
	if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
		throw new ConfigInvalidaError(`${nome} precisa ser um objeto.`);
	}
	return valor as Record<string, unknown>;
}

// Chave com erro de digitação não pode passar calada: a pessoa acharia que foi aplicada.
function recusarDesconhecidas(recebido: object, conhecido: object): void {
	const estranha = Object.keys(recebido).find((chave) => !Object.hasOwn(conhecido, chave));
	if (estranha !== undefined) throw new ConfigInvalidaError(`"${estranha}" não existe.`);
}

function conferir(
	valores: Record<string, unknown>,
	valido: (valor: unknown, chave: string) => boolean,
	motivo: string
): void {
	const errado = Object.entries(valores).find(([chave, valor]) => !valido(valor, chave));
	if (errado) throw new ConfigInvalidaError(`"${errado[0]}" ${motivo}.`);
}
