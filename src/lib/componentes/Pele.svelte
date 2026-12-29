<script lang="ts">
	/** O desenho da bola, sem texto. Cores e raio vêm de `pintar()` e `--r`, no elemento de fora. */
	let { cheia }: { cheia: boolean } = $props();
</script>

<span class="pele prevista"></span>
<span class={['pele paga', { cheia }]}></span>

<style>
	.pele {
		position: absolute;
		inset: 0;
		border-radius: 50%;
	}
	.prevista {
		background:
			radial-gradient(
				circle at 30% 24%,
				rgb(255 255 255 / 0.85) 0 6%,
				rgb(255 255 255 / 0.28) 15%,
				transparent 34%
			),
			color-mix(in oklab, var(--c) 17%, transparent);
		box-shadow:
			inset 0 0 0 max(2.5px, calc(var(--r) * 0.045)) var(--borda-c),
			inset calc(var(--r) * -0.1) calc(var(--r) * -0.14) calc(var(--r) * 0.4)
				color-mix(in oklab, var(--c) 42%, transparent);
	}
	.paga {
		background:
			radial-gradient(
				circle at 30% 24%,
				rgb(255 255 255 / 0.72) 0 3%,
				rgb(255 255 255 / 0.22) 15%,
				transparent 36%
			),
			var(--c);
		box-shadow: inset calc(var(--r) * -0.12) calc(var(--r) * -0.18) calc(var(--r) * 0.5)
			rgb(45 0 25 / 0.38);
		/* Conta paga enche de baixo para cima. */
		clip-path: circle(0 at 50% 100%);
		transition: clip-path 0.7s cubic-bezier(0.3, 0.9, 0.3, 1);
	}
	.cheia {
		clip-path: circle(150% at 50% 100%);
	}
</style>
