import type { Client, DataSourceObjectResponse } from '@notionhq/client';
import type { CodigoErro, ItemConferencia } from '#lib/contrato.ts';
import { normalizar } from '#lib/dominio/texto.ts';
import {
	ConfigInvalidaError,
	lerConfigNotion,
	type Campo,
	type ConfigNotion
} from '#lib/server/configNotion.ts';
import {
	colunaDeData,
	conferirColunas,
	criarClienteNotion,
	tabelaDeMeses,
	traduzirErroNotion
} from '#lib/server/repositorio/NotionLancamentoRepository.ts';

type Esquema = Pick<DataSourceObjectResponse, 'properties'>;

interface Opcoes {
	token: string;
	dataSourceId: string;
	configJson: string;
	fetchFn?: typeof fetch;
}

const certo = (nome: string): ItemConferencia => ({ nome, ok: true });
const falta = (nome: string, ajuda: string): ItemConferencia => ({ nome, ok: false, ajuda });

const AJUDA_CHAVE =
	'O Notion recusou a chave. Em app.notion.com/developers/connections, abra a sua conexão, confira se ela pode ler conteúdo, copie a chave de novo para NOTION_TOKEN e publique outra vez.';
const AJUDA_TABELA =
	'O Notion não achou a tabela. Abra a tabela no Notion e, no menu ••• em Conexões, adicione a sua conexão. Depois confira NOTION_DATA_SOURCE_ID: é o identificador da fonte de dados, copiado em Manage data sources, e não o do endereço da página.';
const AJUDA_LIGADA =
	'O Notion não deixou ler essa tabela. Abra a tabela no Notion e, no menu ••• em Conexões, adicione a sua conexão.';
const ONDE_CRIAR = 'No Notion, toque no título da coluna, em Editar propriedade, e crie a opção.';
const AJUDA_NOTION = 'O Notion não respondeu. Espere um minuto e tente de novo.';

const SEM_ELA: Partial<Record<Campo, string>> = {
	categoria: 'Sem ela, todas as bolas de despesa ficam da mesma cor.',
	fixa: 'Sem ela, o app não avisa de conta fixa que falta no próximo mês.',
	reservado: 'Sem ela, a lista não mostra o que já está separado.'
};

/** Confere a ligação com o Notion, um passo por vez. Só olha a estrutura, nunca os lançamentos. */
export class Conferencia {
	readonly #opcoes: Opcoes;

	constructor(opcoes: Opcoes) {
		this.#opcoes = opcoes;
	}

	/** Para no primeiro passo que impede o seguinte. */
	async verificar(): Promise<ItemConferencia[]> {
		const { token, dataSourceId, configJson, fetchFn } = this.#opcoes;
		let config: ConfigNotion;
		try {
			config = lerConfigNotion(configJson);
		} catch (erro) {
			const motivo = erro instanceof ConfigInvalidaError ? erro.message : 'NOTION_CONFIG inválido.';
			return [falta('Configuração', motivo)];
		}
		const vazio = !token ? 'NOTION_TOKEN' : !dataSourceId ? 'NOTION_DATA_SOURCE_ID' : null;
		if (vazio) {
			return [falta('Configuração', `Falta preencher ${vazio}. Preencha e publique de novo.`)];
		}

		const cliente = criarClienteNotion(token, fetchFn);
		let esquema: Esquema;
		try {
			esquema = await cliente.dataSources.retrieve({ data_source_id: dataSourceId });
		} catch (erro) {
			return [certo('Configuração'), ...this.#explicar(traduzirErroNotion(erro).codigo)];
		}
		return [
			certo('Configuração'),
			certo('Chave do Notion'),
			certo('Tabela'),
			...this.#colunas(esquema, config),
			...(await this.#tabelaDeMeses(cliente, esquema, config)),
			...this.#opcaoFixa(esquema, config),
			...this.#opcoesDeSelecao(esquema, config)
		];
	}

	#explicar(codigo: CodigoErro): ItemConferencia[] {
		if (codigo === 'chave-invalida') return [falta('Chave do Notion', AJUDA_CHAVE)];
		if (codigo === 'tabela') return [certo('Chave do Notion'), falta('Tabela', AJUDA_TABELA)];
		return [falta('Notion', AJUDA_NOTION)];
	}

	#colunas(esquema: Esquema, config: ConfigNotion): ItemConferencia[] {
		const { existentes, problemas, ausentes } = conferirColunas(esquema, config);
		const nomes = new Set(Object.values(config.colunas).filter((nome) => nome !== null));
		return [...nomes].flatMap((nome) => {
			const problema = problemas.find((p) => p.startsWith(`Coluna "${nome}" `));
			if (problema) {
				const onde = 'No Notion, abra a tabela, toque no título da coluna e em Editar propriedade.';
				return falta(`Coluna ${nome}`, `${problema}. ${onde}`);
			}
			if (existentes.includes(nome)) return certo(`Coluna ${nome}`);
			const campo = ausentes.find((c) => config.colunas[c] === nome);
			if (!campo) return [];
			const ajuda = `${SEM_ELA[campo]} Se a sua tabela usa outro nome, diga qual em NOTION_CONFIG.`;
			return { nome: `Coluna ${nome}`, ok: true, ausente: true, ajuda };
		});
	}

	async #tabelaDeMeses(
		cliente: Client,
		esquema: Esquema,
		config: ConfigNotion
	): Promise<ItemConferencia[]> {
		const ligada = tabelaDeMeses(esquema, config);
		if (!ligada) return [];
		const nome = `Tabela ligada à coluna ${config.colunas.mes}`;
		try {
			const meses = await cliente.dataSources.retrieve({ data_source_id: ligada });
			if (colunaDeData(meses)) return [certo(nome)];
			return [falta(nome, 'Ela precisa ter uma só coluna de data, com um dia de cada mês.')];
		} catch (erro) {
			const { codigo } = traduzirErroNotion(erro);
			return [falta(nome, codigo === 'tabela' ? AJUDA_LIGADA : AJUDA_NOTION)];
		}
	}

	#opcaoFixa(esquema: Esquema, { colunas, opcoes }: ConfigNotion): ItemConferencia[] {
		const existentes = nomesDasOpcoes(esquema, colunas.fixa);
		if (!existentes) return [];
		const nome = 'Opção de conta fixa';
		if (opcoes.fixa.some((o) => existentes.has(normalizar(o)))) return [certo(nome)];
		return [falta(nome, `Falta a opção ${citar(opcoes.fixa, colunas.fixa)}. ${ONDE_CRIAR}`)];
	}

	#opcoesDeSelecao(esquema: Esquema, config: ConfigNotion): ItemConferencia[] {
		const { colunas, opcoes } = config;
		const tipos = nomesDasOpcoes(esquema, colunas.tipo);
		const status = nomesDasOpcoes(esquema, colunas.status);
		if (!tipos || !status) return [];

		const nome = 'Opções de Tipo e Status';
		const faltando = [
			{ coluna: colunas.tipo, existentes: tipos, aceitas: opcoes.entrada },
			{ coluna: colunas.tipo, existentes: tipos, aceitas: opcoes.saida },
			{ coluna: colunas.status, existentes: status, aceitas: opcoes.previsto },
			{ coluna: colunas.status, existentes: status, aceitas: opcoes.pago }
		].filter(({ existentes, aceitas }) => !aceitas.some((o) => existentes.has(normalizar(o))));
		if (faltando.length === 0) return [certo(nome)];

		const lista = faltando.map(({ coluna, aceitas }) => citar(aceitas, coluna));
		return [falta(nome, `Falta a opção ${lista.join('; ')}. ${ONDE_CRIAR}`)];
	}
}

const citar = (aceitas: string[], coluna: string) =>
	`${aceitas.map((o) => `"${o}"`).join(' ou ')} na coluna "${coluna}"`;

function nomesDasOpcoes({ properties }: Esquema, coluna: string): Set<string> | null {
	const propriedade = Object.hasOwn(properties, coluna) ? properties[coluna] : null;
	if (propriedade?.type === 'select') {
		return new Set(propriedade.select.options.map((o) => normalizar(o.name)));
	}
	if (propriedade?.type === 'status') {
		return new Set(propriedade.status.options.map((o) => normalizar(o.name)));
	}
	return null;
}
