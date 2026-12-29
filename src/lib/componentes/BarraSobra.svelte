<script lang="ts">
	import Botao from '#lib/componentes/Botao.svelte';
	import type { ResumoDTO } from '#lib/contrato.ts';
	import type { SituacaoMes } from '#lib/dominio/MesReferencia.ts';
	import { reais } from '#lib/visual/formato.ts';

	interface Props {
		resumo: ResumoDTO | null;
		situacao: SituacaoMes;
		aoVerContas: () => void;
	}
	let { resumo, situacao, aoVerContas }: Props = $props();

	const passou = $derived(resumo ? !resumo.fecha : false);
	const texto = $derived(
		situacao === 'passado' ? (passou ? 'Faltou' : 'Sobrou') : passou ? 'Vai faltar' : 'Deve sobrar'
	);
</script>

<div class={['barra', { passou }]}>
	<p>
		<span>{texto}</span>
		<strong>{resumo ? reais(Math.abs(resumo.sobra)) : 'R$ …'}</strong>
	</p>
	<Botao desativado={!resumo} onclick={aoVerContas}>Ver contas</Botao>
</div>

<style>
	.barra {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 114px;
		padding: 0 22px max(8px, env(safe-area-inset-bottom));
		background: var(--bar);
		color: var(--on-bar);
		transition: background-color 0.3s;
	}
	.barra :global(:focus-visible) {
		outline-color: currentColor;
	}
	span {
		color: var(--on-bar-soft);
	}
	strong {
		display: block;
		font-size: 48px;
		font-weight: 800;
		letter-spacing: -0.035em;
		line-height: 1;
		white-space: nowrap;
	}
	.passou {
		--botao: var(--btn-alerta);
		--no-botao: var(--on-btn-alerta);
		background: var(--alerta);
		color: var(--on-alerta);
	}
	.passou span {
		color: var(--on-alerta-soft);
	}
	@media (max-width: 359px) {
		strong {
			font-size: 32px;
		}
	}
	@media (max-height: 700px) {
		.barra {
			min-height: 96px;
		}
	}
</style>
