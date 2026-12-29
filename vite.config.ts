import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';

// Tudo que não é tela é testado fora do navegador, como roda de verdade.
const SERVIDOR = [
	'src/lib/{server,dominio,pote,visual}/**/*.test.ts',
	'src/routes/api/**/*.test.ts'
];

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Runes em todo o projeto, menos nas bibliotecas.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		})
	],
	test: {
		projects: [
			{
				extends: true,
				test: { name: 'servidor', environment: 'node', include: SERVIDOR }
			},
			{
				extends: true,
				plugins: [svelteTesting()],
				test: {
					name: 'tela',
					environment: 'jsdom',
					setupFiles: 'src/lib/teste/preparar.ts',
					include: ['src/**/*.test.ts'],
					exclude: SERVIDOR
				}
			}
		]
	}
});
