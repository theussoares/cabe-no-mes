export interface ItemPote {
	id: string;
	/** Só a proporção importa: a área da bola acompanha este número. */
	peso: number;
}

export interface PosicaoBola {
	readonly id: string;
	x: number;
	y: number;
	r: number;
	giro: number;
}

interface Bola extends PosicaoBola {
	/** Raio antes do ajuste que vale para todas. */
	base: number;
	vx: number;
	vy: number;
	xAnterior: number;
	yAnterior: number;
}

interface Batida {
	a: Bola | null;
	b: Bola;
	nx: number;
	ny: number;
	velocidade: number;
}

const GRAVIDADE = 2300;
const PASSOS = 6;
const CORRECOES = 5;
const ATRITO_AR = 0.9985;
const ATRITO_BATIDA = 0.994;
const QUIQUE = 0.34;
const VELOCIDADE_DE_QUIQUE = -130;
const RAIO_MINIMO = 17;
/** Sem limite, desfazer uma sobreposição grande vira velocidade e joga a bola para fora da tela. */
const RAPIDEZ_MAXIMA = 2200;
/** Com renda pequena, as bolas nasceriam enormes e levariam mais de um minuto encolhendo. */
const EXCESSO_MAXIMO = 1.4;

const QUADROS_ANTES_DO_AJUSTE = 70;
const AJUSTES_MAXIMOS = 500;
const QUADROS_CALMOS = 25;

const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const rapidez = (b: Bola) => Math.hypot(b.vx, b.vy);

/**
 * Bolas caindo num pote. A pilha para abaixo da linha quando o mês fecha e acima dela quando passa.
 * Não conhece dinheiro nem tela: recebe pesos e devolve posições.
 */
export class SimulacaoPote {
	/** Altura livre no topo, onde fica a linha. */
	static readonly FOLGA = 104;

	#largura: number;
	#altura: number;
	#itens: ItemPote[] = [];
	#capacidade = 1;
	/** Peso que enche o pote. É a capacidade, a menos que as contas passem muito dela. */
	#medida = 1;
	#passou = false;

	#bolas: Bola[] = [];
	#linhaY = SimulacaoPote.FOLGA;
	/** Ajuste de tamanho comum a todas as bolas, para a pilha respeitar a linha. */
	#escala = 1;
	#quadros = 0;
	#ajustes = 0;
	#calmos = 0;
	#segurada: { bola: Bola; x: number; y: number; dx: number; dy: number } | null = null;

	constructor(largura: number, altura: number) {
		this.#largura = largura;
		this.#altura = altura;
	}

	get bolas(): readonly PosicaoBola[] {
		return this.#bolas;
	}

	get linhaY(): number {
		return this.#linhaY;
	}

	/** Nada mais se move: quem desenha pode parar de pedir quadros. */
	get parada(): boolean {
		return this.#bolas.length === 0 || this.#calmos > QUADROS_CALMOS;
	}

	/** Mês novo: todas as bolas caem do alto. */
	definir(itens: ItemPote[], capacidade: number, passou: boolean): void {
		this.#guardar(itens, capacidade, passou);
		this.#escala = 1;
		this.#segurada = null;
		this.#bolas = [];
		this.#soltarDoAlto(itens);
		this.#recomecarAjuste();
	}

	/** Mesmo mês com dados novos: quem já estava fica onde está. */
	atualizar(itens: ItemPote[], capacidade: number, passou: boolean): void {
		if (this.#igual(itens, capacidade, passou)) return;
		this.#guardar(itens, capacidade, passou);
		const pesos = new Map(itens.map((i) => [i.id, i.peso]));
		const ficaram = this.#bolas.filter((b) => pesos.has(b.id));
		for (const b of ficaram) b.base = this.#raioBase(pesos.get(b.id) ?? 0);
		if (this.#segurada && !pesos.has(this.#segurada.bola.id)) this.#segurada = null;
		this.#bolas = ficaram;
		const presentes = new Set(ficaram.map((b) => b.id));
		this.#soltarDoAlto(itens.filter((i) => !presentes.has(i.id)));
		this.#recomecarAjuste();
	}

	redimensionar(largura: number, altura: number): void {
		if (largura === this.#largura && altura === this.#altura) return;
		const proporcao = largura / (this.#largura || 1);
		const desceu = altura - this.#altura;
		this.#largura = largura;
		this.#altura = altura;
		this.#escala = 1;
		const pesos = new Map(this.#itens.map((i) => [i.id, i.peso]));
		for (const b of this.#bolas) {
			b.base = this.#raioBase(pesos.get(b.id) ?? 0);
			b.x *= proporcao;
			b.y += desceu;
			b.r = this.#raioAlvo(b);
		}
		// Abre espaço já, com tudo parado: durante o movimento, isto viraria um empurrão.
		for (let c = 0; c < 60; c++) {
			this.#separarBolas(null);
			this.#segurarNasParedes(null);
		}
		this.#recomecarAjuste();
	}

	avancar(segundos: number): void {
		// Aba que ficou escondida volta com um salto grande: não vale a pena simular tudo.
		const tempo = Math.min(segundos, 1.2);
		const quadros = Math.max(1, Math.round(tempo * 60));
		for (let q = 0; q < quadros && !this.parada; q++)
			this.#quadro(Math.min(1 / 40, tempo / quadros));
	}

	/** Vai direto ao resultado final, para quem pediu menos movimento. */
	assentar(): void {
		for (let q = 0; q < 1500 && !this.parada; q++) this.#quadro(1 / 60);
		for (const b of this.#bolas) b.vx = b.vy = b.giro = 0;
		this.#calmos = QUADROS_CALMOS + 1;
	}

	segurar(id: string, x: number, y: number): void {
		const bola = this.#bolas.find((b) => b.id === id);
		if (!bola) return;
		this.#segurada = { bola, x: bola.x, y: bola.y, dx: bola.x - x, dy: bola.y - y };
		this.#acordar();
	}

	mover(x: number, y: number): void {
		const s = this.#segurada;
		if (!s) return;
		s.x = limitar(x + s.dx, s.bola.r, this.#largura - s.bola.r);
		s.y = limitar(y + s.dy, -SimulacaoPote.FOLGA, this.#altura - s.bola.r);
		this.#acordar();
	}

	soltar(): void {
		if (!this.#segurada) return;
		const { bola } = this.#segurada;
		const freio = Math.min(1, 1500 / (rapidez(bola) || 1));
		bola.vx *= freio;
		bola.vy *= freio;
		this.#segurada = null;
		this.#acordar();
	}

	pular(id: string): void {
		const bola = this.#bolas.find((b) => b.id === id);
		if (!bola) return;
		bola.vy = -900;
		this.#acordar();
	}

	#acordar(): void {
		this.#calmos = 0;
		this.#ajustes = 0;
	}

	#recomecarAjuste(): void {
		this.#linhaY = SimulacaoPote.FOLGA;
		this.#quadros = 0;
		this.#acordar();
	}

	#guardar(itens: ItemPote[], capacidade: number, passou: boolean): void {
		this.#itens = itens.map(({ id, peso }) => ({ id, peso }));
		const total = itens.reduce((t, i) => t + i.peso, 0);
		this.#capacidade = capacidade || total || 1;
		this.#medida = Math.max(this.#capacidade, total / EXCESSO_MAXIMO);
		this.#passou = passou;
	}

	#igual(itens: ItemPote[], capacidade: number, passou: boolean): boolean {
		return (
			passou === this.#passou &&
			(capacidade || this.#capacidade) === this.#capacidade &&
			itens.length === this.#itens.length &&
			itens.every((i, n) => i.id === this.#itens[n].id && i.peso === this.#itens[n].peso)
		);
	}

	get #raioMaximo(): number {
		return Math.max(1, this.#largura / 2 - 1);
	}

	#raioBase(peso: number): number {
		const area = this.#largura * Math.max(1, this.#altura - SimulacaoPote.FOLGA);
		const ocupa = this.#passou ? 0.62 : 0.8;
		return Math.max(RAIO_MINIMO, Math.sqrt(((peso / this.#medida) * area * ocupa) / Math.PI));
	}

	#raioAlvo(b: Bola): number {
		return Math.min(this.#raioMaximo, b.base * this.#escala);
	}

	#soltarDoAlto(itens: ItemPote[]): void {
		// Das maiores para as menores, com um pouco de bagunça para não parecer uma fila.
		const ordem = itens
			.map((item, k) => ({ item, vez: item.peso * (0.75 + ((k * 7) % 5) / 10) }))
			.sort((a, b) => b.vez - a.vez)
			.map(({ item }) => item);
		if (this.#passou && ordem.length > 1) {
			// Quando passa, a maior cai por último: é ela que estoura a linha.
			const maior = ordem.reduce((m, item, i) => (item.peso > ordem[m].peso ? i : m), 0);
			ordem.push(...ordem.splice(maior, 1));
		}
		let y = -30;
		ordem.forEach(({ id, peso }, k) => {
			const base = this.#raioBase(peso);
			const r = Math.min(this.#raioMaximo, base * this.#escala);
			const x = r + ((k * 0.618 + 0.2) % 1) * (this.#largura - 2 * r);
			y -= r * 1.5;
			this.#bolas.push({
				id,
				base,
				r,
				x,
				y,
				vx: ((k % 3) - 1) * 60,
				vy: 0,
				xAnterior: x,
				yAnterior: y,
				giro: 0
			});
		});
	}

	#quadro(dt: number): void {
		const crescendo = this.#mudarTamanhos();
		for (let p = 0; p < PASSOS; p++) this.#passo(dt / PASSOS);
		for (const b of this.#bolas) b.giro += (limitar(b.vx * 0.03, -16, 16) - b.giro) * 0.12;

		const ajustou = this.#ajustarALinha();
		const mexendo =
			crescendo ||
			ajustou ||
			this.#segurada !== null ||
			this.#quadros < QUADROS_ANTES_DO_AJUSTE ||
			this.#bolas.some((b) => rapidez(b) > 14 || Math.abs(b.giro) > 0.4);
		this.#calmos = mexendo ? 0 : this.#calmos + 1;
	}

	#mudarTamanhos(): boolean {
		let mudou = false;
		for (const b of this.#bolas) {
			const falta = this.#raioAlvo(b) - b.r;
			if (falta === 0) continue;
			mudou = true;
			b.r += Math.abs(falta) < 0.05 ? falta : falta * 0.15;
		}
		return mudou;
	}

	/** Todas mudam de tamanho juntas até a pilha ficar do lado certo da linha. */
	#ajustarALinha(): boolean {
		if (++this.#quadros < QUADROS_ANTES_DO_AJUSTE || this.#segurada) return false;
		if (this.#bolas.some((b) => rapidez(b) > 70)) return true;

		const topo = Math.min(...this.#bolas.map((b) => b.y - b.r));
		const folga = SimulacaoPote.FOLGA;
		let fator = 1;
		if (!this.#passou) {
			if (topo < folga + 5) fator = 0.996;
		} else if (topo < folga - 40) {
			fator = 0.996;
		} else if (topo > folga - 20) {
			// Bola do tamanho do pote não cresce mais: quem se mexe é a linha.
			const noLimite = this.#bolas.some((b) => b.base * this.#escala >= this.#raioMaximo);
			if (noLimite) this.#linhaY = Math.max(folga, topo + 20);
			else fator = 1.003;
		}
		if (fator === 1 || this.#ajustes >= AJUSTES_MAXIMOS) return false;
		this.#ajustes++;
		this.#escala *= fator;
		return true;
	}

	#passo(h: number): void {
		for (const b of this.#bolas) {
			if (b === this.#segurada?.bola) {
				b.vx = (this.#segurada.x - b.x) * 16;
				b.vy = (this.#segurada.y - b.y) * 16;
			} else {
				b.vy += GRAVIDADE * h;
			}
			b.xAnterior = b.x;
			b.yAnterior = b.y;
			b.x += b.vx * h;
			b.y += b.vy * h;
		}

		const batidas: Batida[] = [];
		for (let c = 0; c < CORRECOES; c++) {
			// Só a primeira volta anota batidas; as outras apenas desfazem a sobreposição.
			const anotar = c === 0 ? batidas : null;
			this.#separarBolas(anotar);
			this.#segurarNasParedes(anotar);
		}

		for (const b of this.#bolas) {
			b.vx = ((b.x - b.xAnterior) / h) * ATRITO_AR;
			b.vy = ((b.y - b.yAnterior) / h) * ATRITO_AR;
			const freio = Math.min(1, RAPIDEZ_MAXIMA / (rapidez(b) || 1));
			b.vx *= freio;
			b.vy *= freio;
		}
		for (const batida of batidas) this.#quicar(batida);
	}

	#separarBolas(batidas: Batida[] | null): void {
		const bolas = this.#bolas;
		for (let i = 0; i < bolas.length; i++) {
			for (let j = i + 1; j < bolas.length; j++) {
				const a = bolas[i];
				const b = bolas[j];
				const dx = b.x - a.x;
				const dy = b.y - a.y;
				const minima = a.r + b.r;
				const quadrado = dx * dx + dy * dy;
				if (quadrado >= minima * minima) continue;
				const distancia = Math.sqrt(quadrado) || 0.01;
				const nx = dx / distancia;
				const ny = dy / distancia;
				const sobra = minima - distancia;
				const parte = b.r ** 2 / (a.r ** 2 + b.r ** 2);
				batidas?.push({ a, b, nx, ny, velocidade: (b.vx - a.vx) * nx + (b.vy - a.vy) * ny });
				a.x -= nx * sobra * parte;
				a.y -= ny * sobra * parte;
				b.x += nx * sobra * (1 - parte);
				b.y += ny * sobra * (1 - parte);
			}
		}
	}

	#segurarNasParedes(batidas: Batida[] | null): void {
		for (const b of this.#bolas) {
			const direita = this.#largura - b.r;
			const chao = this.#altura - b.r;
			if (b.x < b.r) {
				batidas?.push({ a: null, b, nx: 1, ny: 0, velocidade: b.vx });
				b.x = b.r;
			} else if (b.x > direita) {
				batidas?.push({ a: null, b, nx: -1, ny: 0, velocidade: -b.vx });
				b.x = direita;
			}
			if (b.y > chao) {
				batidas?.push({ a: null, b, nx: 0, ny: -1, velocidade: -b.vy });
				b.y = chao;
			}
		}
	}

	#quicar({ a, b, nx, ny, velocidade }: Batida): void {
		for (const q of a ? [a, b] : [b]) {
			q.vx *= ATRITO_BATIDA;
			q.vy *= ATRITO_BATIDA;
		}
		if (velocidade > VELOCIDADE_DE_QUIQUE) return;
		const impulso = -velocidade * QUIQUE;
		const parte = a ? b.r ** 2 / (a.r ** 2 + b.r ** 2) : 0;
		b.vx += nx * impulso * (1 - parte);
		b.vy += ny * impulso * (1 - parte);
		if (a) {
			a.vx -= nx * impulso * parte;
			a.vy -= ny * impulso * parte;
		}
	}
}
