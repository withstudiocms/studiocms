import {
	deepmergeCustom as _deepmergeCustomSrc,
	type deepmerge as _deepmergeSrc,
	type DeepMergeBuiltInMetaData,
	type DeepMergeOptions,
} from 'deepmerge-ts';
import { Context, Data, Effect, Layer } from 'effect';

/**
 * Error class representing failures in deep merge operations.
 *
 * @deprecated Use the new merge utilities instead.
 */
export class DeepmergeError extends Data.TaggedError('DeepmergeError')<{
	message: string;
	cause?: unknown;
}> {}

/**
 * Provides a custom deep merge utility within an Effect context.
 *
 * This function wraps a callback that receives the internal `_deepmergeCustom` function,
 * executing it within an Effect, and handling any thrown errors by wrapping them in a new Error
 * with a descriptive message.
 *
 * @typeParam T - The return type of the callback function.
 * @param fn - A callback function that receives the `_deepmergeCustom` function and returns a value of type `T`.
 * @returns An Effect that attempts to execute the callback and captures any errors.
 *
 * @deprecated Use the new merge utilities instead.
 */
export const deepmergeCustom = Effect.fn(<T>(fn: (deepmerge: typeof _deepmergeCustomSrc) => T) =>
	Effect.try({
		try: () => fn(_deepmergeCustomSrc),
		/* v8 ignore next 4 */
		catch: (cause) =>
			new DeepmergeError({
				message: `Failed to run deepmerge callback: ${cause instanceof Error ? cause.message : String(cause)}`,
				cause,
			}),
	})
);

/**
 * Runs a function with a custom deepmerge implementation within an Effect context.
 *
 * @template T The return type of the provided function.
 * @param fn - A function that receives the custom deepmerge function and returns a value of type T.
 * @param opts - Optional deep merge options to customize the merging behavior.
 * @returns An Effect that yields the result of the provided function or throws an error if the operation fails.
 *
 * @example
 * ```typescript
 * const result = yield* deepmerge((merge) => merge(obj1, obj2));
 * ```
 *
 * @deprecated Use the new merge utilities instead.
 */
export const deepmerge = Effect.fn(function* <T>(
	fn: (deepmerge: typeof _deepmergeSrc) => T,
	opts: DeepMergeOptions<DeepMergeBuiltInMetaData, Readonly<Record<PropertyKey, unknown>>> = {}
) {
	const _deepmerge = yield* deepmergeCustom((merge) => merge(opts));

	return yield* Effect.try({
		try: () => fn(_deepmerge),
		catch: (cause) =>
			new DeepmergeError({
				message: `Failed to run deepmerge: ${cause instanceof Error ? cause.message : String(cause)}`,
				cause,
			}),
	});
});

/**
 * Interface representing the Deepmerge service.
 *
 * @deprecated Use the new merge utilities instead.
 */
export interface DeepmergeService {
	custom: typeof deepmergeCustom;
	merge: typeof deepmerge;
}

/**
 * Effect that provides the Deepmerge service.
 *
 * @deprecated Use the new merge utilities instead.
 */
const deepmergeEffect: Effect.Effect<DeepmergeService, never, never> = Effect.succeed({
	custom: deepmergeCustom,
	merge: deepmerge,
});

/**
 * Deepmerge layer for effectful dependency injection.
 *
 * This layer provides the `Deepmerge` service with its associated effect.
 *
 * @deprecated Use the new merge utilities instead.
 */
export class Deepmerge extends Context.Service<Deepmerge, DeepmergeService>()('Deepmerge') {
	static Make = () => Layer.effect(Deepmerge, deepmergeEffect);
}
