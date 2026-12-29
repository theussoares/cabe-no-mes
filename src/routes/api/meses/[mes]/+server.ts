import { json } from '@sveltejs/kit';
import { hojeEmSaoPaulo } from '#lib/dominio/datas.ts';
import { MesInvalidoError, MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { criarServico, responderErro, SEM_CACHE } from '#lib/server/app.ts';
import { FonteError } from '#lib/server/erros.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	try {
		const agora = new Date();
		const mes = mesPermitido(params.mes, agora);
		return json(await criarServico(() => agora).resumir(mes), { headers: SEM_CACHE });
	} catch (erro) {
		return responderErro(erro instanceof MesInvalidoError ? new FonteError('mes-invalido') : erro);
	}
};

/** O app só mostra o mês atual e os vizinhos. */
function mesPermitido(texto: string, agora: Date): MesReferencia {
	const mes = MesReferencia.de(texto);
	const atual = MesReferencia.doDia(hojeEmSaoPaulo(agora));
	if (![atual.anterior, atual, atual.proximo].some((m) => m.igual(mes))) {
		throw new MesInvalidoError(texto);
	}
	return mes;
}
