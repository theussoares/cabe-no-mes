import {
	APIErrorCode,
	Client,
	isFullPage,
	isNotionClientError,
	LogLevel,
	type DataSourceObjectResponse,
	type PageObjectResponse,
	type QueryDataSourceFilter
} from '@notionhq/client';
import type { CodigoErro, RevisarDTO } from '#lib/contrato.ts';
import { Lancamento } from '#lib/dominio/Lancamento.ts';
import { somarDias } from '#lib/dominio/datas.ts';
import type { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { colunaConfigurada, type Campo, type ConfigNotion } from '#lib/server/configNotion.ts';
import { FonteError } from '#lib/server/erros.ts';
import type {
	LancamentoRepository,
	LancamentosDoMes
} from '#lib/server/repositorio/LancamentoRepository.ts';
import { NotionLancamentoMapper } from '#lib/server/repositorio/NotionLancamentoMapper.ts';

const SELECAO = { tipos: ['select', 'status'], nome: 'seleção' };
const DATA = { tipos: ['date'], nome: 'data' };
const CAIXA = { tipos: ['checkbox'], nome: 'caixa de marcar' };

const REGRAS: Record<Campo, { tipos: string[]; nome: string; opcional?: true }> = {
	descricao: { tipos: ['title'], nome: 'título' },
	valor: { tipos: ['number'], nome: 'número' },
	tipo: SELECAO,
	status: SELECAO,
	data: DATA,
	mes: DATA,
	categoria: { ...SELECAO, opcional: true },
	fixa: { ...CAIXA, opcional: true },
	reservado: { ...CAIXA, opcional: true }
};

const CODIGOS: Record<string, CodigoErro> = {
	[APIErrorCode.Unauthorized]: 'chave-invalida',
	[APIErrorCode.RestrictedResource]: 'chave-invalida',
	[APIErrorCode.ObjectNotFound]: 'tabela',
	[APIErrorCode.ValidationError]: 'tabela',
	[APIErrorCode.RateLimited]: 'limite'
};

export function criarClienteNotion(token: string, fetchFn: typeof fetch = fetch): Client {
	return new Client({
		auth: token,
		notionVersion: '2026-12-01',
		logLevel: LogLevel.ERROR,
		timeoutMs: 15_000,
		retry: { maxRetries: 2 },
		// Na Cloudflare, `fetch` precisa ser chamado solto, e não como método de outro objeto.
		fetch: (url, opcoes) => fetchFn(url, opcoes)
	});
}

/** Compara a tabela da pessoa com o que o app espera. */
export function conferirColunas(
	esquema: Pick<DataSourceObjectResponse, 'properties'>,
	config: ConfigNotion
): { existentes: string[]; problemas: string[]; ausentes: Campo[] } {
	const existentes: string[] = [];
	/** Colunas opcionais que a tabela não tem. */
	const ausentes: Campo[] = [];
	const problemas: string[] = [];
	for (const campo of Object.keys(REGRAS) as Campo[]) {
		const coluna = config.colunas[campo];
		if (coluna === null) continue;
		const { tipos, nome, opcional } = REGRAS[campo];
		if (!Object.hasOwn(esquema.properties, coluna)) {
			// Se a pessoa disse o nome, ela conta com a coluna: ignorar a falta esconderia o erro.
			if (opcional && !colunaConfigurada(config, campo)) ausentes.push(campo);
			else problemas.push(`Coluna "${coluna}" não encontrada`);
		} else if (!tipos.includes(esquema.properties[coluna].type)) {
			problemas.push(`Coluna "${coluna}" precisa ser do tipo ${nome}`);
		} else {
			existentes.push(coluna);
		}
	}
	return { existentes, problemas, ausentes };
}

export function traduzirErroNotion(erro: unknown): FonteError {
	if (erro instanceof FonteError) return erro;
	return new FonteError((isNotionClientError(erro) && CODIGOS[erro.code]) || 'notion-fora');
}

/** Lê os lançamentos de uma tabela do Notion. Ou devolve o mês inteiro, ou falha. */
export class NotionLancamentoRepository implements LancamentoRepository {
	readonly #cliente: Client;
	readonly #dataSourceId: string;
	readonly #config: ConfigNotion;
	readonly #mapper: NotionLancamentoMapper;

	constructor(cliente: Client, dataSourceId: string, config: ConfigNotion) {
		this.#cliente = cliente;
		this.#dataSourceId = dataSourceId;
		this.#config = config;
		this.#mapper = new NotionLancamentoMapper(config);
	}

	async listarPorMes(mes: MesReferencia): Promise<LancamentosDoMes> {
		try {
			const colunas = await this.#colunas();
			const property = this.#config.colunas.mes ?? this.#config.colunas.data;
			const [doMes, semMes] = await Promise.all([
				// Um dia de folga de cada lado: o Notion pode comparar a hora em outro fuso.
				this.#consultar(colunas, {
					and: [
						{ property, date: { on_or_after: somarDias(mes.primeiroDia, -1) } },
						{ property, date: { before: somarDias(mes.proximo.primeiroDia, 1) } }
					]
				}),
				this.#consultar(colunas, { property, date: { is_empty: true } })
			]);
			const deste = doMes.filter((p) => this.#mapper.mesDe(p)?.igual(mes) ?? true);
			return this.#separar([...deste, ...semMes]);
		} catch (erro) {
			throw traduzirErroNotion(erro);
		}
	}

	async #colunas(): Promise<string[]> {
		const esquema = await this.#cliente.dataSources.retrieve({
			data_source_id: this.#dataSourceId
		});
		const { existentes, problemas } = conferirColunas(esquema, this.#config);
		if (problemas.length > 0) throw new FonteError('tabela', problemas[0]);
		return existentes;
	}

	async #consultar(
		colunas: string[],
		filter: QueryDataSourceFilter
	): Promise<PageObjectResponse[]> {
		const paginas: PageObjectResponse[] = [];
		let cursor: string | undefined;
		do {
			const resposta = await this.#cliente.dataSources.query({
				data_source_id: this.#dataSourceId,
				filter_properties: colunas,
				page_size: 100,
				filter,
				start_cursor: cursor
			});
			if (resposta.request_status?.type === 'incomplete') throw new FonteError('limite');
			for (const linha of resposta.results) {
				if (linha.object !== 'page') continue;
				// Descartar a linha daria um total menor que o real, sem aviso.
				if (!isFullPage(linha)) throw new FonteError('notion-fora');
				paginas.push(linha);
			}
			if (resposta.has_more && !resposta.next_cursor) throw new FonteError('notion-fora');
			cursor = resposta.has_more ? (resposta.next_cursor ?? undefined) : undefined;
		} while (cursor);
		return paginas;
	}

	#separar(paginas: PageObjectResponse[]): LancamentosDoMes {
		// Se a tabela mudar durante a leitura, a mesma linha pode vir em duas páginas.
		const unicas = new Map(paginas.map((p) => [p.id, p]));
		const lancamentos: Lancamento[] = [];
		const revisar: RevisarDTO[] = [];
		for (const pagina of unicas.values()) {
			const resultado = this.#mapper.converter(pagina);
			if (resultado instanceof Lancamento) lancamentos.push(resultado);
			else revisar.push(resultado);
		}
		return { lancamentos, revisar };
	}
}
