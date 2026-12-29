import type { Handle } from '@sveltejs/kit/hooks';
import { criarGuarda, responderErro, SEM_CACHE } from '#lib/server/app.ts';
import { FonteError } from '#lib/server/erros.ts';

/** Toda página e toda chamada da API passam por aqui antes de qualquer outra coisa. */
export const handle: Handle = async ({ event, resolve }) => {
	if (await criarGuarda().autorizar(event.request)) return resolve(event);
	if (event.url.pathname.startsWith('/api/')) return responderErro(new FonteError('sem-acesso'));
	return new Response('Acesso não autorizado. Entre pelo Cloudflare Access.', {
		status: 403,
		headers: { ...SEM_CACHE, 'content-type': 'text/plain; charset=utf-8' }
	});
};
