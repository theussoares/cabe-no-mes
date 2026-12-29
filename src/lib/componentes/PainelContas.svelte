<script lang="ts">
	import Icone from '#lib/componentes/Icone.svelte';
	import ItemConta from '#lib/componentes/ItemConta.svelte';
	import type { LancamentoDTO, MesResposta } from '#lib/contrato.ts';
	import { reaisCompleto } from '#lib/visual/formato.ts';

	interface Props {
		mes: MesResposta;
		nomeMes: string;
		aberto: boolean;
		aoFechar: () => void;
	}
	let { mes, nomeMes, aberto, aoFechar }: Props = $props();

	const tituloFaltam = $derived(`Faltam em ${nomeMes.toLowerCase()}`);
	const saidas = $derived(mes.lancamentos.filter((l) => l.tipo === 'saida'));
	const secoes = $derived([
		{
			titulo: mes.situacao === 'passado' ? 'Em aberto' : 'Falta pagar',
			total: mes.resumo.aPagar,
			contas: saidas.filter((l) => !l.pago)
		},
		{ titulo: 'Já pagas', total: mes.resumo.pagas, contas: saidas.filter((l) => l.pago) },
		{
			titulo: 'Entradas',
			total: mes.resumo.entradas,
			contas: mes.lancamentos.filter((l) => l.tipo === 'entrada')
		}
	]);

	// `showModal` prende o foco, fecha com Esc e devolve o foco a quem abriu.
	function abrirOuFechar(painel: HTMLDialogElement) {
		if (aberto && !painel.open) painel.showModal();
		if (!aberto && painel.open) painel.close();
	}
</script>

{#snippet lista(titulo: string, total: number, contas: LancamentoDTO[])}
	<section aria-label={titulo}>
		<h2>{titulo} <span>{reaisCompleto(total)}</span></h2>
		<ul>
			{#each contas as conta (conta.id)}
				<ItemConta {conta} />
			{/each}
		</ul>
	</section>
{/snippet}

<dialog
	{@attach abrirOuFechar}
	aria-labelledby="titulo-painel"
	closedby="any"
	onclose={() => aoFechar()}
>
	<header>
		<h1 id="titulo-painel">Contas de {nomeMes.toLowerCase()}</h1>
		<button type="button" aria-label="Fechar" onclick={() => aoFechar()}>
			<span><Icone nome="mais" tamanho={28} /></span>
		</button>
	</header>
	<div class="rolagem">
		{#if mes.fixasFaltando.length > 0}
			<section aria-label={tituloFaltam}>
				<h2>{tituloFaltam}</h2>
				<p>Contas fixas do mês anterior que ainda não estão neste. Elas não entram na sobra.</p>
				<ul>
					{#each mes.fixasFaltando as nome (nome)}
						<li class="simples">{nome}</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if mes.revisar.length > 0}
			<section aria-label="A revisar">
				<h2>A revisar</h2>
				<p>Estas linhas ficaram fora do total. Acerte no Notion.</p>
				<ul>
					{#each mes.revisar as linha (linha.id)}
						<li class="simples">{linha.descricao} <small>{linha.motivo}</small></li>
					{/each}
				</ul>
			</section>
		{/if}
		{#each secoes as { titulo, total, contas } (titulo)}
			{#if contas.length > 0}
				{@render lista(titulo, total, contas)}
			{/if}
		{/each}
	</div>
</dialog>

<style>
	dialog {
		position: fixed;
		inset: 56px 0 0;
		width: min(100%, 480px);
		max-width: none;
		height: auto;
		max-height: none;
		margin: 0 auto;
		padding: 0;
		border: 0;
		border-radius: 30px 30px 0 0;
		background: var(--sheet);
		color: var(--ink);
		translate: 0 102%;
		transition:
			translate 0.4s cubic-bezier(0.2, 0.9, 0.25, 1),
			overlay 0.4s allow-discrete,
			display 0.4s allow-discrete;
	}
	/* O `display` só entra com o painel aberto; antes disso o navegador o esconde. */
	dialog[open] {
		display: flex;
		flex-direction: column;
		translate: 0 0;
	}
	@starting-style {
		dialog[open] {
			translate: 0 102%;
		}
	}
	dialog::backdrop {
		background: rgb(45 0 25 / 0.45);
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 14px 14px 6px 22px;
	}
	h1 {
		font-size: 29px;
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.1;
	}
	header button {
		flex: none;
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: 50%;
	}
	/* O "+" virado vira um "x". */
	header span {
		rotate: 45deg;
	}
	.rolagem {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 22px max(28px, env(safe-area-inset-bottom));
	}
	h2 {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 18px 0 4px;
		font-weight: 700;
	}
	h2 span {
		font-weight: 400;
		color: var(--soft);
	}
	p,
	small {
		font-size: 14px;
		color: var(--soft);
	}
	.simples {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		border-bottom: 1px solid var(--rule);
		overflow-wrap: anywhere;
	}
</style>
