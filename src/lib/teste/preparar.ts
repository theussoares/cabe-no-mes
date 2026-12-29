/** O que o jsdom não tem e a tela usa. */
import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

export const movimento = { reduzir: false };

vi.stubGlobal('matchMedia', (consulta: string) => ({
	get matches() {
		return consulta.includes('prefers-reduced-motion') && movimento.reduzir;
	},
	media: consulta,
	addEventListener: () => {},
	removeEventListener: () => {}
}));

vi.stubGlobal(
	'ResizeObserver',
	class {
		observe() {}
		unobserve() {}
		disconnect() {}
	}
);

HTMLDialogElement.prototype.showModal = function () {
	this.open = true;
};
HTMLDialogElement.prototype.close = function () {
	if (!this.open) return;
	this.open = false;
	this.dispatchEvent(new Event('close'));
};

// As transições do Svelte usam a Web Animations API. Aqui toda animação termina logo em seguida.
Element.prototype.animate = () => {
	const animacao = {
		onfinish: null as (() => void) | null,
		currentTime: 0,
		cancel() {
			animacao.onfinish = null;
		}
	};
	setTimeout(() => animacao.onfinish?.());
	return animacao as unknown as Animation;
};
