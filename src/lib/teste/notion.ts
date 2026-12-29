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
