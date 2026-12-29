import { Effect } from 'effect';
import { NotFound } from 'effect/http-api/HttpApiError';

/**
 * Checks if a value is true and returns an effect.
 * If the value is false, it returns a NotFound error.
 */
export const isValueTrueOrNotFound = (value: boolean): Effect.Effect<void, NotFound, never> =>
	value ? Effect.void : Effect.fail(new NotFound());
