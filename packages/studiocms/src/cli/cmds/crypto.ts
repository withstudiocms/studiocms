import fs from 'node:fs';
import { styleText } from 'node:util';
import {
	StudioCMSColorway,
	StudioCMSColorwayBg,
	StudioCMSColorwayInfoBg,
} from '@withstudiocms/cli-kit/colors';
import { boxen, label } from '@withstudiocms/cli-kit/messages';
import { Effect, Redacted, Schema } from 'effect';
import { Command } from 'effect/cli';
import { Jwk, Jwt } from 'effect/jose';
import { intro, log, outro, spinner } from 'effectify/clack';
import { cryptoJwtCmdArgs } from '../args';
import { StudioCMSCliError } from '../errors';
import { convertJwtToBase64Url } from '../utils/convert-jwt';
import { dateAdd } from '../utils/date-add';

/**
 * Schema for JWT claims.
 */
const JwtClaims = Schema.Struct({
	sub: Schema.String,
	iss: Schema.String,
	iat: Schema.Number,
	exp: Schema.Number,
});

/**
 * Command for generating a JSON Web Token.
 */
const genJwtCmd = Command.make(
	'gen-jwt',
	cryptoJwtCmdArgs,
	Effect.fn(function* ({ debug, keyFile, expire }) {
		if (expire < 0) {
			return yield* new StudioCMSCliError({ message: 'Expiration must be greater than 0' });
		}

		if (debug) {
			yield* Effect.all([
				Effect.logDebug('Debug mode enabled'),
				Effect.logDebug(`Key file: ${keyFile}`),
				Effect.logDebug(`Expiration: ${expire}`),
			]);
		}

		if (debug) yield* Effect.logDebug('Init complete, starting...');

		yield* intro(label('StudioCMS Crypto: Generate JWT', StudioCMSColorwayBg, 'bold'));

		const spin = yield* spinner();

		yield* spin.start('Getting Key from keyFile');

		if (debug) yield* Effect.logDebug(`Key file path: ${keyFile}`);
		if (debug) yield* Effect.logDebug(`Key file exists: ${fs.existsSync(keyFile)}`);
		if (debug) yield* Effect.logDebug(`Key file is a file: ${fs.statSync(keyFile).isFile()}`);

		// Replace actual newlines with escaped newlines for the JWT generator
		const keyString = yield* Effect.try({
			try: () => fs.readFileSync(keyFile, 'utf8'),
			catch: (cause) => new StudioCMSCliError({ message: 'Failed to read key file', cause }),
		}).pipe(
			Effect.catch((cause) =>
				spin.stop('Failed to read key file').pipe(Effect.flatMap(() => Effect.fail(cause)))
			)
		);

		if (debug) yield* Effect.logDebug(`Key string: ${keyString}`);

		if (!keyString) {
			yield* spin.stop('Key not found, or invalid');
			return yield* new StudioCMSCliError({ message: 'Key not found, or invalid' });
		}

		const NOW = new Date();
		const expirationDate = yield* dateAdd(NOW, 'second', expire);

		const jwt = yield* Jwk.importPkcs8(Redacted.make(keyString), 'EdDSA').pipe(
			Effect.mapError(
				(cause) => new StudioCMSCliError({ message: 'Failed to import PKCS8 key', cause })
			),
			Effect.catch((cause) =>
				spin.stop('Failed to import PKCS8 key').pipe(Effect.flatMap(() => Effect.fail(cause)))
			),
			Effect.flatMap((privateKey) =>
				Jwt.sign(
					JwtClaims,
					{
						sub: 'libsql-client',
						iss: 'admin',
						iat: Math.floor(NOW.getTime() / 1000),
						exp: Math.floor(expirationDate.getTime() / 1000),
					},
					privateKey,
					{ typ: 'JWT' }
				)
			),
			Effect.mapError(
				(cause) => new StudioCMSCliError({ message: 'Failed to generate JWT', cause })
			),
			Effect.catch((cause) =>
				spin.stop('Failed to generate JWT').pipe(Effect.flatMap(() => Effect.fail(cause)))
			),
			Effect.map(Redacted.value)
		);

		const base64UrlJwt = yield* convertJwtToBase64Url(jwt);

		yield* spin.stop('Token Generated.');

		yield* log.success(
			boxen(styleText('bold', `${label('Token Generated!', StudioCMSColorwayInfoBg, 'bold')}`), {
				ln1: 'Your new Token has been generated successfully:',
				ln3: `Token: ${styleText('magenta', jwt)}`,
				ln5: `Base64Url Token: ${styleText('blue', base64UrlJwt)}`,
			})
		);

		yield* outro(
			`${label('You can now use this token where needed.', StudioCMSColorwayBg, 'bold')} Stuck? Join us on Discord at ${StudioCMSColorway(styleText(['bold', 'underline'], 'https://chat.studiocms.dev'))}`
		);
	})
).pipe(Command.withDescription('Generate a JWT token from a keyfile'));

/**
 * Crypto command for performing cryptographic operations.
 */
export const cryptoCmd = Command.make('crypto').pipe(
	Command.withDescription('Crypto Utilities for StudioCMS Security'),
	Command.withSubcommands([genJwtCmd])
);
