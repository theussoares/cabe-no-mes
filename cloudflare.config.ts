import { bindings, defineConfig } from 'cf/config';

const segredos = [
	'NOTION_TOKEN',
	'NOTION_DATA_SOURCE_ID',
	'NOTION_CONFIG',
	'ACCESS_DOMINIO',
	'ACCESS_AUD'
];

export default defineConfig(({ mode }) => ({
	worker: {
		name: mode === 'demo' ? 'cabe-no-mes-demo' : 'cabe-no-mes',
		compatibilityDate: '2026-12-01',
		env:
			mode === 'demo'
				? { MODO: bindings.text('demo') }
				: {
						MODO: bindings.text('notion'),
						...Object.fromEntries(segredos.map((s) => [s, bindings.secret()]))
					}
	}
}));
