<script lang="ts">
	import type { ResumoDTO } from '#lib/contrato.ts';
	import type { SituacaoMes } from '#lib/dominio/MesReferencia.ts';
	import { reais } from '#lib/visual/formato.ts';

	interface Props {
		resumo: ResumoDTO | null;
		situacao: SituacaoMes;
	}
	let { resumo, situacao }: Props = $props();

	const passado = $derived(situacao === 'passado');

	function falta(centavos: number, total: number, pendente: string, feito: string): string {
		if (centavos > 0) return `${reais(centavos)} ${pendente}`;
		return total > 0 ? feito : '';
	}
</script>

<div class="totais">
	<p>
		Entradas
		<b>{resumo ? reais(resumo.entradas) : 'R$ …'}</b>
		<small>
			{resumo
				? falta(
						resumo.aReceber,
						resumo.entradas,
						passado ? 'não recebido' : 'a receber',
						'tudo recebido'
					)
				: ''}
		</small>
	</p>
	<p>
		Despesas
		<b>{resumo ? reais(resumo.despesas) : 'R$ …'}</b>
		<small>
			{resumo
				? falta(resumo.aPagar, resumo.despesas, passado ? 'em aberto' : 'a pagar', 'tudo pago')
				: ''}
		</small>
	</p>
</div>

<style>
	.totais {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
	}
	b {
		display: block;
		font-size: 29px;
		font-weight: 700;
		letter-spacing: -0.02em;
		line-height: 1.15;
		white-space: nowrap;
	}
	small {
		display: block;
		min-height: 1.35em;
		font-size: 14px;
		color: var(--soft);
	}
</style>
