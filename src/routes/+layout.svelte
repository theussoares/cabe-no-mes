<script lang="ts">
	import '@fontsource-variable/gabarito';
	import '#lib/visual/cores.css';
	import '#lib/visual/base.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
