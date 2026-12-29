<script lang="ts">
	import '@fontsource-variable/gabarito';
	import '#lib/visual/cores.css';
	import '#lib/visual/base.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
