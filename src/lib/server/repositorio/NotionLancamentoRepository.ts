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
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { colunaConfigurada, type Campo, type ConfigNotion } from '#lib/server/configNotion.ts';
import { FonteError } from '#lib/server/erros.ts';
import type {
	LancamentoRepository,
	LancamentosDoMes
} from '#lib/server/repositorio/LancamentoRepository.ts';
import {
	dia,
	NotionLancamentoMapper,
	type MesesLigados
} from '#lib/server/repositorio/NotionLancamentoMapper.ts';

type Esquema = Pick<DataSourceObjectResponse, 'properties'>;

/** O que não muda de um mês para o outro. */
interface Estrutura {
	colunas: string[];
	/** Só quando a coluna de mês aponta para outra tabela. */
	meses: MesesLigados | null;
}

const SELECAO = { tipos: ['select', 'status'], nome: 'seleção' };
const DATA = { tipos: ['date'], nome: 'data' };
const CAIXA = { tipos: ['checkbox'], nome: 'caixa de marcar' };
const CAIXA_OU_SELECAO = {
	tipos: [...CAIXA.tipos, ...SELECAO.tipos],
	nome: 'caixa de marcar ou seleção'
};

const REGRAS: Record<Campo, { tipos: string[]; nome: string; opcional?: true }> = {
	descricao: { tipos: ['title'], nome: 'título' },
	valor: { tipos: ['number'], nome: 'número' },
	tipo: SELECAO,
	status: SELECAO,
	data: DATA,
	mes: { tipos: ['date', 'relation'], nome: 'data ou relação' },
	categoria: { tipos: [...SELECAO.tipos, 'rollup'], nome: SELECAO.nome, opcional: true },
	fixa: { ...CAIXA_OU_SELECAO, opcional: true },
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
	esquema: Esquema,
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

/** Id da tabela de meses, quando a coluna de mês é uma relação. */
export function tabelaDeMeses({ properties }: Esquema, { colunas }: ConfigNotion): string | null {
	const { mes } = colunas;
	const coluna = mes !== null && Object.hasOwn(properties, mes) ? properties[mes] : null;
	return coluna?.type === 'relation' ? coluna.relation.data_source_id : null;
}

/** A coluna que diz qual é o mês, na tabela de meses. Com duas, não dá para saber qual vale. */
export function colunaDeData({ properties }: Esquema): string | null {
	const datas = Object.keys(properties).filter((nome) => properties[nome].type === 'date');
	return datas.length === 1 ? datas[0] : null;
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
	#estrutura: Promise<Estrutura> | undefined;

	constructor(cliente: Client, dataSourceId: string, config: ConfigNotion) {
		this.#cliente = cliente;
		this.#dataSourceId = dataSourceId;
		this.#config = config;
		this.#mapper = new NotionLancamentoMapper(config);
	}

	async listarPorMes(mes: MesReferencia): Promise<LancamentosDoMes> {
		try {
			// Dois meses pedidos juntos aproveitam a mesma leitura.
			this.#estrutura ??= this.#lerEstrutura();
			const { colunas, meses } = await this.#estrutura;
			const respostas = await Promise.all(
				this.#filtros(mes, meses).map((filtro) =>
					this.#consultar(this.#dataSourceId, colunas, filtro)
				)
			);
			// Sem saber o mês, a linha fica: ela vai para a revisão, e não some calada.
			const deste = respostas
				.flat()
				.filter((p) => this.#mapper.mesDe(p, meses ?? undefined)?.igual(mes) ?? true);
			return this.#separar(deste, meses ?? undefined);
		} catch (erro) {
			throw traduzirErroNotion(erro);
		}
	}

	#filtros(mes: MesReferencia, meses: MesesLigados | null): QueryDataSourceFilter[] {
		const { data, mes: colunaMes } = this.#config.colunas;
		// Um dia de folga de cada lado: o Notion pode comparar a hora em outro fuso.
		const noMes = (property: string) => ({
			and: [
				{ property, date: { on_or_after: somarDias(mes.primeiroDia, -1) } },
				{ property, date: { before: somarDias(mes.proximo.primeiroDia, 1) } }
			]
		});
		if (colunaMes === null || !meses) {
			const property = colunaMes ?? data;
			return [noMes(property), { property, date: { is_empty: true } }];
		}
		// Página de mês sem data pode ser deste mês: as linhas dela também precisam aparecer.
		const ligadas = [...meses]
			.filter(([, ligado]) => ligado?.igual(mes) ?? true)
			.map(([id]) => ({ property: colunaMes, relation: { contains: id } }));
		return [
			{
				or: [
					...ligadas,
					noMes(data),
					{
						and: [
							{ property: colunaMes, relation: { is_empty: true } },
							{ property: data, date: { is_empty: true } }
						]
					}
				]
			}
		];
	}

	async #lerEstrutura(): Promise<Estrutura> {
		const esquema = await this.#cliente.dataSources.retrieve({
			data_source_id: this.#dataSourceId
		});
		const { existentes, problemas } = conferirColunas(esquema, this.#config);
		if (problemas.length > 0) throw new FonteError('tabela', problemas[0]);
		const ligada = tabelaDeMeses(esquema, this.#config);
		return { colunas: existentes, meses: ligada ? await this.#lerMeses(ligada) : null };
	}

	async #lerMeses(dataSourceId: string): Promise<MesesLigados> {
		const nome = `tabela ligada à coluna "${this.#config.colunas.mes}"`;
		const esquema = await this.#cliente.dataSources
			.retrieve({ data_source_id: dataSourceId })
			.catch((erro: unknown) => {
				const traduzido = traduzirErroNotion(erro);
				if (traduzido.codigo !== 'tabela') throw traduzido;
				throw new FonteError('tabela', `O app não consegue ler a ${nome}`);
			});
		const coluna = colunaDeData(esquema);
		if (!coluna) throw new FonteError('tabela', `A ${nome} precisa ter uma só coluna de data`);
		const paginas = await this.#consultar(dataSourceId, [coluna]);
		return new Map(
			paginas.map((p) => {
				const inicio = dia(p.properties[coluna]);
				return [p.id, inicio ? MesReferencia.doDia(inicio) : null];
			})
		);
	}

	async #consultar(
		dataSourceId: string,
		colunas: string[],
		filter?: QueryDataSourceFilter
	): Promise<PageObjectResponse[]> {
		const paginas: PageObjectResponse[] = [];
		let cursor: string | undefined;
		do {
			const resposta = await this.#cliente.dataSources.query({
				data_source_id: dataSourceId,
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

	#separar(paginas: PageObjectResponse[], meses?: MesesLigados): LancamentosDoMes {
		// Se a tabela mudar durante a leitura, a mesma linha pode vir em duas páginas.
		const unicas = new Map(paginas.map((p) => [p.id, p]));
		const lancamentos: Lancamento[] = [];
		const revisar: RevisarDTO[] = [];
		for (const pagina of unicas.values()) {
			const resultado = this.#mapper.converter(pagina, meses);
			if (resultado instanceof Lancamento) lancamentos.push(resultado);
			else revisar.push(resultado);
		}
		return { lancamentos, revisar };
	}
}
