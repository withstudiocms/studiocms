import { detectPackageManager } from '@withstudiocms/cli-kit/context';
import { cancelMessage, getName } from '@withstudiocms/cli-kit/messages';
import { Context, Effect, Layer } from 'effect';
import { type ClackError, cancel, isCancel, type Task } from 'effectify/clack';
import { StudioCMSCliError } from '../errors';

/**
 * The base context for the CLI.
 */
export interface BaseContext {
	cwd: string;
	packageManager: string;
	username: string;
	tasks: Task[];
	pCancel(val: symbol): Effect.Effect<void, ClackError, never>;
	pOnCancel(): Effect.Effect<void, ClackError, never>;
	exit(code: number): Effect.Effect<void, never, never>;
}

/**
 * Creates the base CLI context.
 */
const makeCliContext = Effect.gen(function* () {
	const packageManager = yield* Effect.orElseSucceed(
		Effect.try({
			try: () => {
				const manager = detectPackageManager();
				if (manager) return manager;
				throw new Error('Failed to detect package manager, falling back to npm');
			},
			catch: (cause) =>
				new StudioCMSCliError({
					cause,
					message: 'Failed to detect package manager',
				}),
		}),
		() => 'npm'
	);

	const cwd = process.cwd();

	const username = yield* Effect.tryPromise({
		try: () => getName(),
		catch: (cause) =>
			new StudioCMSCliError({
				cause,
				message: 'Failed to get username',
			}),
	});

	const exit = (code: number) =>
		Effect.try({
			try: () => process.exit(code),
			catch: (cause) =>
				new StudioCMSCliError({ cause, message: `Failed to exit with code ${code}` }),
		}).pipe(Effect.catch(() => Effect.void));

	const context: BaseContext = {
		cwd,
		packageManager,
		username,
		tasks: [],
		pCancel: Effect.fn(function* (val: symbol) {
			const shouldCancel = yield* isCancel(val);
			if (shouldCancel) {
				yield* cancel(cancelMessage);
				return yield* exit(0);
			}
		}),
		pOnCancel: Effect.fn(function* () {
			yield* cancel(cancelMessage);
			return yield* exit(0);
		}),
		exit,
	};

	return context;
});

/**
 * The CliContext service provides access to the base CLI context.
 */
export class CliContext extends Context.Service<CliContext, BaseContext>()('CliContext') {
	/**
	 * Creates a Layer that provides the CliContext.
	 */
	static Make = (): Layer.Layer<CliContext, StudioCMSCliError, never> =>
		Layer.effect(this, makeCliContext);
}
