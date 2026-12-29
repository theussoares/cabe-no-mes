<script lang="ts">
	import { untrack } from 'svelte';
	import { cubicIn } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { TransitionConfig } from 'svelte/transition';
	import Bola from '#lib/componentes/Bola.svelte';
	import LinhaLimite from '#lib/componentes/LinhaLimite.svelte';
	import type { MesResposta } from '#lib/contrato.ts';
	import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
	import { montarBolas, type BolaDoMes } from '#lib/pote/montarBolas.ts';
	import { SimulacaoPote } from '#lib/pote/SimulacaoPote.ts';

	interface Props {
		mes: MesResposta | null;
		carregando: boolean;
		tocada: string | null;
		aoTocar: (id: string) => void;
		aoVerLista: () => void;
	}
	let { mes, carregando, tocada, aoTocar, aoVerLista }: Props = $props();

	const RAIO_COM_TEXTO = 50;
	const DISTANCIA_DE_ARRASTO = 6;

	const bolas = $derived(mes ? montarBolas(mes.lancamentos) : []);
	const passou = $derived(mes ? !mes.resumo.fecha : false);
	const vazio = $derived(mes?.lancamentos.length === 0 && mes.revisar.length === 0);

	let largura = $state(0);
	let altura = $state(0);
	let linhaY = $state(SimulacaoPote.FOLGA);
	let comTexto = $state.raw<ReadonlySet<string>>(new Set());

	// Daqui para baixo nada é $state de propósito: muda 60 vezes por segundo e vai direto
	// para o `style` de cada bola, sem passar pelo Svelte.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- ninguém na tela lê este mapa
	const lugares = new Map<string, HTMLElement>();
	let simulacao: SimulacaoPote | null = null;
	let mesNoPote: string | null = null;
	let pagas = new Set<string>();
	let quadro = 0;
	let anterior = 0;
	let dedo: { ponteiro: number; x: number; y: number; id: string; arrastou: boolean } | null = null;
	let segurando = false;
	let pote: HTMLElement;

	const guardarLugar = (id: string) => (lugar: HTMLElement) => {
		lugares.set(id, lugar);
		return () => {
			if (lugares.get(id) === lugar) lugares.delete(id);
		};
	};

	$effect(() => {
		if (!largura || !altura) return;
		simulacao ??= new SimulacaoPote(largura, altura);
		simulacao.redimensionar(largura, altura);

		const itens = bolas.map(({ id, peso }) => ({ id, peso }));
		const capacidade = mes?.resumo.entradas ?? 0;
		const mesmoMes = mes !== null && mes.mes === mesNoPote;
		if (mesmoMes) simulacao.atualizar(itens, capacidade, passou);
		else simulacao.definir(itens, capacidade, passou);
		mesNoPote = mes?.mes ?? null;

		const pagasAgora = new Set(bolas.filter(estaPaga).map((b) => b.id));
		if (mesmoMes && !prefersReducedMotion.current) {
			for (const { id } of bolas) {
				if (pagasAgora.has(id) && !pagas.has(id)) simulacao.pular(id);
			}
		}
		pagas = pagasAgora;

		untrack(desenhar);
		animar();
	});

	$effect(() => () => cancelAnimationFrame(quadro));

	const estaPaga = (b: BolaDoMes) => 'lancamento' in b && b.lancamento.pago;

	function animar() {
		if (!simulacao || quadro) return;
		if (prefersReducedMotion.current) {
			simulacao.assentar();
			untrack(desenhar);
		} else if (!simulacao.parada) {
			anterior = performance.now();
			quadro = requestAnimationFrame(rodar);
		}
	}

	function rodar(agora: number) {
		if (!simulacao) return;
		simulacao.avancar(Math.max(0.001, (agora - anterior) / 1000));
		anterior = agora;
		desenhar();
		quadro = simulacao.parada ? 0 : requestAnimationFrame(rodar);
	}

	function desenhar() {
		if (!simulacao) return;
		for (const { id, x, y, r, giro } of simulacao.bolas) {
			const estilo = lugares.get(id)?.style;
			if (!estilo) continue;
			estilo.transform = `translate(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px)`;
			estilo.setProperty('--r', `${r.toFixed(2)}px`);
			estilo.setProperty('--giro', `${giro.toFixed(1)}deg`);
		}
		linhaY = simulacao.linhaY;
		const grandes = simulacao.bolas.filter((b) => b.r > RAIO_COM_TEXTO);
		if (grandes.length !== comTexto.size || grandes.some((b) => !comTexto.has(b.id))) {
			comTexto = new Set(grandes.map((b) => b.id));
		}
	}

	function tocar(bola: BolaDoMes) {
		if (bola.id !== 'mais') aoTocar(bola.id);
		else if (!dedo?.arrastou) aoVerLista();
	}

	function noPote(e: PointerEvent): [number, number] {
		const { left, top } = pote.getBoundingClientRect();
		return [e.clientX - left, e.clientY - top];
	}

	function pegar(e: PointerEvent, id: string) {
		if (prefersReducedMotion.current || segurando || e.button !== 0) return;
		segurando = true;
		dedo = { ponteiro: e.pointerId, x: e.clientX, y: e.clientY, id, arrastou: false };
		simulacao?.segurar(id, ...noPote(e));
		animar();
	}

	function arrastar(e: PointerEvent) {
		if (!segurando || dedo?.ponteiro !== e.pointerId) return;
		if (
			!dedo.arrastou &&
			Math.hypot(e.clientX - dedo.x, e.clientY - dedo.y) > DISTANCIA_DE_ARRASTO
		) {
			dedo.arrastou = true;
			if (dedo.id !== 'mais') aoTocar(dedo.id);
		}
		simulacao?.mover(...noPote(e));
	}

	function largar(e: PointerEvent) {
		if (!segurando || dedo?.ponteiro !== e.pointerId) return;
		segurando = false;
		simulacao?.soltar();
		animar();
		// O clique do mouse vem logo depois; sem clique, o arrasto não pode travar o próximo toque.
		const solto = dedo;
		setTimeout(() => {
			if (dedo === solto) dedo = null;
		});
	}

	const cair: (lugar: Element) => TransitionConfig = () => ({
		duration: prefersReducedMotion.current ? 0 : 420,
		easing: cubicIn,
		css: (t) => `translate: 0 ${(1 - t) * 900}px`
	});
</script>

<!-- O dedo pode sair de cima da bola enquanto arrasta, por isso quem escuta é a janela. -->
<svelte:window onpointermove={arrastar} onpointerup={largar} onpointercancel={largar} />

<div class="pote" bind:this={pote} bind:clientWidth={largura} bind:clientHeight={altura}>
	{#if mes && !vazio}
		<LinhaLimite y={linhaY} {passou} />
	{/if}

	{#each bolas as bola (bola.id)}
		<div
			class={['lugar', { frente: tocada === bola.id }]}
			{@attach guardarLugar(bola.id)}
			role="presentation"
			onpointerdown={(e) => pegar(e, bola.id)}
			out:cair
		>
			<Bola
				{bola}
				comTexto={comTexto.has(bola.id)}
				tocada={tocada === bola.id}
				aoTocar={() => tocar(bola)}
			/>
		</div>
	{/each}

	{#if vazio && mes}
		<div class="recado">
			<b>Nenhuma conta em {MesReferencia.de(mes.mes).nome.toLowerCase()}</b>
			<p>Mande a primeira para a Zapia no WhatsApp</p>
		</div>
	{:else if carregando && !mes}
		<div class="recado" role="status">
			<b>Buscando no Notion</b>
		</div>
		<div class="espera" aria-hidden="true">
			<i></i><i></i><i></i><i></i><i></i><i></i>
		</div>
	{/if}
</div>

<style>
	.pote {
		position: relative;
		width: 100%;
		height: 100%;
		user-select: none;
		-webkit-user-select: none;
	}
	.lugar {
		position: absolute;
		left: 0;
		top: 0;
		will-change: transform;
	}
	.frente,
	.lugar:focus-within {
		z-index: 2;
	}
	.recado {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 6px;
		padding: 80px 22px 22px;
		text-align: center;
	}
	.recado b {
		font-size: 29px;
		font-weight: 700;
		letter-spacing: -0.02em;
		line-height: 1.1;
		text-wrap: balance;
	}
	.recado p {
		color: var(--soft);
	}
	.espera i {
		position: absolute;
		width: var(--d);
		aspect-ratio: 1;
		border: 2.5px solid var(--line);
		border-radius: 50%;
		opacity: 0.55;
		animation: flutuar 2.6s ease-in-out infinite alternate;
	}
	.espera i:nth-child(1) {
		--d: 92px;
		left: 6%;
		bottom: 6%;
	}
	.espera i:nth-child(2) {
		--d: 56px;
		left: 34%;
		bottom: 14%;
		animation-delay: -0.6s;
	}
	.espera i:nth-child(3) {
		--d: 120px;
		right: 7%;
		bottom: 5%;
		animation-delay: -1.3s;
	}
	.espera i:nth-child(4) {
		--d: 40px;
		left: 12%;
		top: 24%;
		animation-delay: -1.9s;
	}
	.espera i:nth-child(5) {
		--d: 68px;
		right: 12%;
		top: 20%;
		animation-delay: -0.9s;
	}
	.espera i:nth-child(6) {
		--d: 34px;
		left: 52%;
		top: 29%;
		animation-delay: -2.2s;
	}
	@keyframes flutuar {
		from {
			translate: 0 -9px;
		}
		to {
			translate: 0 9px;
		}
	}
</style>
