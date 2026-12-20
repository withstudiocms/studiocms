import { Argument, Flag } from 'effect/cli';

/**
 * CLI Argument to specify the version tag to use for package resolution.
 *
 * Defaults to 'latest' if not provided.
 */
export const version = Argument.String('version').pipe(
	Argument.withDescription(
		'Specific tag to resolve packages against. If not included, will use the latest tag.'
	),
	Argument.withDefault('latest')
);

/**
 * CLI Argument to enable dry run mode.
 *
 * When enabled, no actual changes will be made.
 */
export const dryRun = Flag.Boolean('dry-run').pipe(
	Flag.withDescription('Perform a dry run without making any changes.'),
	Flag.withAlias('d'),
	Flag.withDefault(false)
);

/**
 * Aggregated command arguments for the CLI.
 */
export const commandArgs = {
	version,
	dryRun,
};
