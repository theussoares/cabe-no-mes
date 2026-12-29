<script lang="ts">
	interface Props {
		meses: { texto: string; nome: string }[];
		aberto: string;
		aoTrocar: (mes: string) => void;
	}
	let { meses, aberto, aoTrocar }: Props = $props();
</script>

<div class="meses" role="group" aria-label="Mês">
	{#each meses as { texto, nome } (texto)}
		<button type="button" aria-pressed={texto === aberto} onclick={() => aoTrocar(texto)}>
			{nome}
		</button>
	{/each}
</div>

<style>
	.meses {
		display: flex;
		align-items: baseline;
		gap: 16px;
	}
	button {
		min-height: 44px;
		font-weight: 600;
		color: var(--soft);
	}
	[aria-pressed='true'] {
		font-size: 32px;
		font-weight: 800;
		letter-spacing: -0.03em;
		color: var(--ink);
	}
	/* "Fevereiro", "Setembro" e vizinhos não cabem lado a lado em telas de 320 px. */
	@media (max-width: 359px) {
		.meses {
			gap: 12px;
		}
		button {
			font-size: 14px;
		}
		[aria-pressed='true'] {
			font-size: 29px;
		}
	}
</style>
