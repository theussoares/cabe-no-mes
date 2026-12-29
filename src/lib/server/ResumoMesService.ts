import type { MesResposta } from '#lib/contrato.ts';
import { hojeEmSaoPaulo } from '#lib/dominio/datas.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { ResumoMes } from '#lib/dominio/ResumoMes.ts';
import { normalizar, semObservacao } from '#lib/dominio/texto.ts';
import type {
	LancamentoRepository,
	LancamentosDoMes
} from '#lib/server/repositorio/LancamentoRepository.ts';

/** Monta a resposta de um mês: busca, calcula e avisa o que falta. */
export class ResumoMesService {
	readonly #repositorio: LancamentoRepository;
	readonly #relogio: () => Date;

	constructor(repositorio: LancamentoRepository, relogio = () => new Date()) {
		this.#repositorio = repositorio;
		this.#relogio = relogio;
	}

	async resumir(mes: MesReferencia): Promise<MesResposta> {
		const agora = this.#relogio();
		const hoje = hojeEmSaoPaulo(agora);
		const atual = MesReferencia.doDia(hoje);
		const situacao = mes.situacao(hoje);

		// As duas buscas partem juntas: o próximo mês precisa do atual para saber o que falta.
		const [dados, dadosAtual] = await Promise.all([
			this.#repositorio.listarPorMes(mes),
			mes.igual(atual.proximo) ? this.#repositorio.listarPorMes(atual) : null
		]);

		return {
			mes: mes.texto,
			situacao,
			resumo: new ResumoMes(dados.lancamentos, situacao).paraDTO(),
			lancamentos: dados.lancamentos
				.map((l) => l.paraDTO(hoje))
				.sort((a, b) => a.data.localeCompare(b.data)),
			revisar: dados.revisar,
			fixasFaltando: dadosAtual ? this.#fixasFaltando(dadosAtual, dados) : [],
			buscadoEm: agora.toISOString()
		};
	}

	#fixasFaltando(atual: LancamentosDoMes, proximo: LancamentosDoMes): string[] {
		const fixas = new Map<string, string>();
		for (const { tipo, fixa, descricao } of atual.lancamentos) {
			const nome = normalizar(descricao);
			if (tipo === 'saida' && fixa && !fixas.has(nome)) fixas.set(nome, descricao);
		}
		// Linha em "revisar" conta como presente: ela existe, só está incompleta.
		const lancadas = [
			...proximo.lancamentos.filter((l) => l.tipo === 'saida'),
			...proximo.revisar
		].map((l) => l.descricao);

		// Primeiro os nomes iguais; o que sobra, sem a observação. Cada linha responde por uma conta
		// só: assim "Plano (A)" lançado não esconde a falta de "Plano (B)".
		let faltando = [...fixas.values()];
		for (const nome of [normalizar, semObservacao]) {
			faltando = faltando.filter((conta) => {
				const posicao = lancadas.findIndex((l) => nome(l) === nome(conta));
				if (posicao >= 0) lancadas.splice(posicao, 1);
				return posicao < 0;
			});
		}
		return faltando;
	}
}
