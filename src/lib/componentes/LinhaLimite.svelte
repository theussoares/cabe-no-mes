<script lang="ts">
	let { y, passou }: { y: number; passou: boolean } = $props();
</script>

<div class={['linha', { passou }]} style:top="{y}px">
	<span>{passou ? 'passou do que você ganha' : 'até aqui cabe'}</span>
</div>

<style>
	.linha {
		position: absolute;
		left: 0;
		right: 0;
		border-top: 2px dashed var(--line);
		pointer-events: none;
	}
	span {
		position: absolute;
		right: 22px;
		bottom: 5px;
		font-size: 14px;
		color: var(--soft);
	}
	.passou {
		z-index: 3;
		border-color: var(--bad);
	}
	.passou span {
		bottom: -14px;
		padding: 3px 12px;
		border-radius: 14px;
		background: var(--pill);
		color: var(--bad);
		font-weight: 600;
	}
</style>
