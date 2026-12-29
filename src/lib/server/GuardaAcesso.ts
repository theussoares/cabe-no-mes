import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

interface OpcoesGuarda {
	modo: string;
	desenvolvimento: boolean;
	/** Endereço do time no Access, como `https://time.cloudflareaccess.com`. */
	dominio: string;
	/** Código do aplicativo no Access. */
	aud: string;
	chaves?: JWTVerifyGetKey;
}

/** Decide quem entra. Na dúvida, recusa. */
export class GuardaAcesso {
	readonly #livre: boolean;
	readonly #dominio: string;
	readonly #aud: string;
	#chaves: JWTVerifyGetKey | undefined;

	constructor({ modo, desenvolvimento, dominio, aud, chaves }: OpcoesGuarda) {
		this.#livre = modo === 'demo' || desenvolvimento;
		this.#dominio = dominio.trim().replace(/\/+$/, '');
		this.#aud = aud.trim();
		this.#chaves = chaves;
	}

	async autorizar(pedido: Request): Promise<boolean> {
		if (this.#livre) return true;
		const token = pedido.headers.get('cf-access-jwt-assertion');
		if (!token || !this.#dominio || !this.#aud) return false;
		try {
			this.#chaves ??= createRemoteJWKSet(new URL(`${this.#dominio}/cdn-cgi/access/certs`));
			await jwtVerify(token, this.#chaves, {
				issuer: this.#dominio,
				audience: this.#aud,
				algorithms: ['RS256']
			});
			return true;
		} catch {
			return false;
		}
	}
}
