<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';

	let { aoEntrar }: { aoEntrar: () => void } = $props();

	const duration = $derived(prefersReducedMotion.current ? 0 : 280);
</script>

<!-- Cobre o topo e a barra; as bolas continuam caindo no meio. -->
<div class="topo" out:fly={{ y: -26, duration }}>
	<h1>Seu mês cabe no seu salário?</h1>
	<p>Cada conta é uma bola. Quanto mais cara, maior.</p>
</div>
<div class="base" out:fly={{ y: 26, duration }}>
	<button type="button" onclick={() => aoEntrar()}>Testar com dados de exemplo</button>
</div>

<style>
	div {
		position: absolute;
		left: 0;
		right: 0;
		z-index: 6;
		padding: 0 22px;
	}
	.topo {
		top: 0;
		padding-top: max(22px, env(safe-area-inset-top));
	}
	h1 {
		font-size: 48px;
		font-weight: 800;
		line-height: 0.98;
		letter-spacing: -0.03em;
		text-wrap: balance;
	}
	p {
		margin-top: 12px;
		line-height: 1.25;
		text-wrap: balance;
		color: var(--soft);
	}
	.base {
		bottom: 0;
		display: flex;
		align-items: center;
		min-height: 114px;
		padding-bottom: max(8px, env(safe-area-inset-bottom));
		background: var(--bar);
	}
	button {
		flex: 1;
		min-height: 62px;
		border-radius: 31px;
		background: var(--btn);
		color: var(--on-btn);
		font-weight: 700;
		transition: scale 0.15s;
	}
	button:active {
		scale: 0.97;
	}
	button:focus-visible {
		outline-color: var(--on-bar);
	}
	@media (max-width: 359px), (max-height: 700px) {
		h1 {
			font-size: 32px;
		}
	}
	@media (max-height: 700px) {
		.base {
			min-height: 96px;
		}
	}
</style>
