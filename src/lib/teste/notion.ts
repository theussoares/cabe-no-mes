import type { PageObjectResponse } from '@notionhq/client';

/** Linhas fictícias no formato da API do Notion. */
export const titulo = (...pedacos: string[]) => ({
	type: 'title',
	title: pedacos.map((plain_text) => ({ type: 'text', plain_text }))
});
export const numero = (number: number | null) => ({ type: 'number', number });
export const selecao = (name: string | null) => ({ type: 'select', select: name && { name } });
export const situacao = (name: string | null) => ({ type: 'status', status: name && { name } });
export const data = (start: string | null) => ({ type: 'date', date: start && { start } });
export const relacao = (...ids: string[]) => ({
	type: 'relation',
	relation: ids.map((id) => ({ id })),
	has_more: false
});
/** Rollup que mostra a seleção da linha ligada. */
export const daLigada = (...nomes: string[]) => ({
	type: 'rollup',
	rollup: { type: 'array', function: 'show_original', array: nomes.map(selecao) }
});
export const marcado = (checkbox: boolean) => ({ type: 'checkbox', checkbox });

export function pagina(propriedades: Record<string, unknown> = {}, id = 'p1'): PageObjectResponse {
	return {
		object: 'page',
		id,
		url: `https://notion.test/${id}`,
		properties: {
			Descrição: titulo('Energia'),
			Valor: numero(180.5),
			Tipo: selecao('Saída'),
			Status: selecao('Previsto'),
			Data: data('2026-12-12'),
			'Mês de referência': data('2026-12-01'),
			Categoria: selecao('Casa'),
			'Conta fixa': marcado(true),
			Reservado: marcado(false),
			...propriedades
		}
	} as unknown as PageObjectResponse;
}

const OPCOES: Record<string, string[]> = {
	Tipo: ['Entrada', 'Saída'],
	Status: ['Previsto', 'Pago'],
	Categoria: ['Casa', 'Comida']
};

/** Colunas da tabela padrão, no formato de `dataSources.retrieve`. */
export function esquema(
	mudancas: Record<string, string | null> = {},
	opcoes: Record<string, string[]> = {}
) {
	const listas = { ...OPCOES, ...opcoes };
	const tipos: Record<string, string | null> = {
		Descrição: 'title',
		Valor: 'number',
		Tipo: 'select',
		Status: 'select',
		Data: 'date',
		'Mês de referência': 'date',
		Categoria: 'select',
		'Conta fixa': 'checkbox',
		Reservado: 'checkbox',
		...mudancas
	};
	const properties = Object.fromEntries(
		Object.entries(tipos)
			.filter(([, type]) => type !== null)
			.map(([name, type]) => {
				const options = listas[name]?.map((opcao) => ({ id: opcao, name: opcao }));
				const detalhe =
					type === 'relation' ? { data_source_id: `ligada-${name}` } : options && { options };
				return [name, { id: name, name, type, ...(detalhe && { [type as string]: detalhe }) }];
			})
	);
	return { object: 'data_source', id: 'ds', properties };
}

export function lista(results: unknown[], outros: Record<string, unknown> = {}) {
	return { object: 'list', type: 'page_or_data_source', results, has_more: false, ...outros };
}

export interface Chamada {
	metodo: string;
	url: URL;
	corpo: Record<string, unknown>;
}

type Resposta = { status?: number; corpo: unknown; cabecalhos?: Record<string, string> };

/** `fetch` falso: responde conforme a chamada e guarda o que foi pedido. */
export function notionFalso(responder: (chamada: Chamada, vez: number) => Resposta) {
	const chamadas: Chamada[] = [];
	const buscar = (entrada: RequestInfo | URL, opcoes: RequestInit = {}) => {
		const chamada: Chamada = {
			metodo: (opcoes.method ?? 'GET').toUpperCase(),
			url: new URL(entrada instanceof Request ? entrada.url : entrada),
			corpo:
				typeof opcoes.body === 'string' ? (JSON.parse(opcoes.body) as Record<string, unknown>) : {}
		};
		chamadas.push(chamada);
		const { status = 200, corpo, cabecalhos } = responder(chamada, chamadas.length);
		return Promise.resolve(Response.json(corpo, { status, headers: cabecalhos }));
	};
	return { chamadas, buscar: buscar as typeof fetch };
}

export const erroNotion = (status: number, code: string): Resposta => ({
	status,
	corpo: { object: 'error', status, code, message: 'texto interno do Notion' },
	cabecalhos: { 'retry-after': '0' }
});
