import { Context, Data, Effect, Layer } from 'effect';

/**
 * Options for controlling the behavior of the merge function.
 */
export interface MergeOptions {
	/**
	 * Custom function to merge arrays. If not provided, arrays are concatenated by default.
	 */
	mergeArrays?: (arrays: readonly (readonly unknown[])[]) => readonly unknown[];
	/**
	 * Maximum depth for recursive merging. Defaults to 1000.
	 */
	maxDepth?: number;
}

/**
 * Represents an empty object type.
 */
type EmptyObject = Record<never, never>;

/**
 * Determines if a value is a plain record (i.e., an object literal) excluding arrays, functions, and built-in types.
 */
type IsPlainRecord<Value> = Value extends object
	? Value extends
			| readonly unknown[]
			| ((...args: never[]) => unknown)
			| Date
			| RegExp
			| Error
			| PromiseLike<unknown>
			| Map<unknown, unknown>
			| Set<unknown>
			| WeakMap<object, unknown>
			| WeakSet<object>
		? false
		: true
	: false;

/**
 * Determines the optional keys in the merged record of A and B.
 */
type OptionalKeys<A, B> = {
	[K in keyof A | keyof B]: string extends K
		? never
		: number extends K
			? never
			: K extends keyof A
				? K extends keyof B
					? EmptyObject extends Pick<A, K & keyof A>
						? EmptyObject extends Pick<B, K & keyof B>
							? K
							: never
						: never
					: EmptyObject extends Pick<A, K & keyof A>
						? K
						: never
				: K extends keyof B
					? EmptyObject extends Pick<B, K & keyof B>
						? K
						: never
					: never;
}[keyof A | keyof B];

/**
 * Determines the merged value for a specific key K in the merged record of A and B, considering custom array handling.
 */
type MergedRecordValue<A, B, K extends keyof A | keyof B, CustomArray> = K extends keyof A
	? K extends keyof B
		? MergeTuple<readonly [A[K], B[K]], CustomArray>
		: A[K]
	: K extends keyof B
		? B[K]
		: never;

/**
 * Represents the merged record of A and B, considering optional keys and custom array handling.
 */
type MergeRecords<A, B, CustomArray> = {
	-readonly [K in Exclude<keyof A | keyof B, OptionalKeys<A, B>>]-?: MergedRecordValue<
		A,
		B,
		K,
		CustomArray
	>;
} & {
	-readonly [K in OptionalKeys<A, B>]?: MergedRecordValue<A, B, K, CustomArray>;
};

/**
 * Determines the merged result of a pair of values, considering custom array handling and various types.
 */
type MergePair<A, B, CustomArray> = unknown extends A
	? unknown
	: unknown extends B
		? unknown
		: A extends undefined
			? B
			: B extends undefined
				? A
				: A extends readonly unknown[]
					? B extends readonly unknown[]
						? [CustomArray] extends [never]
							? Array<A[number] | B[number]>
							: CustomArray
						: B
					: A extends Set<infer AValue>
						? B extends Set<infer BValue>
							? Set<AValue | BValue>
							: B
						: A extends Map<infer AKey, infer AValue>
							? B extends Map<infer BKey, infer BValue>
								? Map<AKey | BKey, AValue | BValue | MergePair<AValue, BValue, CustomArray>>
								: B
							: IsPlainRecord<A> extends true
								? IsPlainRecord<B> extends true
									? MergeRecords<A, B, CustomArray>
									: B
								: B;

/**
 * Recursively merges a tuple of values, considering custom array handling.
 */
type MergeTuple<
	Values extends readonly unknown[],
	CustomArray,
	Accumulator = undefined,
> = Values extends readonly [infer Head, ...infer Tail]
	? MergeTuple<Tail, CustomArray, MergePair<Accumulator, Head, CustomArray>>
	: Accumulator;

/**
 * Determines the final merged result of an array of values, considering custom array handling.
 */
type MergeResult<Values extends readonly unknown[], CustomArray> = number extends Values['length']
	? MergePair<Values[number], Values[number], CustomArray>
	: MergeTuple<Values, CustomArray>;

/**
 * Determines the result type of merging arrays according to the provided merge options.
 */
type MergeArrayResult<Options> = Options extends {
	mergeArrays: (arrays: readonly (readonly unknown[])[]) => infer Result;
}
	? Result extends readonly unknown[]
		? Result
		: never
	: never;

/** Type of the callable merge function, including the inferred result of each merge. */
export type MergeFunction<Options = Record<never, never>> = <
	const Values extends readonly unknown[],
>(
	...values: Values
) => MergeResult<Values, MergeArrayResult<Options>>;

/**
 * Error class representing failures during the merge process.
 */
export class MergeError extends Data.TaggedError('effectify/merge.MergeError')<{
	message: string;
	cause?: unknown;
}> {}

/**
 * Checks if a value is a plain record (i.e., an object literal).
 */
const isPlainRecord = (value: unknown): value is Record<PropertyKey, unknown> => {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
};

/**
 * Retrieves the enumerable keys of an object, including symbol keys.
 */
const enumerableKeys = (value: object): PropertyKey[] => [
	...Object.keys(value),
	...Object.getOwnPropertySymbols(value).filter((key) =>
		Object.prototype.propertyIsEnumerable.call(value, key)
	),
];

/**
 * Defines a property on an object with standard descriptors.
 */
const setOwn = (target: Record<PropertyKey, unknown>, key: PropertyKey, value: unknown) => {
	Object.defineProperty(target, key, {
		value,
		configurable: true,
		enumerable: true,
		writable: true,
	});
};

/**
 * Recursively merges an array of values according to the provided options.
 */
const mergeValues = (values: readonly unknown[], options: MergeOptions, depth = 0): unknown => {
	const presentValues = values.filter((value) => value !== undefined);
	if (presentValues.length === 0) return undefined;
	if (depth > (options.maxDepth ?? 1000)) {
		throw new RangeError(`Maximum merge depth of ${options.maxDepth ?? 1000} exceeded`);
	}

	if (presentValues.every(Array.isArray)) {
		const arrays = presentValues as unknown[][];
		return options.mergeArrays ? options.mergeArrays(arrays) : arrays.flat();
	}

	if (presentValues.every(isPlainRecord)) {
		const records = presentValues as Array<Record<PropertyKey, unknown>>;
		const keys = new Set(records.flatMap(enumerableKeys));
		const result: Record<PropertyKey, unknown> = {};
		for (const key of keys) {
			const propertyValues = records
				.filter((record) => Object.prototype.propertyIsEnumerable.call(record, key))
				.map((record) => record[key]);
			setOwn(result, key, mergeValues(propertyValues, options, depth + 1));
		}
		return result;
	}

	if (presentValues.every((value) => value instanceof Set)) {
		const result = new Set<unknown>();
		for (const value of presentValues as Set<unknown>[]) {
			for (const item of value) result.add(item);
		}
		return result;
	}

	if (presentValues.every((value) => value instanceof Map)) {
		const maps = presentValues as Map<unknown, unknown>[];
		const keys = new Set(maps.flatMap((map) => [...map.keys()]));
		const result = new Map<unknown, unknown>();
		for (const key of keys) {
			const mappedValues = maps.filter((map) => map.has(key)).map((map) => map.get(key));
			result.set(key, mergeValues(mappedValues, options, depth + 1));
		}
		return result;
	}

	return presentValues[presentValues.length - 1];
};

/**
 * Converts a thrown error into a MergeError with a prefixed message.
 */
const toMergeError = (prefix: string, cause: unknown): MergeError =>
	new MergeError({
		message: `${prefix}: ${cause instanceof Error ? cause.message : String(cause)}`,
		cause,
	});

/**
 * Runs a callback with a recursive merge function and maps thrown errors to MergeError.
 * Arrays concatenate by default; `mergeArrays` can provide a different policy.
 */
export const merge = <A, const Options extends MergeOptions = Record<never, never>>(
	fn: (merge: MergeFunction<Options>) => A,
	options?: Options & MergeOptions
): Effect.Effect<A, MergeError> =>
	Effect.try({
		try: () =>
			fn(
				(...values) =>
					mergeValues(values, options ?? {}) as MergeResult<
						typeof values,
						MergeArrayResult<Options>
					>
			),
		catch: (cause) => toMergeError('Failed to run merge', cause),
	});

/**
 * Merges sources into a target record while preserving the target reference.
 */
export const mergeInto = <
	Target extends Record<string, unknown>,
	const Sources extends readonly unknown[],
	const Options extends MergeOptions = Record<never, never>,
>(
	target: Target,
	sources: Sources,
	options?: Options & MergeOptions
): Effect.Effect<
	MergeResult<readonly [Target, ...Sources], MergeArrayResult<Options>>,
	MergeError
> =>
	Effect.try({
		try: () => {
			const merged = mergeValues([target, ...sources], options ?? {});
			if (!isPlainRecord(merged)) {
				throw new TypeError('mergeInto requires a plain record target');
			}
			for (const key of enumerableKeys(target)) delete target[key as keyof Target];
			for (const key of enumerableKeys(merged)) setOwn(target, key, merged[key]);
			return target as MergeResult<readonly [Target, ...Sources], MergeArrayResult<Options>>;
		},
		catch: (cause) => toMergeError('Failed to run mergeInto', cause),
	});

/**
 * Service interface providing the merge utilities.
 */
export interface MergeService {
	/**
	 * Standalone merge utility.
	 */
	readonly merge: typeof merge;
	/**
	 * Merges sources into a target record while preserving the target reference.
	 */
	readonly mergeInto: typeof mergeInto;
}

/**
 * Merge service implementation.
 */
export class Merge extends Context.Service<Merge, MergeService>()('effectify/merge.Merge') {
	/**
	 * Creates a layer providing the merge service.
	 */
	static Make = (): Layer.Layer<Merge> => Layer.succeed(this, { merge, mergeInto });
}
