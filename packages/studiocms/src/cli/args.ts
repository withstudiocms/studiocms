import { Argument, Flag } from 'effect/cli';

/**
 * Key file argument
 */
export const keyFile = Argument.File('keyfile', { mustExist: true }).pipe(
	Argument.withDescription(
		'a relative path (e.g., `../keys/libsql.pem`) from the current directory to your private key file (.pem)'
	)
);

/**
 * Plugin argument
 */
export const plugin = Argument.String('plugin').pipe(
	Argument.withDescription('Name of the StudioCMS plugin to add'),
	Argument.variadic({ min: 1 })
);

/**
 * CLI argument for enabling debug mode
 */
export const debug = Flag.Boolean('debug').pipe(
	Flag.withDefault(undefined),
	Flag.withDescription('Enable debug mode')
);

/**
 * One year in seconds
 */
export const OneYear = 31556926;

/**
 * Expiry date flag
 */
export const expire = Flag.Int('exp').pipe(
	Flag.withAlias('e'),
	Flag.withDefault(OneYear),
	Flag.withDescription('Expiry date in seconds (>=0) from issued at (iat) time')
);

/**
 * Dry run flag
 */
export const dryRun = Flag.Boolean('dry-run').pipe(
	Flag.withAlias('d'),
	Flag.withDefault(false),
	Flag.withDescription('Enable dry run mode')
);

/**
 * Rollback command flag
 */
export const rollback = Flag.Boolean('rollback').pipe(
	Flag.withAlias('r'),
	Flag.withDefault(false),
	Flag.withDescription('Enable rollback mode')
);

/**
 * Latest command flag
 */
export const latest = Flag.Boolean('latest').pipe(
	Flag.withAlias('l'),
	Flag.withDefault(false),
	Flag.withDescription('Enable latest mode')
);

/**
 * Status command flag
 */
export const status = Flag.Boolean('status').pipe(
	Flag.withAlias('s'),
	Flag.withDefault(false),
	Flag.withDescription('Enable status mode')
);

/**
 * Debug command arguments
 */
export const debugCmdArgs = {
	debug,
};

/**
 * Crypto JWT command arguments
 */
export const cryptoJwtCmdArgs = {
	keyFile,
	expire,
	debug,
};

/**
 * Init command arguments
 */
export const initCmdArgs = {
	debug,
	dryRun,
};

/**
 * Migrate command arguments
 */
export const migrateCmdArgs = {
	debug,
	rollback,
	latest,
	status,
};

/**
 * Users command arguments
 */
export const usersCmdArgs = {
	debug,
	dryRun,
};

/**
 * Add command arguments
 */
export const addCmdArgs = {
	plugin,
	debug,
};
