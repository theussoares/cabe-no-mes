import type { MesResposta } from '#lib/contrato.ts';
import { hojeEmSaoPaulo } from '#lib/dominio/datas.ts';
import { MesReferencia, type SituacaoMes } from '#lib/dominio/MesReferencia.ts';
import { FalhaDeBusca, pedir, type Falha } from '#lib/tela/pedir.ts';

/**
 * O que a tela sabe dos três meses. Os números ficam só na memória, enquanto o app está aberto.
 * Crie um por tela, dentro do componente: num módulo, o servidor dividiria o mesmo entre pessoas.
 */
export class CarregadorMes {
	readonly #buscar?: typeof fetch;
	readonly #agora: () => Date;

	#hoje: string = $state('');
	#aberto: string = $state('');
	#carregando = $state(false);
	#falha: Falha | null = $state(null);
	// `raw`: a resposta é trocada inteira, nunca alterada por dentro.
	#vistos: Readonly<Record<string, MesResposta>> = $state.raw({});
	#pedido = 0;

	readonly #atual = $derived(MesReferencia.doDia(this.#hoje));
	readonly meses = $derived(
		[this.#atual.anterior, this.#atual, this.#atual.proximo].map(({ texto, nome }) => ({
			texto,
			nome
		}))
	);
	readonly dados = $derived(this.#vistos[this.#aberto] ?? null);
	readonly situacao: SituacaoMes = $derived(MesReferencia.de(this.#aberto).situacao(this.#hoje));

	constructor({
		buscar,
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- só lê a hora, não guarda
		agora = () => new Date()
	}: { buscar?: typeof fetch; agora?: () => Date } = {}) {
		this.#buscar = buscar;
		this.#agora = agora;
		this.#hoje = hojeEmSaoPaulo(agora());
		this.#aberto = this.#atual.texto;
	}

	get aberto(): string {
		return this.#aberto;
	}

	get carregando(): boolean {
		return this.#carregando;
	}

	get falha(): Falha | null {
		return this.#falha;
	}

	async abrir(mes: string): Promise<void> {
		this.#aberto = mes;
		this.#falha = null;
		await this.atualizar();
	}

	/** Busca de novo o mês aberto, sem tirar os números da tela. */
	async atualizar(): Promise<void> {
		const mes = this.#aberto;
		const pedido = ++this.#pedido;
		this.#carregando = true;
		let falha: Falha | null = null;
		try {
			const dados = await pedir<MesResposta>(`/api/meses/${mes}`, this.#buscar);
			if (pedido === this.#pedido) this.#vistos = { ...this.#vistos, [mes]: dados };
		} catch (erro) {
			falha = erro instanceof FalhaDeBusca ? erro.falha : 'notion';
		}
		// Só o pedido mais recente decide o que aparece.
		if (pedido !== this.#pedido) return;
		this.#falha = falha;
		this.#carregando = false;
	}

	/** O app voltou para a frente: pode ter passado um minuto ou um mês. */
	async voltar(): Promise<void> {
		const hoje = hojeEmSaoPaulo(this.#agora());
		if (hoje.slice(0, 7) !== this.#atual.texto) {
			const viaOAtual = this.#aberto === this.#atual.texto;
			this.#hoje = hoje;
			this.#vistos = {};
			const disponivel = this.meses.some((m) => m.texto === this.#aberto);
			if (viaOAtual || !disponivel) return this.abrir(this.#atual.texto);
		}
		this.#hoje = hoje;
		await this.atualizar();
	}
}
