import type { PageObjectResponse } from '@notionhq/client';
import { describe, expect, test } from 'vitest';
import { Lancamento } from '#lib/dominio/Lancamento.ts';
import { lerConfigNotion } from '#lib/server/configNotion.ts';
import { NotionLancamentoMapper } from '#lib/server/repositorio/NotionLancamentoMapper.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import {
	daLigada,
	data,
	marcado,
	numero,
	pagina,
	relacao,
	selecao,
	situacao,
	titulo
} from '#lib/teste/notion.ts';

const mapper = new NotionLancamentoMapper(lerConfigNotion(''));

function converter(linha: PageObjectResponse, com = mapper): Lancamento {
	const resultado = com.converter(linha);
	if (!(resultado instanceof Lancamento)) throw new Error(`foi para revisar: ${resultado.motivo}`);
	return resultado;
}

test('linha completa', () => {
	const l = converter(pagina());
	expect(l.paraDTO('2026-12-15')).toEqual({
		id: 'p1',
		descricao: 'Energia',
		centavos: 18050,
		tipo: 'saida',
		pago: false,
		atrasado: true,
		dia: 12,
		data: '2026-12-12',
		fixa: true,
		reservado: false,
		grupo: 'casa',
		icone: 'raio'
	});
	expect(l.mes.texto).toBe('2026-12');
});

test.each([
	[{ Descrição: titulo('') }, 'Sem descrição'],
	[{ Valor: numero(null) }, 'Sem valor'],
	[{ Valor: numero(-5) }, 'Valor precisa ser maior que zero'],
	[{ Valor: numero(0.001) }, 'Valor precisa ser maior que zero'],
	[{ Tipo: selecao('Troca') }, 'Tipo não reconhecido'],
	[{ Status: selecao(null) }, 'Situação não reconhecida'],
	[{ Data: data(null) }, 'Sem data'],
	[{ 'Mês de referência': data(null) }, 'Sem mês de referência'],
	[{ Valor: numero(null), Data: data(null) }, 'Sem valor']
])('vai para revisar: %o', (propriedades, motivo) => {
	expect(mapper.converter(pagina(propriedades))).toMatchObject({ id: 'p1', motivo });
});

test('linha sem descrição ganha um nome para aparecer na lista', () => {
	expect(mapper.converter(pagina({ Descrição: titulo('  ') }))).toMatchObject({
		descricao: 'Sem descrição'
	});
});

test('mês de referência vence a data', () => {
	const l = converter(
		pagina({ Data: data('2026-12-31'), 'Mês de referência': data('2027-01-01') })
	);
	expect(l.mes.texto).toBe('2027-01');
});

test('data com hora usa o dia de São Paulo', () => {
	expect(converter(pagina({ Data: data('2027-01-01T01:00:00.000Z') })).data).toBe('2026-12-31');
});

test('aceita coluna do tipo status, outra caixa de letra e título em pedaços', () => {
	const l = converter(pagina({ Status: situacao('pago'), Descrição: titulo('Ener', 'gia') }));
	expect(l.pago).toBe(true);
	expect(l.descricao).toBe('Energia');
});

test('sem coluna de mês, usa o mês da data', () => {
	const semMes = new NotionLancamentoMapper(lerConfigNotion('{"colunas":{"mes":null}}'));
	expect(converter(pagina({ Data: data('2026-11-20') }), semMes).mes.texto).toBe('2026-11');
});

test('colunas opcionais podem não existir', () => {
	const linha = pagina();
	for (const coluna of ['Categoria', 'Conta fixa', 'Reservado']) delete linha.properties[coluna];
	expect(converter(linha).paraDTO('2026-12-01')).toMatchObject({
		grupo: 'outro',
		fixa: false,
		reservado: false
	});
});

test.each([null, 'Pets'])('categoria %s vira outro, sem revisar', (nome) => {
	const l = converter(pagina({ Categoria: selecao(nome), Descrição: titulo('Ração') }));
	expect(l.paraDTO('2026-12-01')).toMatchObject({ grupo: 'outro', icone: 'papel' });
});

test.each([
	['Fatura do cartão', 'Banco', 'banco', 'cartao'],
	['Boleto do curso', 'Banco', 'banco', 'papel'],
	['Feira de sábado', 'Comida', 'comida', 'carrinho'],
	['Padaria', 'comida', 'comida', 'talher'],
	['Iluminação', 'Casa', 'casa', 'casa'],
	['Seguro do carro', 'Rua', 'rua', 'escudo']
])('%s (%s) ganha a cor e o ícone certos', (descricao, categoria, grupo, icone) => {
	const l = converter(pagina({ Descrição: titulo(descricao), Categoria: selecao(categoria) }));
	expect(l.paraDTO('2026-12-01')).toMatchObject({ grupo, icone });
});

test('entrada tem ícone próprio', () => {
	const l = converter(pagina({ Tipo: selecao('Entrada'), Reservado: marcado(true) }));
	expect(l.paraDTO('2026-12-01')).toMatchObject({ tipo: 'entrada', icone: 'trabalho' });
});

describe('mês ligado a outra tabela', () => {
	const ligado = new NotionLancamentoMapper(lerConfigNotion('{"colunas":{"mes":"Mês"}}'));
	const meses = new Map([
		['m-dez', MesReferencia.de('2026-12')],
		['m-sem-data', null]
	]);

	test('vale o mês ligado, e não o da data', () => {
		const linha = pagina({ Data: data('2027-01-05'), Mês: relacao('m-dez') });
		expect(ligado.converter(linha, meses)).toMatchObject({ mes: { texto: '2026-12' } });
	});

	test('sem mês ligado, vale o da data', () => {
		const linha = pagina({ Data: data('2027-01-05'), Mês: relacao() });
		expect(ligado.converter(linha, meses)).toMatchObject({ mes: { texto: '2027-01' } });
	});

	test.each([
		[relacao('m-dez', 'm-jan'), 'Ligada a mais de um mês'],
		[relacao('m-sem-data'), 'O mês ligado a ela está sem data']
	])('vai para revisar: %o', (Mês, motivo) => {
		expect(ligado.converter(pagina({ Mês }), meses)).toMatchObject({ id: 'p1', motivo });
	});
});

test.each([
	[daLigada('Poupança'), { grupo: 'saude', icone: 'escudo' }],
	[daLigada('Moradia'), { grupo: 'casa', icone: 'casa' }],
	[daLigada(), { grupo: 'outro', icone: 'papel' }]
])('categoria que vem da tabela ligada %o', (Área, esperado) => {
	const comGrupo = new NotionLancamentoMapper(
		lerConfigNotion(
			'{"colunas":{"categoria":"Área"},"categorias":{"Moradia":"casa","Poupança":{"cor":"saude","icone":"escudo"}}}'
		)
	);
	const l = converter(pagina({ Área, Descrição: titulo('Reserva') }), comGrupo);
	expect(l.paraDTO('2026-12-01')).toMatchObject(esperado);
});

test('a palavra da descrição vence o ícone escolhido para a categoria', () => {
	const comIcone = new NotionLancamentoMapper(
		lerConfigNotion('{"categorias":{"Casa":{"cor":"casa","icone":"papel"}}}')
	);
	const l = converter(pagina({ Descrição: titulo('Aluguel') }), comIcone);
	expect(l.paraDTO('2026-12-01')).toMatchObject({ grupo: 'casa', icone: 'casa' });
});

test.each([
	[selecao('todo mês'), true],
	[selecao('Manual'), false],
	[selecao(null), false]
])('conta fixa marcada por uma opção: %o', (Repete, fixa) => {
	const porOpcao = new NotionLancamentoMapper(
		lerConfigNotion('{"colunas":{"fixa":"Repete"},"opcoes":{"fixa":["Todo mês"]}}')
	);
	expect(converter(pagina({ Repete }), porOpcao).fixa).toBe(fixa);
});
