import { type BinaryLike, type ScryptOptions, scrypt } from 'node:crypto';
import { Brand, Context, Data, Effect, Layer } from 'effect';

/**
 * Represents an error specific to the Scrypt operation.
 *
 * This class extends a tagged error to provide additional context
 * about errors that occur during Scrypt-related operations.
 *
 * @extends Data.TaggedError
 */
export class ScryptError extends Data.TaggedError('effectify/scrypt.ScryptError')<{
	error: unknown;
}> {}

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
	readonly keylen: number;
	readonly options: ScryptOptions;
} & Brand.Brand<'effectify/scrypt.ScryptConfigOptions'>;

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
	'effectify/scrypt.ScryptConfig'
) {
	static Make = (options: ScryptConfigOptions) => Layer.succeed(this, ScryptConfigOptions(options));
}

/**
 * Service interface for the Scrypt operation.
 *
 * This type defines the function signature for the Scrypt service, which takes a password and salt
 * and returns an effect that produces a derived key or fails with a ScryptError.
 */
export type ScryptService = (
	password: BinaryLike,
	salt: BinaryLike
) => Effect.Effect<Buffer<ArrayBufferLike>, ScryptError, never>;

/**
 * Creates a callback-based Scrypt function using the provided configuration options.
 *
 * @param config - The Scrypt configuration options.
 * @returns A function that takes a password and salt and returns an effect producing the derived key.
 */
const scryptCallback =
	({ keylen, options }: ScryptConfigOptions) =>
	(password: BinaryLike, salt: BinaryLike) =>
		Effect.callback<Buffer, ScryptError>((resume) => {
			try {
				scrypt(password, salt, keylen, options, (err, key) => {
					if (err) {
						resume(Effect.fail(new ScryptError({ error: err })));
					} else {
						resume(Effect.succeed(key));
					}
				});
			} catch (error) {
				resume(Effect.fail(new ScryptError({ error })));
			}
		});

/**
 * Creates an effect-based Scrypt function using the current Scrypt configuration.
 *
 * @returns An effect that produces the Scrypt service function.
 */
const scryptEffect = Effect.gen(function* () {
	const config = yield* ScryptConfig;
	return Effect.fn('effectify/scrypt.Scrypt.run')(scryptCallback(config));
});

/**
 * Context for the Scrypt service.
 *
 * This context provides access to the Scrypt service, which allows performing the Scrypt key derivation operation.
 *
 * @extends Context.Service
 * @template {Scrypt} - The type of the context service.
 */
export class Scrypt extends Context.Service<Scrypt, ScryptService>()('effectify/scrypt.Scrypt') {
	/**
	 * Creates a layer that provides the Scrypt service using the given configuration options.
	 *
	 * @param opts - The Scrypt configuration options.
	 * @returns A layer that provides the Scrypt service.
	 */
	static Make = (opts: ScryptConfigOptions): Layer.Layer<Scrypt, never, never> =>
		Layer.effect(Scrypt, scryptEffect).pipe(Layer.provide(ScryptConfig.Make(opts)));
}
