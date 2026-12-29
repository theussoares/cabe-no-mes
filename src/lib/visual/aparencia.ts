import type { Grupo, NomeIcone } from '#lib/contrato.ts';
import { normalizar } from '#lib/dominio/texto.ts';

const ICONE_DO_GRUPO: Record<Grupo, NomeIcone> = {
	casa: 'casa',
	comida: 'talher',
	banco: 'cartao',
	saude: 'remedio',
	rua: 'carro',
	outro: 'papel'
};

/** Palavras da descrição que trocam só o ícone. A cor vem sempre da categoria. */
const ICONE_DA_PALAVRA: Record<string, NomeIcone> = {
	internet: 'wifi',
	wifi: 'wifi',
	energia: 'raio',
	luz: 'raio',
	imposto: 'papel',
	boleto: 'papel',
	academia: 'academia',
	cartao: 'cartao',
	fatura: 'cartao',
	assinatura: 'assinatura',
	streaming: 'assinatura',
	mercado: 'carrinho',
	feira: 'carrinho',
	farmacia: 'remedio',
	presente: 'presente',
	seguro: 'escudo',
	conserto: 'ferramenta',
	manutencao: 'ferramenta'
};

export function aparencia(
	categoria: string | null,
	descricao: string,
	categorias: Record<string, Grupo>
): { grupo: Grupo; icone: NomeIcone } {
	const procurada = normalizar(categoria ?? '');
	const grupo =
		Object.entries(categorias).find(([nome]) => normalizar(nome) === procurada)?.[1] ?? 'outro';
	const palavra = normalizar(descricao)
		.split(/[^a-z0-9]+/)
		.find((p) => Object.hasOwn(ICONE_DA_PALAVRA, p));
	return { grupo, icone: palavra ? ICONE_DA_PALAVRA[palavra] : ICONE_DO_GRUPO[grupo] };
}
