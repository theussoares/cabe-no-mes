import { defineEnvVars } from '@sveltejs/kit/env';

// Vazio é aceito: o app abre e explica o que falta, em vez de cair.
const opcional = { schema: (valor: string | undefined) => valor ?? '' };

export const variables = defineEnvVars({
	MODO: opcional,
	NOTION_TOKEN: opcional,
	NOTION_DATA_SOURCE_ID: opcional,
	NOTION_CONFIG: opcional,
	ACCESS_DOMINIO: opcional,
	ACCESS_AUD: opcional
});
