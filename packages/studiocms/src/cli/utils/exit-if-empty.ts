import { Effect } from 'effect';
import { log } from 'effectify/clack';
import { CliContext } from './context';

/**
 * Exits the CLI if the provided array of items is empty.
 */
// biome-ignore lint/suspicious/noExplicitAny: this is a valid use case for explicit any
export const exitIfEmpty = Effect.fn(function* (items: any[], itemType: string) {
	if (items.length === 0) {
		yield* log.error(`No ${itemType} selected, exiting...`);
		const context = yield* CliContext;
		return yield* context.exit(0);
	}
});
