import type { BinaryLike, ScryptOptions } from 'node:crypto';
import { Brand, Context, Effect, Layer } from 'effect';
import {
	Scrypt as EffectifyScrypt,
	ScryptConfigOptions as EffectifyScryptConfigOptions,
	type ScryptError,
} from 'effectify/scrypt';

export { ScryptError } from 'effectify/scrypt';

/**
 * Configuration options for the Scrypt key derivation function.
 *
 * @remarks
 * This type is branded to ensure type safety and prevent accidental misuse.
 *
 * @property encryptionKey - The secret key used for encryption.
 * @property keylen - The desired length of the derived key in bytes.
 * @property options - Additional options for the Scrypt algorithm.
 */
export type ScryptConfigOptions = {
	encryptionKey: BinaryLike;
	keylen: number;
	options: ScryptOptions;
} & Brand.Brand<'@withstudiocms/auth-kit/src/utils/scrypt.ScryptConfigOptions'>;

/**
 * Represents the configuration options for the Scrypt algorithm.
 * This is a nominal type to ensure type safety when working with Scrypt configurations.
 *
 * @remarks
 * The `Brand.nominal` utility is used to create a unique type that cannot be
 * accidentally substituted with other types, even if they have the same structure.
 *
 * @example
 * ```typescript
 * const config: ScryptConfigOptions = {
 *   encryptionKey: 'my-secret-key',
 *   keylen: 64,
 *   options: { N: 16384, r: 8, p: 1 },
 * };
 * ```
 */
export const ScryptConfigOptions = Brand.nominal<ScryptConfigOptions>();

/**
 * Context for Scrypt configuration.
 *
 * This context holds the Scrypt configuration options and provides a way to access them
 * throughout the application.
 *
 * @extends Context.Tag
 * @template {ScryptConfig} - The type of the context.
 */
export class ScryptConfig extends Context.Service<ScryptConfig, ScryptConfigOptions>()(
	'@withstudiocms/auth-kit/src/utils/scrypt.ScryptConfig'
) {
	static Make = (opts: ScryptConfigOptions) => Layer.succeed(this, ScryptConfigOptions(opts));
}

/**
 * Interface for the Scrypt service.
 *
 * This interface defines the contract for the Scrypt service, specifying the methods
 * that must be implemented.
 */
export interface ScryptService {
	run: (password: BinaryLike) => Effect.Effect<Buffer<ArrayBufferLike>, ScryptError, never>;
}

/**
 * Effect for creating the Scrypt service.
 *
 * This effect generates the Scrypt service by obtaining the configuration from the context,
 * effectifying it, and then creating the live service.
 */
const scryptServiceEffect = Effect.fn(
	'@withstudiocms/auth-kit/src/utils/scrypt.scryptServiceEffect'
)(function* () {
	const config = yield* ScryptConfig;
	const effectifyConfig = EffectifyScryptConfigOptions(config);
	const liveService = EffectifyScrypt.Make(effectifyConfig);
	const scrypt = yield* EffectifyScrypt.pipe(Effect.provide(liveService));

	return {
		run: (password: BinaryLike) => scrypt(password, config.encryptionKey),
	};
});

/**
 * Scrypt service for key derivation.
 *
 * This service provides methods to derive keys using the Scrypt algorithm.
 * It uses the configuration provided by the ScryptConfig context.
 */
export class Scrypt extends Context.Service<Scrypt, ScryptService>()(
	'@withstudiocms/auth-kit/src/utils/scrypt.Scrypt'
) {
	/**
	 * Creates a live layer for the Scrypt service with the specified configuration options.
	 *
	 * @param opts - The configuration options for the Scrypt service.
	 * @returns A Layer that provides the Scrypt service.
	 */
	static Make = (opts: ScryptConfigOptions): Layer.Layer<Scrypt, never, never> =>
		Layer.effect(this, scryptServiceEffect()).pipe(Layer.provide(ScryptConfig.Make(opts)));
}
