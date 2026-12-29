import { Context, Effect, Layer, Schema } from 'effect';
import { StudioCMSSDKError } from '../../errors.js';
import type { DiffReturnType, diffItem, diffReturn, tsPageDataSelect } from '../../types.js';

/**
 * Utility function to handle errors in parser functions.
 *
 * @param _try - The function to execute that may throw an error.
 * @returns An effect that either yields the result of the function or a ParsersError.
 */
export const useParsersError = <T>(_try: () => T) =>
	Effect.try({
		try: _try,
		catch: (cause) => new StudioCMSSDKError({ cause }),
	});

/**
 * Interface defining the structure of the parsers module.
 */
export interface ParsersModule {
	/**
	 * Parses an unknown input and casts it to an array of numbers.
	 *
	 * @param ids - The unknown input to parse.
	 * @returns An effect that yields the parsed array of numbers or a parse error.
	 */
	parseIdNumberArray: (ids: unknown) => Effect.Effect<readonly number[], StudioCMSSDKError, never>;
	/**
	 * Parses an unknown input and casts it to an array of strings.
	 *
	 * @param ids - The unknown input to parse.
	 * @returns An effect that yields the parsed array of strings or a parse error.
	 */
	parseIdStringArray: (ids: unknown) => Effect.Effect<readonly string[], StudioCMSSDKError, never>;
	/**
	 * Fixes the diff items by parsing the `pageMetaData` field.
	 *
	 * @param items - The diff items to be fixed, can be a single item or an array.
	 * @returns An effect that yields the fixed diff items or a ParsersError.
	 */
	fixDiff: <T extends diffItem | diffItem[]>(
		items: T
	) => Effect.Effect<DiffReturnType<T>, StudioCMSSDKError, never>;
}

/**
 * Factory function to create the SDKParsers module.
 */
const makeSdkParsers = Effect.gen(function* () {
	const parseIdNumberArray = Effect.fn((ids: unknown) =>
		Schema.decodeUnknownEffect(Schema.Array(Schema.Number))(ids).pipe(
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		)
	);

	const parseIdStringArray = Effect.fn((ids: unknown) =>
		Schema.decodeUnknownEffect(Schema.Array(Schema.String))(ids).pipe(
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		)
	);

	const fixDiff = Effect.fn(<T extends diffItem | diffItem[]>(items: T) =>
		useParsersError(() => {
			if (Array.isArray(items)) {
				const toReturn: diffReturn[] = [];
				for (const { pageMetaData, ...rest } of items as diffItem[]) {
					toReturn.push({
						...rest,
						pageMetaData: pageMetaData as {
							start: tsPageDataSelect;
							end: tsPageDataSelect;
						},
					});
				}
				return toReturn as DiffReturnType<T>;
			}

			return {
				...items,
				pageMetaData: items.pageMetaData as {
					start: tsPageDataSelect;
					end: tsPageDataSelect;
				},
			} as DiffReturnType<T>;
		})
	);

	return {
		parseIdNumberArray,
		parseIdStringArray,
		fixDiff,
	};
});

/**
 * SDKParsers service class.
 */
export class SDKParsers extends Context.Service<SDKParsers, ParsersModule>()(
	'@withstudiocms/sdk/src/modules/util/parsers.SDKParsers'
) {
	/**
	 * Creates a Layer for the SDKParsers service.
	 */
	static Make = (): Layer.Layer<SDKParsers, never, never> => Layer.effect(this, makeSdkParsers);
}
