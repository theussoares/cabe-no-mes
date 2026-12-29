import { expect, test } from 'vitest';
import { SimulacaoPote, type ItemPote } from '#lib/pote/SimulacaoPote.ts';

const QUADRO = 1 / 60;
const contas = (n: number): ItemPote[] =>
	Array.from({ length: n }, (_, i) => ({ id: String(i), peso: 20 + ((i * 7919) % 900) }));
const somar = (itens: ItemPote[]) => itens.reduce((t, i) => t + i.peso, 0);
const rodar = (s: SimulacaoPote, quadros: number) => {
	for (let q = 0; q < quadros && !s.parada; q++) s.avancar(QUADRO);
};
const bola = (s: SimulacaoPote, id: string) => {
	const achada = s.bolas.find((b) => b.id === id);
	if (!achada) throw new Error(`sem bola ${id}`);
	return achada;
};

function conferirPote(s: SimulacaoPote, largura: number, altura: number, passou: boolean) {
	const topo = Math.min(...s.bolas.map((b) => b.y - b.r));
	if (passou) expect(topo).toBeLessThan(s.linhaY);
	else expect(topo).toBeGreaterThanOrEqual(s.linhaY);
	for (const b of s.bolas) {
		expect(b.x - b.r).toBeGreaterThan(-0.5);
		expect(b.x + b.r).toBeLessThan(largura + 0.5);
		expect(b.y + b.r).toBeLessThan(altura + 0.5);
		for (const c of s.bolas) {
			if (b.id < c.id) expect(b.r + c.r - Math.hypot(b.x - c.x, b.y - c.y)).toBeLessThan(1);
		}
	}
}

const casos = [
	[320, 250],
	[375, 470],
	[430, 560]
].flatMap(([l, a]) =>
	[1, 13, 31].flatMap((n) => [false, true].map((passou) => [l, a, n, passou] as const))
);

test.each(casos)('%i x %i, %i contas, passou %s: para no lugar certo', (l, a, n, passou) => {
	const itens = contas(n);
	const s = new SimulacaoPote(l, a);
	s.definir(itens, somar(itens) * (passou ? 0.92 : 1.5), passou);
	rodar(s, 900);
	expect(s.parada).toBe(true);
	conferirPote(s, l, a, passou);
});

test('assentar chega direto ao resultado', () => {
	const itens = contas(13);
	const s = new SimulacaoPote(375, 470);
	s.definir(itens, somar(itens) * 1.5, false);
	s.assentar();
	expect(s.parada).toBe(true);
	conferirPote(s, 375, 470, false);
});

test('a área acompanha o valor', () => {
	const s = new SimulacaoPote(375, 470);
	s.definir(
		[
			{ id: 'a', peso: 100 },
			{ id: 'b', peso: 400 }
		],
		2000,
		false
	);
	s.assentar();
	expect(bola(s, 'b').r / bola(s, 'a').r).toBeCloseTo(2, 1);
});

test('atualizar mantém quem ficou, tira quem saiu e solta quem chegou do alto', () => {
	const [a, b, c, nova] = contas(4);
	const s = new SimulacaoPote(375, 470);
	s.definir([a, b, c], 3000, false);
	s.assentar();
	const antes = [bola(s, a.id).x, bola(s, b.id).x];
	s.atualizar([a, b, nova], 3000, false);
	expect(s.parada).toBe(false);
	s.avancar(QUADRO);
	expect(s.bolas.map((x) => x.id).toSorted()).toEqual([a.id, b.id, nova.id].toSorted());
	expect(Math.abs(bola(s, a.id).x - antes[0])).toBeLessThan(1);
	expect(Math.abs(bola(s, b.id).x - antes[1])).toBeLessThan(1);
	expect(bola(s, nova.id).y).toBeLessThan(0);
	rodar(s, 900);
	conferirPote(s, 375, 470, false);
});

test('atualizar com os mesmos dados não acorda o pote', () => {
	const itens = contas(5);
	const s = new SimulacaoPote(375, 470);
	s.definir(itens, 5000, false);
	s.assentar();
	s.atualizar(structuredClone(itens), 5000, false);
	expect(s.parada).toBe(true);
});

test('mudar de caber para passar ajusta a pilha à linha', () => {
	const itens = contas(13);
	const s = new SimulacaoPote(375, 470);
	s.definir(itens, somar(itens) * 1.1, false);
	s.assentar();
	s.atualizar(itens, somar(itens) * 0.9, true);
	rodar(s, 1500);
	expect(s.parada).toBe(true);
	conferirPote(s, 375, 470, true);
});

test('redimensionar cabe de novo na tela nova', () => {
	const itens = contas(13);
	const s = new SimulacaoPote(430, 560);
	s.definir(itens, somar(itens) * 1.5, false);
	s.assentar();
	s.redimensionar(320, 300);
	rodar(s, 1500);
	expect(s.parada).toBe(true);
	conferirPote(s, 320, 300, false);
});

test('capacidade zero não quebra', () => {
	const s = new SimulacaoPote(375, 470);
	s.definir([{ id: 'a', peso: 10 }], 0, true);
	s.assentar();
	expect(Number.isFinite(bola(s, 'a').r)).toBe(true);
	conferirPote(s, 375, 470, true);
});

test('pote vazio já nasce parado', () => {
	const s = new SimulacaoPote(375, 470);
	expect(s.parada).toBe(true);
	s.definir([], 1000, false);
	expect(s.parada).toBe(true);
	expect(s.linhaY).toBe(SimulacaoPote.FOLGA);
});

test('segurar leva a bola, sem passar da parede, e soltar deixa assentar', () => {
	const itens = contas(6);
	const s = new SimulacaoPote(375, 470);
	s.definir(itens, somar(itens) * 1.5, false);
	s.assentar();
	const b = bola(s, '1');
	s.segurar('1', b.x, b.y);
	s.mover(-500, 200);
	for (let q = 0; q < 60; q++) s.avancar(QUADRO);
	expect(b.x - b.r).toBeGreaterThan(-1);
	expect(Math.abs(b.y - 200)).toBeLessThan(40);
	expect(s.parada).toBe(false);
	s.soltar();
	rodar(s, 1500);
	expect(s.parada).toBe(true);
	conferirPote(s, 375, 470, false);
});

test('pular tira a bola do chão', () => {
	const s = new SimulacaoPote(375, 470);
	s.definir(contas(3), 5000, false);
	s.assentar();
	const antes = bola(s, '0').y;
	s.pular('0');
	for (let q = 0; q < 8; q++) s.avancar(QUADRO);
	expect(bola(s, '0').y).toBeLessThan(antes - 40);
});

test('aba que ficou parada não faz as bolas atravessarem nada', () => {
	const itens = contas(13);
	const s = new SimulacaoPote(375, 470);
	s.definir(itens, somar(itens) * 1.5, false);
	s.avancar(3600);
	for (const b of s.bolas) expect(b.y + b.r).toBeLessThan(470.5);
});

test.each([
	['girar o celular', 812, 300, 375, 560],
	['voltar para deitado', 375, 560, 812, 300],
	['encolher a janela', 430, 560, 320, 300]
])('%s não joga bola para longe', (_, l1, a1, l2, a2) => {
	const itens = contas(13);
	const s = new SimulacaoPote(l1, a1);
	s.definir(itens, somar(itens) * 1.5, false);
	s.assentar();
	s.redimensionar(l2, a2);
	let topo = 0;
	for (let q = 0; q < 1500 && !s.parada; q++) {
		s.avancar(QUADRO);
		topo = Math.min(topo, ...s.bolas.map((b) => b.y));
	}
	expect(topo).toBeGreaterThan(-a2);
	conferirPote(s, l2, a2, false);
});

test('conta que fica muito mais cara não explode o pote', () => {
	const itens = contas(13);
	const s = new SimulacaoPote(375, 470);
	s.definir(itens, somar(itens) * 2, false);
	s.assentar();
	s.atualizar([{ ...itens[0], peso: 4000 }, ...itens.slice(1)], somar(itens) * 2, false);
	let topo = 0;
	for (let q = 0; q < 1500 && !s.parada; q++) {
		s.avancar(QUADRO);
		topo = Math.min(topo, ...s.bolas.map((b) => b.y));
	}
	expect(topo).toBeGreaterThan(-1000);
	conferirPote(s, 375, 470, false);
});

test.each([1.5, 5, 10, 50].flatMap((vezes) => [3, 13, 31].map((n) => [vezes, n])))(
	'despesas de %d vezes a entrada, com %i contas, assentam logo',
	(vezes, n) => {
		const itens = contas(n);
		const s = new SimulacaoPote(390, 560);
		s.definir(itens, somar(itens) / vezes, true);
		rodar(s, 600);
		expect(s.parada).toBe(true);
		expect(Math.min(...s.bolas.map((b) => b.y))).toBeGreaterThan(0);
		conferirPote(s, 390, 560, true);
	}
);
