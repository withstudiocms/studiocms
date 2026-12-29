import { StudioCMSColorwayBg } from '@withstudiocms/cli-kit/colors';
import { label } from '@withstudiocms/cli-kit/messages';
import { DebugInfoProvider } from '@withstudiocms/internal_helpers/debug-info-provider';
import { Effect } from 'effect';
import { Command } from 'effect/cli';
import { intro, log, outro } from 'effectify/clack';
import { debugCmdArgs } from '../args';
import { StudioCMSCliError } from '../errors';
import { loadConfig } from '../utils/config-loader';

/**
 * Command for displaying debug information about the StudioCMS setup.
 */
export const debugCmd = Command.make(
	'debug',
	debugCmdArgs,
	Effect.fn(function* ({ debug }) {
		if (debug) {
			yield* Effect.log('Running in debug mode...');
		}

		const [AstroConfig, StudioCMSConfig] = yield* Effect.all([
			loadConfig('astro'),
			loadConfig('studiocms'),
		]);

		const adapterName = AstroConfig?.adapter?.name ?? 'No adapter configured';
		const databaseDialect = StudioCMSConfig?.db?.dialect ?? 'libsql'; // default dialect
		const installedPlugins =
			StudioCMSConfig?.plugins?.map(({ identifier, name }) => ({ identifier, name })) ?? [];

		if (debug) {
			yield* Effect.log(
				`Astro Adapter Name: ${adapterName}`,
				`Database Dialect: ${databaseDialect}`,
				`Installed Plugins: ${installedPlugins.length}`
			);
		}

		const infoProvider = yield* Effect.try({
			try: () =>
				new DebugInfoProvider({
					adapterName,
					databaseDialect,
					installedPlugins,
				}),
			catch: (error) =>
				new StudioCMSCliError({
					message: `Failed to create DebugInfoProvider: ${(error as Error).message}`,
					cause: error,
				}),
		});

		const debugInfo = yield* Effect.tryPromise({
			try: () => infoProvider.getDebugInfoString(4, { styled: true }),
			catch: (error) =>
				new StudioCMSCliError({
					message: `Failed to gather debug info: ${(error as Error).message}`,
					cause: error,
				}),
		});

		if (debug) {
			yield* Effect.log('Debug info gathered successfully.');
		}

		console.log(''); // Add a blank line before debug info output

		yield* intro(`${label('StudioCMS Debug Information', StudioCMSColorwayBg, 'black')}`);
		yield* log.info(debugInfo);
		yield* outro();

		if (debug) {
			yield* Effect.log('Debug command completed.');
		}
	})
).pipe(Command.withDescription('Display debug information about the StudioCMS setup'));
