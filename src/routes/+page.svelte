<script lang="ts">
	import { onMount, type ComponentProps } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Abertura from '#lib/componentes/Abertura.svelte';
	import Aviso from '#lib/componentes/Aviso.svelte';
	import BarraSobra from '#lib/componentes/BarraSobra.svelte';
	import EstadoErro from '#lib/componentes/EstadoErro.svelte';
	import Meses from '#lib/componentes/Meses.svelte';
	import PainelContas from '#lib/componentes/PainelContas.svelte';
	import Pote from '#lib/componentes/Pote.svelte';
	import Totais from '#lib/componentes/Totais.svelte';
	import { CarregadorMes } from '#lib/tela/CarregadorMes.svelte.ts';
	import { desde } from '#lib/visual/formato.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const carregador = new CarregadorMes();
	let entrou = $state(false);
	let tocada: string | null = $state(null);
	let listaAberta = $state(false);
	let tela: HTMLElement;
	let relogio: ReturnType<typeof setTimeout> | undefined;

	/** Quanto tempo a conta tocada ocupa o lugar do aviso. */
	const TEMPO_DA_CONTA = 8000;

	const abertura = $derived(data.demo && !entrou);
	const mes = $derived(carregador.dados);
	const nomeMes = $derived(carregador.meses.find((m) => m.texto === carregador.aberto)?.nome ?? '');
	// Se a conta tocada sumir do Notion, o aviso volta sozinho ao que estava.
	const contaTocada = $derived(mes?.lancamentos.find((l) => l.id === tocada));

	const aviso: ComponentProps<typeof Aviso> | null = $derived.by(() => {
		if (!mes) return null;
		if (contaTocada) return { tipo: 'conta', conta: contaTocada };
		if (carregador.falha) {
			const hora = desde(mes.buscadoEm);
			if (carregador.falha === 'entrada-expirada') {
				return { tipo: 'entrada', hora, acao: 'Entrar de novo', aoVer: resolver };
			}
			const acao = carregador.falha === 'configuracao' ? 'Ver' : 'Tentar';
			return { tipo: 'velho', hora, acao, aoVer: resolver };
		}
		if (mes.revisar.length > 0) {
			return { tipo: 'revisar', quantidade: mes.revisar.length, aoVer: abrirLista };
		}
		if (mes.fixasFaltando.length > 0) {
			return { tipo: 'fixas', quantidade: mes.fixasFaltando.length, nomeMes, aoVer: abrirLista };
		}
		return mes.lancamentos.some((l) => l.tipo === 'saida') ? { tipo: 'legenda' } : null;
	});

	onMount(() => {
		void carregador.atualizar();
		return () => clearTimeout(relogio);
	});

	/** Mostra a conta por alguns segundos: ela ocupa o lugar dos alertas. */
	function tocar(id: string | null) {
		clearTimeout(relogio);
		tocada = id;
		if (id) relogio = setTimeout(() => (tocada = null), TEMPO_DA_CONTA);
	}

	function voltar() {
		tocar(null);
		void carregador.voltar();
	}

	function trocar(texto: string) {
		tocar(null);
		if (texto !== carregador.aberto) void carregador.abrir(texto);
	}

	function abrirLista() {
		listaAberta = true;
	}

	function resolver() {
		if (carregador.falha === 'entrada-expirada') location.reload();
		else if (carregador.falha === 'configuracao') void goto(resolve('/conferir'));
		else void carregador.atualizar();
	}

	function entrar() {
		entrou = true;
		// O botão tocado some; sem isto, o teclado recomeçaria do início da página.
		tela.focus();
	}
</script>

<svelte:head>
	<title>{nomeMes}: seu mês cabe?</title>
	<meta name="description" content="Suas contas do mês, do Notion, em um pote de bolas." />
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') voltar();
	}}
/>
<svelte:window
	onpageshow={(e: PageTransitionEvent) => {
		if (e.persisted) voltar();
	}}
	ononline={voltar}
/>

<main class="tela" bind:this={tela} tabindex="-1">
	<header inert={abertura} class={{ escondido: abertura }}>
		<Meses meses={carregador.meses} aberto={carregador.aberto} aoTrocar={trocar} />
		<Totais resumo={mes?.resumo ?? null} situacao={carregador.situacao} />
	</header>

	<div class="meio">
		<Pote
			{mes}
			carregando={carregador.carregando && !carregador.falha}
			{tocada}
			aoTocar={tocar}
			aoVerLista={abrirLista}
		/>
		{#if aviso && !abertura}
			<div class="aviso"><Aviso {...aviso} /></div>
		{/if}
		{#if carregador.falha && !mes}
			<EstadoErro falha={carregador.falha} carregando={carregador.carregando} aoTentar={resolver} />
		{/if}
	</div>

	<div class="pe" inert={abertura}>
		<BarraSobra
			resumo={mes?.resumo ?? null}
			situacao={carregador.situacao}
			aoVerContas={abrirLista}
		/>
	</div>

	{#if abertura}
		<Abertura aoEntrar={entrar} />
	{/if}
</main>

{#if mes}
	<PainelContas {mes} {nomeMes} aberto={listaAberta} aoFechar={() => (listaAberta = false)} />
{/if}

<style>
	.tela {
		position: relative;
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 480px;
		height: 100dvh;
		min-height: 520px;
		margin: 0 auto;
		overflow: clip;
		background: var(--bg);
		outline: none;
	}
	header {
		position: relative;
		z-index: 2;
		flex: none;
		padding: max(22px, env(safe-area-inset-top)) 22px 0;
		transition: opacity 0.28s;
	}
	.escondido {
		opacity: 0;
	}
	.meio {
		position: relative;
		flex: 1;
		min-height: 0;
	}
	/* Fica na frente das bolas, mas só o botão dele recebe toque. */
	.aviso {
		position: absolute;
		z-index: 4;
		top: 12px;
		left: 22px;
		right: 22px;
		pointer-events: none;
	}
	.aviso :global(button) {
		pointer-events: auto;
	}
	.pe {
		position: relative;
		z-index: 5;
		flex: none;
	}
	/* Em tela grande, o app vira um cartão no meio da página. */
	@media (min-width: 640px) and (min-height: 600px) {
		:global(body) {
			background: color-mix(in oklab, var(--bg), var(--ink) 9%);
		}
		.tela {
			height: min(860px, 100dvh - 48px);
			margin: max(24px, (100dvh - 860px) / 2) auto 0;
			border-radius: 44px;
		}
	}
</style>
