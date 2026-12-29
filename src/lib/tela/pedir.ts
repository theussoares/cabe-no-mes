import type { CodigoErro, ErroResposta } from '#lib/contrato.ts';

export type Falha = 'sem-internet' | 'entrada-expirada' | 'notion' | 'configuracao';

const PRAZO = 30_000;
const DE_CONFIGURACAO: CodigoErro[] = ['configuracao', 'chave-invalida', 'tabela'];

export class FalhaDeBusca extends Error {
	readonly falha: Falha;

	constructor(falha: Falha) {
		super(falha);
		this.falha = falha;
	}
}

/** Busca na API do app. Toda falha vira uma das que a tela sabe explicar. */
export async function pedir<T>(
	caminho: string,
	// Solto numa variável, o `fetch` do navegador perde o `this` e reclama.
	buscar: typeof fetch = (...pedido) => fetch(...pedido)
): Promise<T> {
	let resposta: Response;
	try {
		resposta = await buscar(caminho, {
			cache: 'no-store',
			// Com a entrada vencida, o Access manda para a página de login: não é para seguir.
			redirect: 'manual',
			signal: AbortSignal.timeout(PRAZO)
		});
	} catch (erro) {
		const demorou = erro instanceof DOMException && erro.name === 'TimeoutError';
		throw new FalhaDeBusca(demorou ? 'notion' : 'sem-internet');
	}
	if (resposta.type === 'opaqueredirect' || [401, 403].includes(resposta.status)) {
		throw new FalhaDeBusca('entrada-expirada');
	}
	const corpo: unknown = await resposta.json().catch(() => null);
	if (resposta.ok && corpo) return corpo as T;
	const codigo = (corpo as ErroResposta | null)?.erro;
	throw new FalhaDeBusca(codigo && DE_CONFIGURACAO.includes(codigo) ? 'configuracao' : 'notion');
}
