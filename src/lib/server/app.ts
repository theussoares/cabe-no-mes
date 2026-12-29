import { json } from '@sveltejs/kit';
import { dev } from '$app/env';
import {
	ACCESS_AUD,
	ACCESS_DOMINIO,
	MODO,
	NOTION_CONFIG,
	NOTION_DATA_SOURCE_ID,
	NOTION_TOKEN
} from '$app/env/private';
import type { CodigoErro, ErroResposta, ItemConferencia } from '#lib/contrato.ts';
import { hojeEmSaoPaulo } from '#lib/dominio/datas.ts';
import { Conferencia } from '#lib/server/Conferencia.ts';
import { ConfigInvalidaError, lerConfigNotion } from '#lib/server/configNotion.ts';
import { FonteError } from '#lib/server/erros.ts';
import { GuardaAcesso } from '#lib/server/GuardaAcesso.ts';
import { FakeLancamentoRepository } from '#lib/server/repositorio/FakeLancamentoRepository.ts';
import type { LancamentoRepository } from '#lib/server/repositorio/LancamentoRepository.ts';
import {
	criarClienteNotion,
	NotionLancamentoRepository
} from '#lib/server/repositorio/NotionLancamentoRepository.ts';
import { ResumoMesService } from '#lib/server/ResumoMesService.ts';

export const SEM_CACHE = { 'cache-control': 'private, no-store' };

const STATUS: Partial<Record<CodigoErro, number>> = {
	'mes-invalido': 400,
	'sem-acesso': 403,
	configuracao: 500,
	limite: 503
};

// Única coisa guardada entre pedidos: as chaves públicas do Access. Nunca dados de alguém.
let guarda: GuardaAcesso | undefined;

export function criarGuarda(): GuardaAcesso {
	guarda ??= new GuardaAcesso({
		modo: MODO,
		desenvolvimento: dev,
		dominio: ACCESS_DOMINIO,
		aud: ACCESS_AUD
	});
	return guarda;
}

export function criarServico(agora = () => new Date()): ResumoMesService {
	return new ResumoMesService(criarRepositorio(agora), agora);
}

export async function conferirLigacao(): Promise<ItemConferencia[]> {
	if (MODO === 'demo') return [{ nome: 'Modo demonstração', ok: true }];
	return new Conferencia({
		token: NOTION_TOKEN,
		dataSourceId: NOTION_DATA_SOURCE_ID,
		configJson: NOTION_CONFIG
	}).verificar();
}

function criarRepositorio(agora: () => Date): LancamentoRepository {
	if (MODO === 'demo') return new FakeLancamentoRepository(hojeEmSaoPaulo(agora()));
	if (!NOTION_TOKEN) throw new FonteError('configuracao', 'Falta preencher NOTION_TOKEN.');
	if (!NOTION_DATA_SOURCE_ID) {
		throw new FonteError('configuracao', 'Falta preencher NOTION_DATA_SOURCE_ID.');
	}
	return new NotionLancamentoRepository(
		criarClienteNotion(NOTION_TOKEN),
		NOTION_DATA_SOURCE_ID,
		lerConfigNotion(NOTION_CONFIG)
	);
}

export function responderErro(erro: unknown): Response {
	if (erro instanceof ConfigInvalidaError) {
		return responder(500, { erro: 'configuracao', detalhe: erro.message });
	}
	if (erro instanceof FonteError) {
		return responder(STATUS[erro.codigo] ?? 502, { erro: erro.codigo, detalhe: erro.detalhe });
	}
	return responder(500, { erro: 'notion-fora' });
}

function responder(status: number, corpo: ErroResposta): Response {
	// Só o código vai para o registro: a mensagem poderia trazer dados da tabela.
	if (status >= 500) console.error('erro', corpo.erro);
	return json(corpo, { status, headers: SEM_CACHE });
}
