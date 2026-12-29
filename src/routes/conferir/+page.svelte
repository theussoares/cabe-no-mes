<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Botao from '#lib/componentes/Botao.svelte';
	import EstadoErro from '#lib/componentes/EstadoErro.svelte';
	import type { ItemConferencia } from '#lib/contrato.ts';
	import { FalhaDeBusca, pedir, type Falha } from '#lib/tela/pedir.ts';

	let itens = $state.raw<ItemConferencia[] | null>(null);
	let falha: Falha | null = $state(null);
	let carregando = $state(false);

	const errados = $derived(itens?.filter((i) => !i.ok).length ?? 0);
	const titulo = $derived.by(() => {
		if (!itens) return 'Conferindo a ligação com o Notion';
		if (errados === 0) return 'Tudo certo';
		return errados === 1 ? 'Falta 1 ajuste' : `Faltam ${errados} ajustes`;
	});

	onMount(() => void conferir());

	async function conferir() {
		carregando = true;
		try {
			itens = await pedir<ItemConferencia[]>('/api/conferencia');
			falha = null;
		} catch (erro) {
			itens = null;
			falha = erro instanceof FalhaDeBusca ? erro.falha : 'notion';
		} finally {
			carregando = false;
		}
	}

	function desenho(ok: boolean, ausente = false) {
		if (ausente) return 'M7 12h10';
		return ok ? 'M5 12.5 10 17.5 19 7.5' : 'M12 5v9M12 18.5h.01';
	}

	function tentar() {
		if (falha === 'entrada-expirada') location.reload();
		else void conferir();
	}
</script>

<svelte:head>
	<title>Conferir a ligação com o Notion</title>
</svelte:head>

<main>
	{#if falha}
		<EstadoErro {falha} {carregando} aoTentar={tentar} />
	{:else}
		<h1 role="status">{titulo}</h1>
		{#if itens}
			<ul>
				{#each itens as { nome, ok, ausente, ajuda } (nome)}
					<li>
						<span class={['marca', { falta: !ok, ausente }]} aria-hidden="true">
							<svg viewBox="0 0 24 24">
								<path d={desenho(ok, ausente)} />
							</svg>
						</span>
						<span class="texto">
							<b>{nome}</b>
							<span class={['estado', { falta: !ok }]}>
								{ausente ? 'opcional, não encontrada' : ok ? 'certo' : 'falta ajustar'}
							</span>
							{#if ajuda}<p>{ajuda}</p>{/if}
						</span>
					</li>
				{/each}
			</ul>
			<div class="acoes">
				{#if errados > 0}
					<Botao {carregando} onclick={tentar}>Conferir de novo</Botao>
				{/if}
				<a href={resolve('/')}>Abrir o mês</a>
			</div>
		{/if}
	{/if}
</main>

<style>
	main {
		--botao: var(--ink);
		--no-botao: var(--bg);
		position: relative;
		max-width: 560px;
		min-height: 100dvh;
		margin: 0 auto;
		padding: max(28px, env(safe-area-inset-top)) 22px max(28px, env(safe-area-inset-bottom));
	}
	h1 {
		font-size: 32px;
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.1;
		text-wrap: balance;
	}
	ul {
		margin: 22px 0;
	}
	li {
		display: grid;
		grid-template-columns: 32px minmax(0, 1fr);
		gap: 12px;
		padding: 14px 0;
		border-bottom: 1px solid var(--rule);
	}
	.marca {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: var(--ink);
		color: var(--bg);
	}
	.marca.falta {
		background: var(--alerta);
		color: var(--on-alerta);
	}
	.marca.ausente {
		background: var(--pill);
		color: var(--ink);
	}
	svg {
		width: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.texto {
		align-self: center;
		overflow-wrap: anywhere;
	}
	b {
		font-weight: 700;
	}
	.estado {
		margin-left: 6px;
		color: var(--soft);
	}
	.estado.falta {
		color: var(--bad);
		font-weight: 600;
	}
	p {
		margin-top: 4px;
		line-height: 1.4;
	}
	.acoes {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 22px;
	}
	a {
		display: inline-grid;
		place-items: center;
		min-height: 48px;
		font-weight: 700;
		color: inherit;
		text-underline-offset: 4px;
	}
</style>
