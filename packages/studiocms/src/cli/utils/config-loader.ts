import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadConfigFile } from '@withstudiocms/config-utils';
import type { AstroUserConfig } from 'astro';
import { Effect, Schema } from 'effect';
import { StudioCMSOptionsSchema } from '#schemas';
import { configPaths as studiocmsConfigPaths } from '../../consts';
import type { StudioCMSOptions } from '../../schemas';
import { StudioCMSCliError } from '../errors';
import { CliContext } from './context';

/**
 * Possible Astro configuration file paths.
 */
const astroConfigPaths = [
	'astro.config.mjs',
	'astro.config.js',
	'astro.config.ts',
	'astro.config.mts',
];

/**
 * Get the root URL of the current working directory.
 */
export const getRootUrl = Effect.gen(function* () {
	const { cwd } = yield* CliContext;
	return yield* Effect.try({
		try: () => pathToFileURL(`${cwd}/`),
		catch: (cause) =>
			new StudioCMSCliError({
				message: 'Failed to convert cwd to file URL',
				cause,
			}),
	});
});

/**
 * Loads the configuration for the specified key ('astro' or 'studiocms').
 *
 * @param key - The configuration key to load ('astro' or 'studiocms').
 * @returns An Effect that resolves to the loaded configuration or undefined.
 */
export const loadConfig = <K extends 'astro' | 'studiocms'>(
	key: K
): Effect.Effect<
	(K extends 'astro' ? AstroUserConfig : StudioCMSOptions) | undefined,
	StudioCMSCliError,
	CliContext
> =>
	Effect.gen(function* () {
		const rootUrl = yield* getRootUrl;
		const configPaths = key === 'astro' ? astroConfigPaths : studiocmsConfigPaths;
		return yield* Effect.tryPromise({
			try: async () =>
				loadConfigFile({
					root: rootUrl,
					configPaths,
					fs,
				}),
			catch: (cause) => new StudioCMSCliError({ message: `Failed to load ${key} config`, cause }),
		});
	});

/**
 * Parses the StudioCMS configuration using the provided config object.
 *
 * @param config - The configuration object to parse.
 * @returns An Effect that resolves to the parsed StudioCMSOptions.
 */
const parse = Effect.fn((config: Record<string, unknown> | undefined) =>
	Schema.decodeEffect(StudioCMSOptionsSchema)(config ?? {})
);

/**
 * Loads and merges the StudioCMS configuration from the specified root directory.
 *
 * @param root - The root directory URL where the configuration file is located.
 * @returns An Effect that resolves to the merged StudioCMSOptions.
 */
export const loadDbConfig = loadConfig('studiocms').pipe(Effect.flatMap(parse));
