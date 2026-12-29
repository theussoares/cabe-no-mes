<script lang="ts">
	import type { LancamentoDTO } from '#lib/contrato.ts';
	import { reaisCompleto, situacaoTexto } from '#lib/visual/formato.ts';

	interface Props {
		tipo: 'legenda' | 'conta' | 'revisar' | 'fixas' | 'velho' | 'entrada';
		conta?: LancamentoDTO;
		quantidade?: number;
		nomeMes?: string;
		hora?: string;
		/** Texto do botão. */
		acao?: string;
		aoVer?: () => void;
	}
	let {
		tipo,
		conta,
		quantidade = 0,
		nomeMes = '',
		hora = '',
		acao = 'Ver',
		aoVer
	}: Props = $props();

	const mensagem = $derived.by(() => {
		if (tipo === 'velho') return `Sem atualizar desde ${hora}`;
		if (tipo === 'entrada') return `Sua entrada expirou. Números de ${hora}.`;
		const uma = quantidade === 1;
		if (tipo === 'revisar') return `${quantidade} ${uma ? 'conta' : 'contas'} fora do total.`;
		const contas = uma ? 'Falta 1 conta fixa' : `Faltam ${quantidade} contas fixas`;
		return `${contas} em ${nomeMes.toLowerCase()}.`;
	});
</script>

<div class="aviso" role="status">
	{#if tipo === 'legenda'}
		<span><i class="cheia"></i>paga</span>
		<span><i class="vazia"></i>prevista</span>
		<span class="apoio">toque ou arraste</span>
	{:else if tipo === 'conta' && conta}
		<span class="nome"><b>{conta.descricao}</b> {reaisCompleto(conta.centavos)}</span>
		<span class={['apoio', { alerta: conta.atrasado }]}>
			{situacaoTexto(conta)}, dia {conta.dia}
		</span>
	{:else}
		<span>{mensagem}</span>
		{#if aoVer}
			<button type="button" onclick={() => aoVer()}>{acao}</button>
		{/if}
	{/if}
</div>

<style>
	.aviso {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0 14px;
		min-height: 48px;
		padding: 4px 18px;
		border-radius: 24px;
		background: var(--pill);
		line-height: 1.2;
	}
	.nome {
		overflow-wrap: anywhere;
	}
	b {
		font-weight: 700;
	}
	.apoio {
		color: var(--soft);
	}
	.alerta {
		color: var(--bad);
		font-weight: 600;
	}
	i {
		display: inline-block;
		width: 15px;
		height: 15px;
		margin-right: 6px;
		border: 2.5px solid var(--borda-casa);
		border-radius: 50%;
		vertical-align: -2px;
	}
	.cheia {
		border-color: var(--casa);
		background: var(--casa);
	}
	button {
		min-width: 44px;
		min-height: 44px;
		margin: -2px 0;
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	@media (max-width: 359px) {
		.aviso {
			gap: 0 10px;
			padding: 4px 12px;
			font-size: 14px;
		}
	}
</style>
