import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

interface Manifesto {
	icons: { src: string; sizes: string; type: string; purpose?: string }[];
}
const manifesto = JSON.parse(readFileSync('static/manifest.webmanifest', 'utf8')) as Manifesto;
const html = readFileSync('src/app.html', 'utf8');

/** Largura e altura ficam no começo de todo PNG. */
function tamanho(arquivo: string): string {
	const png = readFileSync(arquivo);
	return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

test('manifesto instalável', () => {
	expect(manifesto).toMatchObject({
		name: 'Cabe no mês',
		short_name: 'Cabe no mês',
		lang: 'pt-BR',
		display: 'standalone',
		start_url: '/',
		background_color: '#ffc9dd',
		theme_color: '#ffc9dd'
	});
	expect(manifesto.icons.map((i) => [i.sizes, i.purpose ?? 'any'])).toEqual([
		['192x192', 'any'],
		['512x512', 'any'],
		['512x512', 'maskable']
	]);
});

test('cada ícone existe e tem o tamanho que diz', () => {
	for (const { src, sizes } of manifesto.icons) expect(tamanho(`static${src}`)).toBe(sizes);
	expect(tamanho('static/apple-touch-icon.png')).toBe('180x180');
	expect(existsSync('static/icone.svg')).toBe(true);
});

test('a página pede o manifesto com o login, senão o Access barra', () => {
	expect(html).toMatch(/<link\s+rel="manifest"[^>]*crossorigin="use-credentials"/);
	expect(html).toContain('href="%sveltekit.assets%/apple-touch-icon.png"');
});

test('a barra do sistema acompanha claro e escuro', () => {
	expect(html).toMatch(/theme-color"[^>]*#ffc9dd[^>]*light/);
	expect(html).toMatch(/theme-color"[^>]*#2b0619[^>]*dark/);
});
