import type { Grupo, NomeIcone } from '#lib/contrato.ts';
import { Dinheiro } from '#lib/dominio/Dinheiro.ts';
import { Lancamento } from '#lib/dominio/Lancamento.ts';
import { MesReferencia, type SituacaoMes } from '#lib/dominio/MesReferencia.ts';
import type {
	LancamentoRepository,
	LancamentosDoMes
} from '#lib/server/repositorio/LancamentoRepository.ts';

type Linha = [dia: number, descricao: string, reais: number, forma: 'entrada' | 'fixa' | 'avulsa'];

const LINHAS: Record<SituacaoMes, Linha[]> = {
	passado: [
		[1, 'Salário', 5000, 'entrada'],
		[18, 'Trabalho extra', 500, 'entrada'],
		[5, 'Aluguel', 1400, 'fixa'],
		[10, 'Internet', 100, 'fixa'],
		[12, 'Energia', 170, 'fixa'],
		[20, 'Imposto', 300, 'fixa'],
		[22, 'Academia', 90, 'fixa'],
		[25, 'Cartão', 820, 'fixa'],
		[28, 'Assinatura', 40, 'fixa'],
		[4, 'Mercado', 700, 'avulsa'],
		[9, 'Transporte', 240, 'avulsa'],
		[16, 'Farmácia', 90, 'avulsa'],
		[23, 'Jantar', 160, 'avulsa']
	],
	atual: [
		[1, 'Salário', 5000, 'entrada'],
		[20, 'Trabalho extra', 800, 'entrada'],
		[5, 'Aluguel', 1400, 'fixa'],
		[10, 'Internet', 100, 'fixa'],
		[12, 'Energia', 180, 'fixa'],
		[20, 'Imposto', 300, 'fixa'],
		[22, 'Academia', 90, 'fixa'],
		[25, 'Cartão', 650, 'fixa'],
		[3, 'Mercado', 350, 'avulsa'],
		[8, 'Farmácia', 60, 'avulsa'],
		[9, 'Transporte', 150, 'avulsa'],
		[23, 'Presente', 120, 'avulsa'],
		[31, 'Mercado', 400, 'avulsa']
	],
	futuro: [
		[1, 'Salário', 5000, 'entrada'],
		[5, 'Aluguel', 1400, 'fixa'],
		[10, 'Internet', 100, 'fixa'],
		[12, 'Energia', 180, 'fixa'],
		[15, 'Seguro', 480, 'fixa'],
		[20, 'Imposto', 300, 'fixa'],
		[22, 'Academia', 90, 'fixa'],
		[25, 'Cartão', 400, 'fixa'],
		[31, 'Mercado', 700, 'avulsa'],
		[31, 'Transporte', 250, 'avulsa']
	]
};

const VISUAL: Record<string, [Grupo, NomeIcone]> = {
	Salário: ['outro', 'trabalho'],
	'Trabalho extra': ['outro', 'trabalho'],
	Aluguel: ['casa', 'casa'],
	Internet: ['casa', 'wifi'],
	Energia: ['casa', 'raio'],
	Imposto: ['banco', 'papel'],
	Academia: ['saude', 'academia'],
	Cartão: ['banco', 'cartao'],
	Assinatura: ['outro', 'assinatura'],
	Mercado: ['comida', 'carrinho'],
	Transporte: ['rua', 'carro'],
	Farmácia: ['saude', 'remedio'],
	Jantar: ['comida', 'talher'],
	Presente: ['outro', 'presente'],
	Seguro: ['rua', 'escudo']
};

/** Dados fictícios em volta de `hoje`, para a demonstração e para os testes. */
export class FakeLancamentoRepository implements LancamentoRepository {
	readonly #hoje: string;

	constructor(hoje: string) {
		this.#hoje = hoje;
	}

	listarPorMes(mes: MesReferencia): Promise<LancamentosDoMes> {
		const situacao = mes.situacao(this.#hoje);
		return Promise.resolve({
			lancamentos: LINHAS[situacao].map((linha, i) => this.#criar(linha, i, mes, situacao)),
			revisar:
				situacao === 'atual'
					? [{ id: `${mes.texto}-revisar`, descricao: 'Estacionamento', motivo: 'Sem valor' }]
					: []
		});
	}

	#criar(linha: Linha, i: number, mes: MesReferencia, situacao: SituacaoMes): Lancamento {
		const [dia, descricao, reais, forma] = linha;
		const data = this.#data(mes, dia);
		const [grupo, icone] = VISUAL[descricao];
		return new Lancamento({
			id: `${mes.texto}-${i}`,
			descricao,
			valor: Dinheiro.deReais(reais),
			tipo: forma === 'entrada' ? 'entrada' : 'saida',
			pago: this.#pago(descricao, data, situacao),
			data,
			mes,
			fixa: forma === 'fixa',
			reservado: situacao === 'atual' && descricao === 'Imposto',
			grupo,
			icone
		});
	}

	#pago(descricao: string, data: string, situacao: SituacaoMes): boolean {
		if (situacao === 'passado') return descricao !== 'Assinatura';
		return situacao === 'atual' && descricao !== 'Energia' && data < this.#hoje;
	}

	#data(mes: MesReferencia, dia: number): string {
		const [ano, numero] = mes.texto.split('-').map(Number);
		const ultimoDia = new Date(Date.UTC(ano, numero, 0)).getUTCDate();
		return `${mes.texto}-${String(Math.min(dia, ultimoDia)).padStart(2, '0')}`;
	}
}
