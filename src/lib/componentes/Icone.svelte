<script lang="ts">
	import type { NomeIcone } from '#lib/contrato.ts';
	import { ICONES } from '#lib/visual/icones.ts';

	interface Props {
		nome: NomeIcone;
		/** Em pixels. Sem ele, o ícone ocupa a largura que o CSS de fora der. */
		tamanho?: number;
	}
	let { nome, tamanho }: Props = $props();
</script>

<svg
	width={tamanho ?? '100%'}
	height={tamanho}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2.2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={ICONES[nome]} />
</svg>
