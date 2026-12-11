/** biome-ignore-all lint/suspicious/noConfusingVoidType: The return type of Effect.Effect<void, ...> is intentionally used to represent an effect that does not produce a meaningful value, only potential errors. */
import type {
	AstroIntegration,
	AstroIntegrationLogger,
	BaseIntegrationHooks,
	HookParameters,
	InjectedScriptStage,
} from 'astro';
import { Data, Effect, Result, Schema } from 'effect';
import { type Imports, virtualImportsPlugin } from './_internal/virtualImportsPlugin';

export type { Imports, VirtualImport } from './_internal/virtualImportsPlugin';

/**
 * Defines a type for errors that can occur during the setup of an Astro integration, including invalid options and errors in any of the integration hooks.
 */
export type EffectifyIntegrationErrorOptions = 'integration:options' | keyof BaseIntegrationHooks;

/**
 * A custom error class for handling errors related to the setup and execution of Astro integrations defined using the `defineIntegration` function. This error can capture issues such as invalid options provided to the integration or errors that occur within any of the integration hooks.
 */
export class EffectifyIntegrationHookError extends Data.TaggedError('IntegrationHookError')<{
	hook: EffectifyIntegrationErrorOptions;
	message: string;
	cause?: unknown;
}> {
	static fromCause(hook: EffectifyIntegrationErrorOptions, cause: unknown) {
		return new EffectifyIntegrationHookError({
			hook,
			message: `Failed to run ${hook} hook`,
			cause,
		});
	}
}

/**
 * Defines a type for the hooks of an Astro integration, where each hook is represented as an Effect that can potentially fail with an `EffectifyIntegrationHookError`. The keys of this type correspond to the hooks defined in `BaseIntegrationHooks`, and the values are functions that take the parameters of the respective hook and return an Effect that represents the execution of that hook.
 */
export type EffectifyAstroIntegrationHooks = {
	[K in keyof BaseIntegrationHooks]?: (
		options: HookParameters<K>
	) => Effect.Effect<void, EffectifyIntegrationHookError, never>;
};

/**
 * Represents an array of message objects.
 * Each message object contains information about a log message.
 *
 * @property {string} label - The label associated with the message.
 * @property {'info' | 'warn' | 'error' | 'debug'} logLevel - The level of the log message.
 * @property {string} message - The content of the log message.
 */
export type Messages = {
	label: string;
	logLevel: 'info' | 'warn' | 'error' | 'debug';
	message: string;
}[];

/**
 * Options for configuring the integration logger.
 *
 * @property logLevel - The minimum level of messages to log. Can be 'info', 'warn', 'error', or 'debug'.
 * @property logger - The logger instance to use for logging messages.
 * @property verbose - Optional flag to enable verbose logging output.
 */
export type LoggerOpts = {
	logLevel: 'info' | 'warn' | 'error' | 'debug';
	logger: AstroIntegrationLogger;
	verbose?: boolean;
};

/**
 * Error class for handling integration logger errors.
 *
 * @property cause - The underlying cause of the error.
 */
export class IntegrationLoggerError extends Data.TaggedError('IntegrationLoggerError')<{
	cause: unknown;
}> {}

/**
 * Represents an error that occurs within the integration utility functions.
 *
 * @property cause - The underlying cause of the error.
 */
export class IntegrationUtilityError extends Data.TaggedError('IntegrationUtilityError')<{
	cause: unknown;
}> {}

/**
 * Represents a script to be injected at a specific stage of the integration process.
 *
 * @property stage - The stage at which the script should be injected.
 * @property content - The actual script content as a string.
 * @property enabled - Indicates whether the script is enabled for injection.
 */
export interface ScriptEntry {
	stage: InjectedScriptStage;
	content: string;
	enabled: boolean;
}

/**
 * Represents an entry for an Astro integration, including the integration itself
 * and an optional flag to ensure uniqueness.
 */
export interface IntegrationEntry {
	integration: AstroIntegration;
	ensureUnique?: boolean | undefined;
}

/**
 * Options for the virtual imports plugin, including the plugin name and the imports to be registered.
 */
export type VirtualImportsPluginOptions = {
	name: string;
	imports: Imports;
};

/**
 * Builds an Astro integration from the given name and effect hooks.
 *
 * @param name - The name of the integration.
 * @param effectHooks - The effect hooks to be registered with the integration.
 * @returns An Astro integration object.
 */
const buildAstroIntegration = (
	name: string,
	effectHooks: EffectifyAstroIntegrationHooks
): AstroIntegration => ({
	name,
	hooks: Object.entries(effectHooks).reduce(
		(acc, [hookName, hookEffect]) => {
			if (typeof hookEffect !== 'function') return acc;
			acc[hookName as keyof BaseIntegrationHooks] = async (params) => {
				try {
					// biome-ignore lint/suspicious/noExplicitAny: Astro's hook parameters are complex and vary widely, so we use `any` here for simplicity.
					const effect = hookEffect(params as any);
					await Effect.runPromise(effect);
				} catch (error) {
					const safeMessage = `Error in hook "${hookName}" of integration "${name}".`;
					console.error(safeMessage);
					if (error instanceof EffectifyIntegrationHookError) {
						throw error;
					}
					throw new EffectifyIntegrationHookError({
						hook: hookName as EffectifyIntegrationErrorOptions,
						message: safeMessage,
						cause: error,
					});
				}
			};
			return acc;
		},
		{} as AstroIntegration['hooks']
	),
});

/**
 * Defines an Astro integration using the Effect library.
 *
 * @param name - The name of the integration.
 * @param setup - A function that sets up the integration hooks.
 * @returns A function that creates the Astro integration.
 */
export const defineIntegration =
	({
		name,
		setup,
	}: {
		name: string;
		setup: (params: { name: string }) => EffectifyAstroIntegrationHooks;
	}): (() => AstroIntegration) =>
	() => {
		let effectHooks: EffectifyAstroIntegrationHooks;
		try {
			effectHooks = setup({ name });
		} catch (error) {
			throw new EffectifyIntegrationHookError({
				hook: 'integration:options',
				message: `Error setting up integration "${name}": ${error instanceof Error ? error.message : String(error)}`,
				cause: error,
			});
		}
		return buildAstroIntegration(name, effectHooks);
	};

/**
 * Defines an Astro integration with options using the Effect library.
 *
 * @param name - The name of the integration.
 * @param schema - An optional schema for validating the integration options.
 * @param setup - A function that sets up the integration hooks with the validated options.
 * @returns A function that creates the Astro integration with the provided options.
 */
export const defineIntegrationWithOptions =
	<A, I>({
		name,
		schema,
		setup,
	}: {
		name: string;
		schema?: Schema.Codec<A, I>;
		setup: (params: { name: string; options: A }) => EffectifyAstroIntegrationHooks;
	}): ((options?: I) => AstroIntegration) =>
	(options) => {
		let finalOptions = options as A;

		if (schema) {
			const decodedOptions = Schema.decodeUnknownResult(schema)(options ?? {});
			if (Result.isSuccess(decodedOptions)) {
				finalOptions = decodedOptions.success;
			} else {
				throw new EffectifyIntegrationHookError({
					hook: 'integration:options',
					message: `Invalid options provided for integration "${name}".`,
					cause: decodedOptions.failure,
				});
			}
		}

		let effectHooks: EffectifyAstroIntegrationHooks;
		try {
			effectHooks = setup({ name, options: finalOptions as A });
		} catch (error) {
			throw new EffectifyIntegrationHookError({
				hook: 'integration:options',
				message: `Error setting up integration "${name}": ${error instanceof Error ? error.message : String(error)}`,
				cause: error,
			});
		}

		return buildAstroIntegration(name, effectHooks);
	};

/**
 * Integration logger function.
 *
 * @param opts - Logger options.
 * @param message - The message to log.
 * @returns An effect representing the logging operation.
 */
export const integrationLogger = Effect.fn((opts: LoggerOpts, message: string) =>
	Effect.try({
		try: () => {
			const { logLevel, logger, verbose } = opts;

			switch (verbose) {
				case true:
					logger[logLevel](message);
					break;
				case false:
					if (logLevel !== 'debug' && logLevel !== 'info') {
						logger[logLevel](message);
					}
					break;
				default:
					logger[logLevel](message);
			}
		},
		catch: (cause) => new IntegrationLoggerError({ cause }),
	})
);

/**
 * Creates a plugin-specific logger by forking the main logger with the plugin ID.
 *
 * @param id - The plugin ID.
 * @param logger - The main integration logger.
 * @returns An effect representing the forked plugin logger.
 */
export const pluginLogger = Effect.fn((id: string, logger: AstroIntegrationLogger) =>
	Effect.try({
		try: () => logger.fork(`plugin:${id}`),
		catch: (error) => new IntegrationLoggerError({ cause: error }),
	})
);

/**
 * Logs multiple messages using the integration logger.
 *
 * @param messages - The messages to log.
 * @param options - Logging options, including verbosity.
 * @param logger - The main integration logger.
 * @returns An effect representing the logging of all messages.
 */
export const logMessages = Effect.fn(
	(messages: Messages, options: { verbose: boolean }, logger: AstroIntegrationLogger) =>
		Effect.forEach(messages, (message) =>
			integrationLogger(
				{
					logger: logger.fork(message.label),
					logLevel: message.logLevel,
					verbose:
						message.logLevel === 'info' || message.logLevel === 'debug' ? options.verbose : true,
				},
				message.message
			)
		)
);

/**
 * Injects a single script into the Astro integration at the specified stage.
 *
 * @param hookParams - The hook parameters from 'astro:config:setup'.
 * @param stage - The stage at which to inject the script.
 * @param content - The content of the script to inject.
 * @returns An effect representing the injection process.
 */
export const injectScript: (
	hookParams: Pick<HookParameters<'astro:config:setup'>, 'injectScript'>,
	stage: InjectedScriptStage,
	content: string
) => Effect.Effect<void, IntegrationUtilityError, never> = Effect.fn(
	(
		hookParams: Pick<HookParameters<'astro:config:setup'>, 'injectScript'>,
		stage: InjectedScriptStage,
		content: string
	) =>
		Effect.try({
			try: () => hookParams.injectScript(stage, content),
			catch: (error) => new IntegrationUtilityError({ cause: error }),
		})
);

/**
 * Injects scripts into the Astro integration at specified stages.
 *
 * @param hookParams - The hook parameters from 'astro:config:setup'.
 * @param entries - The script entries to inject.
 * @returns An effect representing the injection process.
 */
export const injectScripts: (
	hookParams: Pick<HookParameters<'astro:config:setup'>, 'injectScript'>,
	entries: ScriptEntry[]
) => Effect.Effect<void[], IntegrationUtilityError, never> = Effect.fn(
	(
		hookParams: Pick<HookParameters<'astro:config:setup'>, 'injectScript'>,
		entries: ScriptEntry[]
	) =>
		Effect.forEach(entries, ({ enabled, stage, content }) => {
			if (!enabled) return Effect.void;
			return injectScript(hookParams, stage, content);
		})
);

/**
 * Adds an Astro integration to the configuration, optionally ensuring uniqueness.
 *
 * @param hookParams - The hook parameters from 'astro:config:setup'.
 * @param integration - The integration entry to add.
 * @returns An effect representing the addition process.
 */
export const addIntegration: (
	hookParams: Pick<HookParameters<'astro:config:setup'>, 'updateConfig' | 'config'>,
	integration: IntegrationEntry
) => Effect.Effect<void, IntegrationUtilityError, never> = Effect.fn(
	(
		hookParams: Pick<HookParameters<'astro:config:setup'>, 'updateConfig' | 'config'>,
		integration: IntegrationEntry
	) =>
		Effect.try({
			try: () => {
				const { integration: integ, ensureUnique } = integration;
				if (ensureUnique) {
					const isAlreadyPresent = hookParams.config.integrations.some(
						(existingIntegration) => existingIntegration.name === integ.name
					);
					if (isAlreadyPresent) return;
				}
				hookParams.updateConfig({
					integrations: [integ],
				});
			},
			catch: (error) => new IntegrationUtilityError({ cause: error }),
		})
);

/**
 * Adds an array of Astro integrations to the configuration, optionally ensuring uniqueness.
 *
 * @param hookParams - The hook parameters from 'astro:config:setup'.
 * @param integrations - The array of integration entries to add.
 * @returns An effect representing the addition process.
 */
export const addIntegrationArray: (
	hookParams: Pick<HookParameters<'astro:config:setup'>, 'updateConfig' | 'config'>,
	integrations: IntegrationEntry[]
) => Effect.Effect<void[], IntegrationUtilityError, never> = Effect.fn(
	(
		params: Pick<HookParameters<'astro:config:setup'>, 'updateConfig' | 'config'>,
		integrations: IntegrationEntry[]
	) => Effect.forEach(integrations, (integration) => addIntegration(params, integration))
);

/**
 * Adds virtual imports to the Astro configuration using the virtual imports plugin.
 *
 * @param hookParams - The hook parameters from 'astro:config:setup', specifically the 'updateConfig' method.
 * @param options - The options for the virtual imports plugin, including the plugin name and imports.
 * @returns An effect representing the addition process.
 */
export const addVirtualImports: (
	hookParams: Pick<HookParameters<'astro:config:setup'>, 'updateConfig'>,
	options: VirtualImportsPluginOptions
) => Effect.Effect<void, IntegrationUtilityError, never> = Effect.fn(
	(
		hookParams: Pick<HookParameters<'astro:config:setup'>, 'updateConfig'>,
		options: VirtualImportsPluginOptions
	) =>
		Effect.try({
			try: () =>
				hookParams.updateConfig({
					vite: {
						plugins: [virtualImportsPlugin(options.name, options.imports)],
					},
				}),
			catch: (error) => new IntegrationUtilityError({ cause: error }),
		})
);
