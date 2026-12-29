import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';
import { diffWords } from 'diff';
import { Effect } from 'effect';
import { askToContinue, note } from 'effectify/clack';
import { generateCode, type ProxifiedModule } from 'magicast/core';
import { UpdateResult } from '../cmds/add';
import { StudioCMSCliError } from '../errors';
import { effectBoxen } from './effectBoxen';

/**
 * Generates a diff of the input and output strings, highlighting added content in green.
 */
const getDiffContent = (input: string, output: string) =>
	Effect.gen(function* () {
		const changes = [];
		for (const change of diffWords(input, output)) {
			const lines = change.value.trim().split('\n').slice(0, change.count);
			if (lines.length === 0) continue;
			if (change.added) {
				if (!change.value.trim()) continue;
				changes.push(change.value);
			}
		}
		if (changes.length === 0) {
			return null;
		}

		let diffed = output;
		for (const newContent of changes) {
			const coloredOutput = newContent
				.split('\n')
				.map((ln) => (ln ? styleText('green', ln) : ''))
				.join('\n');
			diffed = diffed.replace(newContent, coloredOutput);
		}

		return diffed;
	});

/**
 * Updates the specified StudioCMS config file with the changes from the provided module.
 */
export const npmUpdater = Effect.fn(function* (
	configURL: URL,
	// biome-ignore lint/suspicious/noExplicitAny: this is a valid use case for explicit any.
	mod: ProxifiedModule<any>,
	debug: boolean | undefined
) {
	const input = yield* Effect.tryPromise({
		try: () => fs.readFile(fileURLToPath(configURL), { encoding: 'utf-8' }),
		catch: (err) =>
			new StudioCMSCliError({
				message: `Failed to read config file: ${err instanceof Error ? err.message : String(err)}`,
				cause: err,
			}),
	});
	const output = yield* Effect.try({
		try: () =>
			generateCode(mod, {
				format: {
					objectCurlySpacing: true,
					useTabs: false,
					tabWidth: 2,
				},
			}).code,
		catch: (err) =>
			new StudioCMSCliError({
				message: `Failed to generate code: ${err instanceof Error ? err.message : String(err)}`,
				cause: err,
			}),
	});

	if (input === output) return UpdateResult.none;

	const diff = yield* getDiffContent(input, output);

	if (!diff) return UpdateResult.none;

	const boxenMessage = yield* effectBoxen((boxen) =>
		boxen(diff, {
			margin: 0.5,
			padding: 0.5,
			borderStyle: 'round',
			title: configURL.pathname.split('/').pop(),
		})
	);

	const message = `\n${boxenMessage}\n`;

	yield* note(
		`\n ${styleText('magenta', 'StudioCMS will make the following changes to your config file:')}\n${message}`
	);

	if (yield* askToContinue()) {
		yield* Effect.tryPromise({
			try: () => fs.writeFile(fileURLToPath(configURL), output, { encoding: 'utf-8' }),
			catch: (err) =>
				new StudioCMSCliError({
					message: `Failed to write config file: ${err instanceof Error ? err.message : String(err)}`,
					cause: err,
				}),
		});
		if (debug) yield* Effect.logDebug('Updated studiocms config');
		return UpdateResult.updated;
	}
	return UpdateResult.cancelled;
});
