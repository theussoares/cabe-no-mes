/** Texto para comparação: sem acento, em minúsculas e com espaços únicos. */
export function normalizar(texto: string): string {
	return texto
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.trim()
		.replace(/\s+/g, ' ');
}

/** O nome sem a observação entre parênteses no fim: "Internet (vence 10/12)" vira "internet". */
export function semObservacao(texto: string): string {
	const nome = normalizar(texto);
	return nome.replace(/\s*\([^()]*\)$/, '') || nome;
}
