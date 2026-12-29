<script lang="ts">
	import Icone from '#lib/componentes/Icone.svelte';
	import Pele from '#lib/componentes/Pele.svelte';
	import type { BolaDoMes } from '#lib/pote/montarBolas.ts';
	import { pintar, reais, rotulo } from '#lib/visual/formato.ts';

	interface Props {
		bola: BolaDoMes;
		/** Nome e valor só cabem nas bolas grandes. */
		comTexto: boolean;
		tocada: boolean;
		aoTocar: () => void;
	}
	let { bola, comTexto, tocada, aoTocar }: Props = $props();

	const conta = $derived('lancamento' in bola ? bola.lancamento : null);
	const quantidade = $derived('quantidade' in bola ? bola.quantidade : 0);
</script>

<!-- O raio (`--r`) e a posição vêm de fora: quem sabe disso é o pote. -->
<button
	type="button"
	class={['bola', { tocada, paga: conta?.pago }]}
	style={pintar(conta?.grupo ?? 'neutro')}
	aria-label={conta ? rotulo(conta) : `Mais ${quantidade} contas. Ver lista`}
	onclick={() => aoTocar()}
>
	<Pele cheia={conta?.pago ?? false} />
	<span class={['dentro', { comTexto }]}>
		{#if conta}
			<span class="icone"><Icone nome={conta.icone} /></span>
			{#if comTexto}
				<b>{conta.descricao}</b>
				<span class="valor">{reais(conta.centavos)}</span>
			{/if}
		{:else}
			<b>+{quantidade}</b>
		{/if}
	</span>
	{#if conta?.atrasado && !conta.pago}
		<span class="selo">!</span>
	{/if}
</button>

<style>
	.bola {
		position: relative;
		display: block;
		width: calc(var(--r) * 2);
		height: calc(var(--r) * 2);
		border-radius: 50%;
		cursor: grab;
		touch-action: none;
		outline-offset: 2px;
	}
	/* Bola pequena continua com 44 px de área de toque. */
	.bola::after {
		content: '';
		position: absolute;
		inset: min(0px, calc(var(--r) - 22px));
		border-radius: 50%;
	}
	.dentro {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		text-align: center;
		line-height: 1.1;
		color: var(--ink);
		rotate: var(--giro, 0deg);
		transition: color 0.4s;
	}
	.paga .dentro {
		color: var(--em-c);
	}
	.tocada .dentro {
		scale: 1.08;
	}
	.icone {
		width: calc(var(--r) * 1.02);
	}
	.comTexto .icone {
		width: calc(var(--r) * 0.62);
	}
	b {
		max-width: calc(var(--r) * 1.7);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 700;
		font-size: max(14px, calc(var(--r) * 0.27));
	}
	.comTexto b {
		margin-top: calc(var(--r) * 0.06);
	}
	.valor {
		font-weight: 500;
		font-size: max(14px, calc(var(--r) * 0.22));
	}
	/* Na bola pequena o selo encolhe e sai para a borda, sem tapar o ícone. */
	.selo {
		--lado: clamp(18px, calc(var(--r) * 0.6), 24px);
		position: absolute;
		right: min(8%, calc((var(--r) - 34px) * 0.35));
		top: min(4%, calc((var(--r) - 34px) * 0.35));
		display: grid;
		place-items: center;
		width: var(--lado);
		height: var(--lado);
		border-radius: 50%;
		background: var(--alerta);
		color: var(--on-alerta);
		font-weight: 800;
		font-size: calc(var(--lado) * 0.78);
	}
</style>
