import type { PageObjectResponse } from '@notionhq/client';
import type { RevisarDTO } from '#lib/contrato.ts';
import { diaEmSaoPaulo } from '#lib/dominio/datas.ts';
import { Dinheiro } from '#lib/dominio/Dinheiro.ts';
import { Lancamento } from '#lib/dominio/Lancamento.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { normalizar } from '#lib/dominio/texto.ts';
import type { Campo, ConfigNotion } from '#lib/server/configNotion.ts';
import { aparencia } from '#lib/visual/aparencia.ts';

type Propriedade = PageObjectResponse['properties'][string];

/** Transforma uma linha do Notion em `Lancamento`, ou diz por que ela precisa de revisão. */
export class NotionLancamentoMapper {
	readonly #config: ConfigNotion;

	constructor(config: ConfigNotion) {
		this.#config = config;
	}

	/** Mês a que a linha pertence, no fuso de São Paulo. */
	mesDe(pagina: PageObjectResponse): MesReferencia | null {
		const diaDoMes = dia(this.#ler(pagina, this.#config.colunas.mes === null ? 'data' : 'mes'));
		return diaDoMes ? MesReferencia.doDia(diaDoMes) : null;
	}

	#ler(pagina: PageObjectResponse, campo: Campo): Propriedade | undefined {
		const coluna = this.#config.colunas[campo];
		return coluna === null ? undefined : pagina.properties[coluna];
	}

	converter(pagina: PageObjectResponse): Lancamento | RevisarDTO {
		const { opcoes, categorias } = this.#config;
		const ler = (campo: Campo) => this.#ler(pagina, campo);

		const descricao = texto(ler('descricao'));
		const revisar = (motivo: string): RevisarDTO => ({
			id: pagina.id,
			descricao: descricao || 'Sem descrição',
			motivo
		});

		if (!descricao) return revisar('Sem descrição');

		const reais = numero(ler('valor'));
		if (reais === null) return revisar('Sem valor');
		const valor = Dinheiro.deReais(reais);
		if (valor.centavos <= 0) return revisar('Valor precisa ser maior que zero');

		const nomeTipo = opcao(ler('tipo'));
		const entrada = contem(opcoes.entrada, nomeTipo);
		if (!entrada && !contem(opcoes.saida, nomeTipo)) return revisar('Tipo não reconhecido');

		const nomeStatus = opcao(ler('status'));
		const pago = contem(opcoes.pago, nomeStatus);
		if (!pago && !contem(opcoes.previsto, nomeStatus)) return revisar('Situação não reconhecida');

		const data = dia(ler('data'));
		if (!data) return revisar('Sem data');
		const mes = this.mesDe(pagina);
		if (!mes) return revisar('Sem mês de referência');

		const { grupo, icone } = aparencia(opcao(ler('categoria')), descricao, categorias);
		return new Lancamento({
			id: pagina.id,
			descricao,
			valor,
			tipo: entrada ? 'entrada' : 'saida',
			pago,
			data,
			mes,
			fixa: marcada(ler('fixa')),
			reservado: marcada(ler('reservado')),
			grupo,
			icone: entrada ? 'trabalho' : icone
		});
	}
}

function texto(p: Propriedade | undefined): string {
	return p?.type === 'title'
		? p.title
				.map((t) => t.plain_text)
				.join('')
				.trim()
		: '';
}

function numero(p: Propriedade | undefined): number | null {
	return p?.type === 'number' ? p.number : null;
}

function opcao(p: Propriedade | undefined): string | null {
	if (p?.type === 'select') return p.select?.name ?? null;
	if (p?.type === 'status') return p.status?.name ?? null;
	return null;
}

function dia(p: Propriedade | undefined): string | null {
	return p?.type === 'date' && p.date ? diaEmSaoPaulo(p.date.start) : null;
}

function marcada(p: Propriedade | undefined): boolean {
	return p?.type === 'checkbox' && p.checkbox;
}

function contem(opcoes: string[], nome: string | null): boolean {
	return nome !== null && opcoes.some((o) => normalizar(o) === normalizar(nome));
}
