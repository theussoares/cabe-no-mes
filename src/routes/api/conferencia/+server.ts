import { json } from '@sveltejs/kit';
import { conferirLigacao, SEM_CACHE } from '#lib/server/app.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () =>
	json(await conferirLigacao(), { headers: SEM_CACHE });
