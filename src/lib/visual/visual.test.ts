import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { conta } from '#lib/teste/conta.ts';
import { reais, reaisCompleto, rotulo, situacaoTexto } from '#lib/visual/formato.ts';

test('formata dinheiro com espaço comum', () => {
	expect(reais(143000)).toBe('R$ 1.430');
	expect(reais(143050)).toBe('R$ 1.431');
	expect(reaisCompleto(18050)).toBe('R$ 180,50');
});

test('menos de um real não vira zero', () => {
	expect(reais(30)).toBe('R$ 0,30');
	expect(reais(0)).toBe('R$ 0');
});

test.each([
	[{ pago: true, atrasado: false }, 'paga'],
	[{ atrasado: false }, 'a pagar'],
	[{ atrasado: true }, 'atrasada'],
	[{ tipo: 'entrada', pago: true, atrasado: false }, 'recebido'],
	[{ tipo: 'entrada', atrasado: false }, 'a receber'],
	[{ tipo: 'entrada', atrasado: true }, 'a receber, atrasada']
] as const)('situação de %o', (outros, texto) => {
	expect(situacaoTexto(conta(outros))).toBe(texto);
});

test('rótulo diz tudo o que a bola mostra', () => {
	expect(rotulo(conta())).toBe('Energia, R$ 180,00, atrasada, dia 12');
});

/* ---------- contraste ---------- */

const css = readFileSync('src/lib/visual/cores.css', 'utf8');
const [claro, escuro] = css.split('@media (prefers-color-scheme: dark)').map(variaveis);
const temas = { claro, escuro: { ...claro, ...escuro } };

function variaveis(bloco: string): Record<string, string> {
	return Object.fromEntries(
		[...bloco.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])
	);
}

type Cor = [number, number, number];

function cor(tema: Record<string, string>, nome: string): Cor {
	const valor = tema[nome];
	const outra = /^var\(--([\w-]+)\)$/.exec(valor);
	if (outra) return cor(tema, outra[1]);
	const hex = /^#([0-9a-f]{6})$/.exec(valor)?.[1];
	if (!hex) throw new Error(`cor ${nome} não encontrada: ${valor}`);
	return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Cor;
}

const luz = (c: Cor) =>
	c
		.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
		.reduce((soma, v, i) => soma + v * [0.2126, 0.7152, 0.0722][i], 0);

function contraste(a: Cor, b: Cor): number {
	const [maior, menor] = [luz(a), luz(b)].toSorted((x, y) => y - x);
	return (maior + 0.05) / (menor + 0.05);
}

const GRUPOS = ['casa', 'comida', 'banco', 'saude', 'rua', 'outro', 'renda', 'neutro'];
const TEXTOS = [
	['ink', 'bg'],
	['ink', 'pill'],
	['ink', 'sheet'],
	['ink', 'rule'],
	['soft', 'bg'],
	['soft', 'pill'],
	['soft', 'sheet'],
	['bad', 'pill'],
	['bad', 'sheet'],
	['on-bar', 'bar'],
	['on-bar-soft', 'bar'],
	['on-btn', 'btn'],
	['on-alerta', 'alerta'],
	['on-alerta-soft', 'alerta'],
	['on-btn-alerta', 'btn-alerta'],
	...GRUPOS.map((g) => [`em-${g}`, g])
];

describe.each(['claro', 'escuro'] as const)('tema %s', (nome) => {
	const tema = temas[nome];

	test.each(TEXTOS)('%s sobre %s dá para ler', (texto, fundo) => {
		expect(contraste(cor(tema, texto), cor(tema, fundo))).toBeGreaterThanOrEqual(4.5);
	});

	test.each(GRUPOS)('bola prevista de %s aparece no fundo e o texto dela dá para ler', (g) => {
		const fundo = cor(tema, 'bg');
		expect(contraste(cor(tema, `borda-${g}`), fundo)).toBeGreaterThanOrEqual(3);
		const tingido = cor(tema, g).map((v, i) => v * 0.17 + fundo[i] * 0.83) as Cor;
		expect(contraste(cor(tema, 'ink'), tingido)).toBeGreaterThanOrEqual(4.5);
	});
});
