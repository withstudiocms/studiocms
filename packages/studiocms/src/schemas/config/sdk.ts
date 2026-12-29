import { Duration, Effect, Schema, SchemaGetter, Struct } from 'effect';
import { DefaultCacheLifetime } from '../../consts.js';

/**
 * Schema for the cache lifetime configuration, which is an optional duration that defaults to 5 minutes if not provided.
 */
export const LifeTimeSchema = Schema.DurationFromMillis.pipe(
	Schema.withDecodingDefault(Effect.succeed(Duration.toMillis(DefaultCacheLifetime))),
	Schema.withConstructorDefault(Effect.succeed(DefaultCacheLifetime))
).annotate({
	description: 'Cache Lifetime - The duration for which the cache is valid',
});

/**
 * Schema for the cache configuration, which can be either a boolean to enable/disable caching or an object to specify the cache lifetime.
 */
export const CacheConfigSchema = Schema.Union([
	Schema.Boolean,
	Schema.Struct({
		lifetime: LifeTimeSchema,
	}).mapFields(Struct.map(Schema.mutableKey)),
]).annotate({
	description: 'Cache Configuration - Allows enabling/disabling cache and setting cache lifetime',
});

/**
 * Default cache lifetime in milliseconds (5 minutes).
 */
export const InputSDKConfigSchema = Schema.Union([
	Schema.Boolean,
	Schema.Struct({
		cacheConfig: CacheConfigSchema,
	}).mapFields(Struct.map(Schema.mutableKey)),
]).annotate({
	description: 'SDK Configuration - Allows configuring the SDK with cache settings',
});

/**
 * Schema for the processed cache configuration, which has a boolean to indicate if caching is enabled and a number for the cache lifetime in milliseconds.
 */
export const OutputSDKConfigSchema = Schema.Struct({
	cacheConfig: Schema.Struct({
		lifetime: Schema.Number,
		enabled: Schema.Boolean,
	})
		.mapFields(Struct.map(Schema.mutableKey))
		.annotate({
			description:
				'Processed Cache Configuration - Contains the processed cache settings with lifetime in milliseconds and enabled status',
		}),
})
	.mapFields(Struct.map(Schema.mutableKey))
	.annotate({
		description:
			'Processed SDK Configuration - The resulting configuration after processing the input SDK configuration',
	});

/**
 * Gets the default cache configuration based on whether caching is enabled or not.
 *
 * @param enabled - A boolean indicating whether caching is enabled or not.
 * @returns An object containing the cache configuration with lifetime in milliseconds and enabled status.
 */
export const getDefaultCacheConfig = (enabled: boolean) => ({
	cacheConfig: {
		lifetime: Duration.toMillis(DefaultCacheLifetime),
		enabled,
	},
});

/**
 * Processes the input SDK configuration and returns the processed cache configuration.
 */
export const SDKConfigSchema = InputSDKConfigSchema.pipe(
	Schema.decodeTo(OutputSDKConfigSchema, {
		decode: SchemaGetter.transform((input) => {
			if (typeof input === 'boolean') {
				return getDefaultCacheConfig(input);
			}
			if (typeof input.cacheConfig === 'boolean') {
				return getDefaultCacheConfig(input.cacheConfig);
			}
			return {
				cacheConfig: {
					enabled: true,
					lifetime: input.cacheConfig?.lifetime
						? Duration.toMillis(input.cacheConfig.lifetime)
						: Duration.toMillis(DefaultCacheLifetime),
				},
			};
		}),
		encode: SchemaGetter.transform((output) => ({
			cacheConfig: {
				lifetime: Duration.millis(output.cacheConfig.lifetime),
			},
		})),
	})
).annotate({
	title: 'SDK Configuration',
	description: 'Configuration options related to the SDK, including cache settings',
	identifier: 'SDKConfig',
});

/**
 * Type for the SDK configuration.
 */
export type SDKConfig = typeof SDKConfigSchema.Encoded;

/**
 * Resolved type for the SDK configuration.
 */
export type SDKConfigResolved = typeof SDKConfigSchema.Type;
