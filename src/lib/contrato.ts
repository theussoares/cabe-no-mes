/** Tipos que o servidor entrega e a tela recebe. Dinheiro sempre em centavos inteiros. */
import type { SituacaoMes } from '#lib/dominio/MesReferencia.ts';

export type Grupo = 'casa' | 'comida' | 'banco' | 'saude' | 'rua' | 'outro';
export type Tipo = 'entrada' | 'saida';
export type NomeIcone =
	| 'casa'
	| 'wifi'
	| 'raio'
	| 'papel'
	| 'academia'
	| 'cartao'
	| 'assinatura'
	| 'carrinho'
	| 'carro'
	| 'remedio'
	| 'talher'
	| 'presente'
	| 'escudo'
	| 'ferramenta'
	| 'trabalho'
	| 'mais';

/** Como mostrar uma categoria: só a cor, ou a cor com um ícone próprio. */
export type AparenciaCategoria = Grupo | { cor: Grupo; icone: NomeIcone };

export interface LancamentoDTO {
	id: string;
	descricao: string;
	centavos: number;
	tipo: Tipo;
	pago: boolean;
	atrasado: boolean;
	dia: number;
	data: string;
	fixa: boolean;
	reservado: boolean;
	grupo: Grupo;
	icone: NomeIcone;
}

export interface RevisarDTO {
	id: string;
	descricao: string;
	motivo: string;
}

export interface ResumoDTO {
	entradas: number;
	despesas: number;
	pagas: number;
	aReceber: number;
	aPagar: number;
	sobra: number;
	fecha: boolean;
}

export interface MesResposta {
	mes: string;
	situacao: SituacaoMes;
	resumo: ResumoDTO;
	lancamentos: LancamentoDTO[];
	revisar: RevisarDTO[];
	fixasFaltando: string[];
	buscadoEm: string;
}

export type CodigoErro =
	| 'mes-invalido'
	| 'sem-acesso'
	| 'configuracao'
	| 'chave-invalida'
	| 'tabela'
	| 'limite'
	| 'notion-fora';

export interface ErroResposta {
	erro: CodigoErro;
	detalhe?: string;
}

/** Uma linha da página `/conferir`. */
export interface ItemConferencia {
	nome: string;
	ok: boolean;
	/** Coluna opcional que a tabela não tem. Não impede o uso. */
	ausente?: true;
	/** O que fazer quando não está certo, ou o que se perde sem a coluna. */
	ajuda?: string;
}
