import type { APIContext } from 'astro';
import { Context, Data, Effect, Schema } from 'effect';

/**
 * A Context Reference for Astro API route locals.
 *
 * This context allows you to access the Astro API route context within your Effect handlers.
 * You can use this to access request-specific data, such as parameters, headers, or any other
 * information that is relevant to the current API route.
 */
export class AstroAPIContext extends Context.Reference<APIContext>(
	'effectify/astro/context.AstroAPIContext',
	{
		defaultValue: () => ({}) as APIContext,
	}
) {
	/**
	 * Creates a new `AstroAPIContext` from the given `APIContext`.
	 */
	static Make = (context: APIContext) => Context.make(AstroAPIContext, context);
}

/**
 * Error class for Astro API context related errors.
 */
export class AstroAPIContextError extends Data.TaggedError(
	'effectify/astro/context.AstroAPIContextError'
)<{
	message: string;
	cause?: unknown;
}> {}

/**
 * Reads and parses the JSON body from an API request within the given context.
 *
 * @template A - The expected type of the parsed JSON object.
 * @param context - An object containing the API request.
 * @returns An `Effect` that resolves with the parsed JSON object of type `A`, or fails with an `Error` if parsing fails.
 */
export const readAPIContextJson = <A>({
	request,
}: APIContext): Effect.Effect<A, AstroAPIContextError, never> =>
	Effect.tryPromise({
		try: () => request.json(),
		catch: (cause) =>
			new AstroAPIContextError({ message: 'Failed to parse JSON from Request', cause }),
	});

/**
 * Reads and parses the JSON body from an API request within the given `APIContext`.
 * Optionally validates and decodes the parsed JSON using a provided `Schema`.
 *
 * @typeParam A - The expected type of the decoded JSON object.
 * @typeParam E - The error type that may be returned by the schema decoder.
 * @typeParam R - The environment type required by the schema decoder.
 * @param context - The API context containing the request to read from.
 * @param schema - Optional schema to validate and decode the parsed JSON.
 * @returns An `Effect` that yields the decoded JSON object of type `A`, or throws an error if parsing or decoding fails.
 */
export const parseAPIContextJson = <A, E, R>(
	context: APIContext,
	schema?: Schema.Codec<A, E, R>
): Effect.Effect<A, AstroAPIContextError, R> =>
	Effect.gen(function* () {
		const json = yield* readAPIContextJson<A>(context);
		if (schema) return yield* Schema.decodeUnknownEffect(schema)(json);
		return json as A;
	}).pipe(
		Effect.catchTag('SchemaError', (error) =>
			Effect.fail(new AstroAPIContextError({ message: 'Failed to decode JSON', cause: error }))
		)
	);

/**
 * Reads and parses form data from the API context's request object.
 *
 * Wraps the asynchronous `request.formData()` call in an `Effect.tryPromise`,
 * providing error handling if parsing fails.
 *
 * @param context - The API context containing the request object.
 * @returns An `Effect` that resolves to the parsed form data, or an error if parsing fails.
 */
export const readAPIContextFormData = ({
	request,
}: APIContext): Effect.Effect<FormData, AstroAPIContextError, never> =>
	Effect.tryPromise({
		try: () => request.formData(),
		catch: (cause) =>
			new AstroAPIContextError({ message: 'Failed to parse formData from Request', cause }),
	});

/**
 * Parses form data from an `APIContext` into an object, optionally validating and decoding it using a provided schema.
 *
 * @template A - The type of the parsed object.
 * @template E - The error type for schema decoding.
 * @template R - The environment type required by the effect.
 * @param context - The API context containing the form data to parse.
 * @param schema - Optional schema to validate and decode the form data.
 * @returns An `Effect` that yields the parsed object of type `A`, or fails with an `Error` if parsing or decoding fails.
 */
export const parseAPIContextFormDataToObject = <A, E, R>(
	context: APIContext,
	schema?: Schema.Codec<A, E, R>
): Effect.Effect<A, AstroAPIContextError, R> =>
	Effect.gen(function* () {
		const formData = yield* readAPIContextFormData(context);
		const entries = Object.fromEntries(formData.entries());
		if (schema) return yield* Schema.decodeUnknownEffect(schema)(entries);
		return entries as A;
	}).pipe(
		Effect.catchTag('SchemaError', (error) =>
			Effect.fail(new AstroAPIContextError({ message: 'Failed to decode formData', cause: error }))
		)
	);

/**
 * Attempts to retrieve a string value from a FormData entry by key.
 * Returns an Effect that resolves to the string value if present and of type string,
 * or `null` if the entry is not a string.
 *
 * @param formData - The FormData object to extract the value from.
 * @param key - The key of the entry to retrieve.
 * @returns An Effect that resolves to the string value or `null`.
 */
export const parseFormDataEntryToString = (
	formData: FormData,
	key: string
): Effect.Effect<string | null, AstroAPIContextError, never> =>
	Effect.try({
		try: () => {
			const value = formData.get(key);
			if (typeof value !== 'string') {
				return null;
			}
			return value;
		},
		catch: (cause) =>
			new AstroAPIContextError({
				message: `Failed to parse FormData entry for key: ${key}`,
				cause,
			}),
	});
