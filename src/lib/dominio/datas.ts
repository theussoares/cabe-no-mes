const formatoDia = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'America/Sao_Paulo',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

/** O dia de hoje em São Paulo, em `AAAA-MM-DD`, seja qual for o relógio do servidor. */
export function hojeEmSaoPaulo(agora: Date): string {
	return formatoDia.format(agora);
}

/** Dia do calendário, `dias` depois (ou antes, se negativo). */
export function somarDias(dia: string, dias: number): string {
	const data = new Date(`${dia}T00:00:00Z`);
	data.setUTCDate(data.getUTCDate() + dias);
	return data.toISOString().slice(0, 10);
}

/** Dia de uma data do Notion. Data sem hora não passa por fuso, para não voltar um dia. */
export function diaEmSaoPaulo(valor: string): string | null {
	const instante = new Date(valor);
	if (Number.isNaN(instante.getTime())) return null;
	if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
		// "2026-02-30" vira 2 de março no JavaScript; comparar de volta revela o dia inexistente.
		return instante.toISOString().startsWith(valor) ? valor : null;
	}
	return /^\d{4}-\d{2}-\d{2}T/.test(valor) ? hojeEmSaoPaulo(instante) : null;
}
