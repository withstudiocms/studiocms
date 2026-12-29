import { getMigratorLive } from '@withstudiocms/sdk/migrator';
import { Effect } from 'effect';
import { getDbClient, getDbDriver, parseDbDialect } from '../../db/index.js';
import type { StudioCMSConfig } from '../../schemas/index.js';
import { loadDbConfig } from './config-loader.js';

/**
 * Extracts the database dialect from the StudioCMS configuration.
 *
 * @param config - The loaded StudioCMS configuration.
 * @returns An Effect that resolves to the database dialect string.
 */
export const extractDialect = (config: StudioCMSConfig) => Effect.sync(() => config.db.dialect);

/**
 * Loads the database configuration and extracts the dialect.
 */
const extractedDialect = loadDbConfig.pipe(Effect.flatMap(extractDialect));

/**
 * Retrieves the CLI database client using the extracted dialect.
 *
 * @returns An Effect that resolves to the database client.
 */
export const getCliDbClient = extractedDialect.pipe(Effect.flatMap(getDbClient));

/**
 * Retrieves the CLI database migrator using the provided context.
 *
 * @returns An Effect that resolves to the database migrator.
 */
export const getCliDbMigrator = extractedDialect.pipe(
	Effect.flatMap(parseDbDialect),
	Effect.flatMap(getDbDriver),
	Effect.flatMap(getMigratorLive)
);
