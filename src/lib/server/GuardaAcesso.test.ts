import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { expect, test } from 'vitest';
import { GuardaAcesso } from '#lib/server/GuardaAcesso.ts';

const dominio = 'https://time-ficticio.cloudflareaccess.com';
const aud = 'aud-de-teste';
const certa = await generateKeyPair('RS256');
const outra = await generateKeyPair('RS256');
const publica = { ...(await exportJWK(certa.publicKey)), kid: 'k1', alg: 'RS256' };
const chaves = createLocalJWKSet({ keys: [publica] });

const token = (mudancas: { aud?: string; iss?: string; exp?: string; chave?: CryptoKey } = {}) =>
	new SignJWT({})
		.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
		.setAudience(mudancas.aud ?? aud)
		.setIssuer(mudancas.iss ?? dominio)
		.setExpirationTime(mudancas.exp ?? '5m')
		.sign(mudancas.chave ?? certa.privateKey);

const pedido = (jwt?: string) =>
	new Request('https://app.test/', { headers: jwt ? { 'cf-access-jwt-assertion': jwt } : {} });

const publicado = { modo: 'notion', desenvolvimento: false };
const guarda = new GuardaAcesso({ ...publicado, dominio, aud, chaves });

test('aceita o token certo', async () => {
	expect(await guarda.autorizar(pedido(await token()))).toBe(true);
});

test('aceita o endereço do Access escrito com barra no fim', async () => {
	const comBarra = new GuardaAcesso({ ...publicado, dominio: `${dominio}/`, aud, chaves });
	expect(await comBarra.autorizar(pedido(await token()))).toBe(true);
});

test.each([
	['de outro aplicativo', { aud: 'outro' }],
	['de outro time', { iss: 'https://outro.cloudflareaccess.com' }],
	['vencido', { exp: '-1m' }],
	['assinado por outra chave', { chave: outra.privateKey }]
])('recusa token %s', async (_, mudancas) => {
	expect(await guarda.autorizar(pedido(await token(mudancas)))).toBe(false);
});

test('recusa pedido sem token ou com texto qualquer', async () => {
	expect(await guarda.autorizar(pedido())).toBe(false);
	expect(await guarda.autorizar(pedido('qualquer.coisa.aqui'))).toBe(false);
});

test('recusa se não der para buscar as chaves', async () => {
	const semRede = () => Promise.reject(new Error('sem rede'));
	const g = new GuardaAcesso({ ...publicado, dominio, aud, chaves: semRede });
	expect(await g.autorizar(pedido(await token()))).toBe(false);
});

test.each(['notion', '', 'Demo', 'demo '])('modo "%s" sem configuração fecha', async (modo) => {
	const g = new GuardaAcesso({ modo, desenvolvimento: false, dominio: '', aud: '' });
	expect(await g.autorizar(pedido(await token()))).toBe(false);
});

test('só falta uma das duas configurações: fecha', async () => {
	const jwt = await token();
	const semAud = new GuardaAcesso({ ...publicado, dominio, aud: '', chaves });
	const semDominio = new GuardaAcesso({ ...publicado, dominio: '', aud, chaves });
	expect(await semAud.autorizar(pedido(jwt))).toBe(false);
	expect(await semDominio.autorizar(pedido(jwt))).toBe(false);
});

test('demonstração e desenvolvimento entram sem login', async () => {
	const vazio = { dominio: '', aud: '' };
	const demo = new GuardaAcesso({ modo: 'demo', desenvolvimento: false, ...vazio });
	const local = new GuardaAcesso({ modo: 'notion', desenvolvimento: true, ...vazio });
	expect(await demo.autorizar(pedido())).toBe(true);
	expect(await local.autorizar(pedido())).toBe(true);
});
