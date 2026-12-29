import { expect, test } from 'vitest';
import { ConfigInvalidaError, lerConfigNotion } from '#lib/server/configNotion.ts';

test('junta o que mudou com o padrão', () => {
	expect(lerConfigNotion('').colunas.valor).toBe('Valor');
	expect(lerConfigNotion('{"colunas":{"valor":"Preço","mes":null}}').colunas).toMatchObject({
		valor: 'Preço',
		tipo: 'Tipo',
		mes: null
	});
	expect(lerConfigNotion('{"opcoes":{"pago":["Quitado"]}}').opcoes).toMatchObject({
		pago: ['Quitado'],
		previsto: ['Previsto']
	});
	expect(lerConfigNotion('{"categorias":{"Lazer":"rua"}}').categorias).toMatchObject({
		Lazer: 'rua',
		Casa: 'casa'
	});
	expect(
		lerConfigNotion('{"categorias":{"Presentes":{"cor":"rua","icone":"presente"}}}').categorias
	).toMatchObject({ Presentes: { cor: 'rua', icone: 'presente' } });
});

test.each([
	['{', 'não é um JSON'],
	['[]', 'precisa ser um objeto'],
	['{"coluna":{}}', '"coluna"'],
	['{"colunas":{"preco":"Preço"}}', '"preco"'],
	['{"colunas":{"valor":null}}', '"valor"'],
	['{"colunas":{"valor":" "}}', '"valor"'],
	['{"opcoes":{"pago":"Pago"}}', '"pago"'],
	['{"opcoes":{"pago":[]}}', '"pago"'],
	['{"opcoes":{"fixa":[]}}', '"fixa"'],
	['{"categorias":{"Lazer":"praia"}}', '"Lazer"'],
	['{"categorias":{"Lazer":{"cor":"rua"}}}', '"Lazer"'],
	['{"categorias":{"Lazer":{"cor":"praia","icone":"carro"}}}', '"Lazer"'],
	['{"categorias":{"Lazer":{"cor":"rua","icone":"prancha"}}}', 'presente']
])('recusa o engano em %s e diz onde está', (json, trecho) => {
	expect(() => lerConfigNotion(json)).toThrow(ConfigInvalidaError);
	expect(() => lerConfigNotion(json)).toThrow(trecho);
});
