import { fireEvent, render, screen } from '@testing-library/svelte';
import { expect, test, vi } from 'vitest';
import Pagina from './+page.svelte';

const responder = (r: () => Response) => vi.stubGlobal('fetch', async () => r());

test('mostra o que está certo e o que falta', async () => {
	responder(() =>
		Response.json([
			{ nome: 'Configuração', ok: true },
			{ nome: 'Chave do Notion', ok: false, ajuda: 'Copie a chave de novo.' }
		])
	);
	render(Pagina);
	expect(await screen.findByText('Falta 1 ajuste')).toBeVisible();
	const itens = screen.getAllByRole('listitem');
	expect(itens[0]).toHaveTextContent(/Configuração\s*certo/);
	expect(itens[1]).toHaveTextContent(/Chave do Notion\s*falta ajustar/);
	expect(itens[1]).toHaveTextContent('Copie a chave de novo.');
});

test('tudo certo leva ao mês', async () => {
	responder(() => Response.json([{ nome: 'Configuração', ok: true }]));
	render(Pagina);
	expect(await screen.findByText('Tudo certo')).toBeVisible();
	expect(screen.getByRole('link', { name: 'Abrir o mês' })).toHaveAttribute('href', '/');
});

test('entrada vencida', async () => {
	responder(() => Response.json({ erro: 'sem-acesso' }, { status: 403 }));
	render(Pagina);
	expect(await screen.findByText('Sua entrada expirou')).toBeVisible();
});

test('sem internet, dá para tentar de novo', async () => {
	vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('x')));
	render(Pagina);
	expect(await screen.findByText('Sem internet')).toBeVisible();
	responder(() => Response.json([{ nome: 'Configuração', ok: true }]));
	await fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
	expect(await screen.findByText('Tudo certo')).toBeVisible();
});

test('coluna opcional ausente não aparece como certa', async () => {
	responder(() =>
		Response.json([{ nome: 'Coluna Conta fixa', ok: true, ausente: true, ajuda: 'Sem ela…' }])
	);
	render(Pagina);
	expect(await screen.findByText('Tudo certo')).toBeVisible();
	expect(screen.getByRole('listitem')).toHaveTextContent(
		/Coluna Conta fixa\s*opcional, não encontrada\s*Sem ela…/
	);
});
