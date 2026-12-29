<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		carregando?: boolean;
		desativado?: boolean;
		onclick: () => void;
		children: Snippet;
	}
	let { carregando = false, desativado = false, onclick, children }: Props = $props();
</script>

<!-- Carregando não usa `disabled`: o foco do teclado se perderia no meio da espera. -->
<button
	type="button"
	disabled={desativado}
	aria-disabled={carregando || undefined}
	aria-busy={carregando || undefined}
	onclick={() => {
		if (!carregando) onclick();
	}}
>
	{@render children()}
</button>

<style>
	button {
		min-height: 52px;
		padding: 0 20px;
		border-radius: 26px;
		background: var(--botao, var(--btn));
		color: var(--no-botao, var(--on-btn));
		font-weight: 700;
		white-space: nowrap;
		transition:
			scale 0.15s,
			opacity 0.15s;
	}
	button:active {
		scale: 0.97;
	}
	button:disabled,
	button[aria-busy] {
		opacity: 0.55;
		cursor: default;
		scale: none;
	}
</style>
