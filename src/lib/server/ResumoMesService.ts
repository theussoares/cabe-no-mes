import type { MesResposta } from '#lib/contrato.ts';
import { hojeEmSaoPaulo } from '#lib/dominio/datas.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { ResumoMes } from '#lib/dominio/ResumoMes.ts';
import { normalizar } from '#lib/dominio/texto.ts';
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
		// Linha em "revisar" conta como presente: ela existe, só está incompleta.
		const vistos = new Set(
			[...proximo.lancamentos.filter((l) => l.tipo === 'saida'), ...proximo.revisar].map((l) =>
				normalizar(l.descricao)
			)
		);
		const faltando: string[] = [];
		for (const { tipo, fixa, descricao } of atual.lancamentos) {
			const chave = normalizar(descricao);
			if (tipo !== 'saida' || !fixa || vistos.has(chave)) continue;
			vistos.add(chave);
			faltando.push(descricao);
		}
		return faltando;
	}
}
