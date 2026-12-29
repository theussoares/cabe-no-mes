<script lang="ts">
	import Icone from '#lib/componentes/Icone.svelte';
	import Pele from '#lib/componentes/Pele.svelte';
	import type { LancamentoDTO } from '#lib/contrato.ts';
	import { pintar, reaisCompleto, situacaoTexto } from '#lib/visual/formato.ts';

	let { conta }: { conta: LancamentoDTO } = $props();

	const detalhes = $derived(
		[`dia ${conta.dia}`, conta.fixa && 'fixa', conta.reservado && 'já separado']
			.filter(Boolean)
			.join(', ')
	);
</script>

<li>
	<span
		class={['ponto', { pago: conta.pago }]}
		style={pintar(conta.tipo === 'entrada' ? 'renda' : conta.grupo)}
	>
		<Pele cheia={conta.pago} />
		<span class="icone"><Icone nome={conta.icone} tamanho={22} /></span>
	</span>
	<span class="texto">
		{conta.descricao}
		<small>
			<span class={{ alerta: conta.atrasado }}>{situacaoTexto(conta)}</span>, {detalhes}
		</small>
	</span>
	<b>{reaisCompleto(conta.centavos)}</b>
</li>

<style>
	li {
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr) auto;
		gap: 12px;
		align-items: center;
		min-height: 66px;
		padding: 8px 0;
		border-bottom: 1px solid var(--rule);
	}
	.ponto {
		--r: 22px;
		position: relative;
		width: 44px;
		height: 44px;
	}
	.icone {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--ink);
	}
	.pago .icone {
		color: var(--em-c);
	}
	.texto {
		overflow-wrap: anywhere;
	}
	small {
		display: block;
		font-size: 14px;
		color: var(--soft);
	}
	.alerta {
		color: var(--bad);
		font-weight: 600;
	}
	b {
		font-weight: 600;
		white-space: nowrap;
	}
</style>
