import { expect, test } from 'vitest';
import type { RevisarDTO } from '#lib/contrato.ts';
import { MesReferencia } from '#lib/dominio/MesReferencia.ts';
import { ResumoMesService } from '#lib/server/ResumoMesService.ts';
import { FakeLancamentoRepository } from '#lib/server/repositorio/FakeLancamentoRepository.ts';
import type {
	LancamentoRepository,
	LancamentosDoMes
} from '#lib/server/repositorio/LancamentoRepository.ts';
import { lanc } from '#lib/teste/lanc.ts';

const HOJE = '2026-12-15';
const relogio = () => new Date(`${HOJE}T15:00:00Z`);
const servico = (repo: LancamentoRepository = new FakeLancamentoRepository(HOJE)) =>
	new ResumoMesService(repo, relogio);

const fixa = (descricao: string, data: string) =>
	lanc('saida', 100, false, data, { descricao, fixa: true });
const linha = (descricao: string): RevisarDTO => ({ id: 'r', descricao, motivo: 'Sem valor' });

/** Repositório de teste: devolve o que for combinado para cada mês. */
const repositorio = (meses: Record<string, LancamentosDoMes>): LancamentoRepository => ({
	listarPorMes: (mes) =>
		mes.texto in meses
			? Promise.resolve(meses[mes.texto])
			: Promise.reject(new Error(`sem ${mes.texto}`))
});

test.each([
	['2026-11', 550000, 407000, 143000],
	['2026-12', 580000, 380000, 200000],
	['2027-01', 500000, 390000, 110000]
])('demonstração de %s', async (mes, entradas, despesas, sobra) => {
	const { resumo } = await servico().resumir(MesReferencia.de(mes));
	expect(resumo).toMatchObject({ entradas, despesas, sobra });
});

test('demonstração funciona no fim de um mês curto', async () => {
	const repo = new FakeLancamentoRepository('2027-02-28');
	const { lancamentos } = await repo.listarPorMes(MesReferencia.de('2027-02'));
	expect(lancamentos.every((l) => l.data <= '2027-02-28')).toBe(true);
});

test('ordena por data e marca atraso', async () => {
	const r = await servico().resumir(MesReferencia.de('2026-12'));
	expect(r.lancamentos.map((l) => l.data)).toEqual(r.lancamentos.map((l) => l.data).toSorted());
	expect(r.lancamentos.filter((l) => l.atrasado).map((l) => l.descricao)).toEqual(['Energia']);
	expect(r.revisar[0].motivo).toBe('Sem valor');
	expect(r).toMatchObject({
		mes: '2026-12',
		situacao: 'atual',
		buscadoEm: '2026-12-15T15:00:00.000Z'
	});
});

test('avisa fixa que falta no próximo mês, sem se confundir com acento', async () => {
	const repo = repositorio({
		'2026-12': {
			lancamentos: [
				fixa('Água', '2026-12-05'),
				fixa('Internet', '2026-12-10'),
				fixa('Cartão', '2026-12-12'),
				fixa('cartao', '2026-12-20'),
				lanc('saida', 50, true, '2026-12-11', { descricao: 'Jantar' }),
				lanc('entrada', 900, true, '2026-12-01', { descricao: 'Salário', fixa: true })
			],
			revisar: []
		},
		'2027-01': { lancamentos: [fixa('agua', '2027-01-05')], revisar: [linha('INTERNET')] }
	});
	const faltando = async (mes: string) =>
		(await servico(repo).resumir(MesReferencia.de(mes))).fixasFaltando;
	expect(await faltando('2027-01')).toEqual(['Cartão']);
	expect(await faltando('2026-12')).toEqual([]);
});

test('a observação entre parênteses no fim do nome pode mudar de um mês para o outro', async () => {
	const repo = repositorio({
		'2026-12': {
			lancamentos: [
				fixa('Internet (vence 10/12)', '2026-12-10'),
				fixa('Plano (linha A)', '2026-12-11'),
				fixa('Plano (linha B)', '2026-12-11'),
				fixa('Curso (1/2)', '2026-12-12'),
				fixa('(sem nome)', '2026-12-13'),
				fixa('Garagem (vaga 1)', '2026-12-14'),
				fixa('Garagem (vaga 2)', '2026-12-14')
			],
			revisar: []
		},
		'2027-01': {
			lancamentos: [
				fixa('Internet', '2027-01-10'),
				fixa('Plano (linha B)', '2027-01-11'),
				fixa('(outra)', '2027-01-13'),
				fixa('Garagem', '2027-01-14'),
				fixa('Garagem', '2027-01-14')
			],
			revisar: [linha('Curso (2/2)')]
		}
	});
	const { fixasFaltando } = await servico(repo).resumir(MesReferencia.de('2027-01'));
	// Uma linha de janeiro só responde por uma conta de dezembro.
	expect(fixasFaltando).toEqual(['Plano (linha A)', '(sem nome)']);
});

test('se o mês atual não puder ser lido, o próximo falha em vez de esconder o aviso', async () => {
	const repo = repositorio({ '2027-01': { lancamentos: [], revisar: [] } });
	await expect(servico(repo).resumir(MesReferencia.de('2027-01'))).rejects.toThrow('sem 2026-12');
});
