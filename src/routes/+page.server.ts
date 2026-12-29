import { MODO } from '$app/env/private';
import type { PageServerLoad } from './$types';

// Nenhum número vai no HTML: a tela busca tudo depois, pela API.
export const load: PageServerLoad = () => ({ demo: MODO === 'demo' });
