<script lang="ts">
	import { resolve } from '$app/paths';
	import Botao from '#lib/componentes/Botao.svelte';
	import type { Falha } from '#lib/tela/CarregadorMes.svelte.ts';

	interface Props {
		falha: Falha;
		carregando: boolean;
		aoTentar: () => void;
	}
	let { falha, carregando, aoTentar }: Props = $props();

	const TITULOS: Record<Falha, string> = {
		'sem-internet': 'Sem internet',
		'entrada-expirada': 'Sua entrada expirou',
		notion: 'O Notion não respondeu',
		configuracao: 'Falta ajustar a conexão com o Notion'
	};
</script>

<div class="erro" role="alert">
	<p>{TITULOS[falha]}</p>
	{#if falha === 'configuracao'}
		<a href={resolve('/conferir')}>Ver o que falta</a>
	{:else}
		<Botao {carregando} onclick={aoTentar}>
			{falha === 'entrada-expirada' ? 'Entrar de novo' : 'Tentar de novo'}
		</Botao>
	{/if}
</div>

<style>
	.erro {
		--botao: var(--ink);
		--no-botao: var(--bg);
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 18px;
		padding: 22px;
		text-align: center;
	}
	p {
		font-size: 29px;
		font-weight: 700;
		letter-spacing: -0.02em;
		line-height: 1.1;
		text-wrap: balance;
	}
	a {
		display: grid;
		place-items: center;
		min-height: 52px;
		padding: 0 20px;
		border-radius: 26px;
		background: var(--botao);
		color: var(--no-botao);
		font-weight: 700;
		text-decoration: none;
	}
</style>
