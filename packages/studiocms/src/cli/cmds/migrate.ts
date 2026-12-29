import { styleText } from 'node:util';
import { StudioCMSColorwayBg, StudioCMSColorwayInfoBg } from '@withstudiocms/cli-kit/colors';
import { label } from '@withstudiocms/cli-kit/messages';
import type { MigrationInfo, MigrationResult } from '@withstudiocms/kysely/kysely-migration';
import { Effect } from 'effect';
import { Command } from 'effect/cli';
import { intro, log, outro, select, tasks } from 'effectify/clack';
import { migrateCmdArgs } from '../args';
import { cmsIntro } from '../utils/cms-intro';
import { CliContext } from '../utils/context';
import { exitIfEmpty } from '../utils/exit-if-empty';
import { getCliDbMigrator } from '../utils/get-cli-db-client';

/**
 * Create a formatted migration status line.
 *
 * @param migration - The migration information object.
 * @returns A formatted string representing the migration status.
 */
function createMigrationStatusLine({ name, executedAt }: MigrationInfo): string {
	// Get prefix
	const prefix = executedAt ? '✅' : '⏳';

	// Clean name
	const nameMatcher = name.match(/^\d{8}T\d{6}_(.+)$/);
	const cleanName = nameMatcher ? nameMatcher[1] : name;

	// Get status line
	const status = executedAt ? `Applied ${executedAt.toDateString()}` : 'Pending';

	// Return formatted line
	return `- ${prefix} ${cleanName}: ${status}\n`;
}

/**
 * Handle and log migration or rollback results.
 *
 * @param results - The array of MigrationResult objects.
 * @param success - A boolean indicating if the operation was a migration (true) or rollback (false).
 */
const handleResults = async (results: MigrationResult[] | undefined, success: boolean) => {
	const logMessages = success
		? {
				success: (name: string) => `Migration "${name}" was executed successfully`,
				error: (name: string) => `Failed to execute migration "${name}"`,
			}
		: {
				success: (name: string) => `Migration "${name}" was reverted successfully`,
				error: (name: string) => `Failed to revert migration "${name}"`,
			};

	if (results) {
		for (const it of results) {
			await Effect.runPromise(
				it.status === 'Success'
					? log.success(logMessages.success(it.migrationName))
					: log.error(logMessages.error(it.migrationName))
			);
		}
	}
};

/**
 * Handle errors during migration or rollback.
 *
 * @param error - The error encountered during the operation.
 * @param success - A boolean indicating if the operation was a migration (true) or rollback (false).
 * @param exitFn - The Effect to execute for exiting the process.
 */
const handleError = async (
	error: unknown,
	success: boolean,
	exitFn: Effect.Effect<void, never, never>
) => {
	if (error) {
		const message = success
			? `An error occurred during migration: ${String(error)}`
			: `An error occurred during rollback: ${String(error)}`;
		await Effect.runPromise(log.error(message));
		return await Effect.runPromise(exitFn);
	}
};

/**
 * Migration modes for the CLI.
 */
enum MigrationMode {
	LATEST = 'latest',
	ROLLBACK = 'rollback',
	STATUS = 'status',
}

/**
 * Outro messages for each migration mode.
 */
const outroMessage = {
	[MigrationMode.LATEST]: 'Database migrated to latest version!',
	[MigrationMode.ROLLBACK]: 'Last migration rolled back successfully!',
	[MigrationMode.STATUS]: 'Migration status fetched successfully!',
};

/**
 * CLI command for handling database migrations.
 */
export const migrateCmd = Command.make(
	'migrate',
	migrateCmdArgs,
	Effect.fn(function* ({ debug, latest, rollback, status }) {
		const effectContext = yield* Effect.context<never>();

		const [context, migrator] = yield* Effect.all([CliContext, getCliDbMigrator]);

		if (debug)
			yield* Effect.all([
				Effect.logDebug('Starting interactive CLI...'),
				Effect.logDebug(`Context: ${JSON.stringify(context)}`),
				Effect.logDebug(`Options: ${JSON.stringify({ debug, latest, rollback, status })}`),
			]);

		yield* intro(`${label('StudioCMS Migrator', StudioCMSColorwayBg, 'black')} - initializing...`);

		const isRollback = rollback && !latest && !status;
		const isLatest = !rollback && latest && !status;
		const isStatus = !rollback && !latest && status;

		let migrationMode = isRollback
			? MigrationMode.ROLLBACK
			: isLatest
				? MigrationMode.LATEST
				: isStatus
					? MigrationMode.STATUS
					: null;

		if (!migrationMode) {
			if (debug) yield* Effect.logDebug('No mode CLI flags provided, Loading interactive...');

			yield* cmsIntro(debug);

			const options = yield* select({
				message: 'Select migration mode:',
				options: [
					{ label: 'Migrate to latest', value: MigrationMode.LATEST },
					{ label: 'Rollback last migration', value: MigrationMode.ROLLBACK },
					{ label: 'View migration status', value: MigrationMode.STATUS },
				],
				initialValue: MigrationMode.LATEST,
			});

			// Cancel or add steps based on options
			if (typeof options === 'symbol') {
				return yield* context.pCancel(options);
			}

			migrationMode = options;
		}

		switch (migrationMode) {
			case MigrationMode.STATUS: {
				context.tasks.push({
					title: 'Fetched migration status',
					task: async (message) => {
						message('Getting migration status...');

						const status = await Effect.runPromise(migrator.status);

						if (status.length === 0) {
							await Effect.runPromise(log.info('No migrations found.'));
							return;
						}

						const migrations = status.map(createMigrationStatusLine).join('\n');

						const migrationTotal = status.length;
						const appliedMigrations = status.filter((m) => m.executedAt).length;
						const migrationPercent = (appliedMigrations / migrationTotal) * 100;

						// If migrations are 100% applied, color green, if over 50% yellow, else red
						const migrationTotalColor =
							migrationPercent === 100
								? (text: string) => styleText('green', text)
								: migrationPercent > 50
									? (text: string) => styleText('yellow', text)
									: (text: string) => styleText('red', text);

						const labelParts = [
							label('Migration Status', StudioCMSColorwayInfoBg, 'black'),
							label(
								`(${styleText('green', appliedMigrations.toString())}/${migrationTotalColor(migrationTotal.toString())}) Applied`,
								(text: string) => styleText('bold', text),
								'black'
							),
						];

						const responseMessage = `${labelParts.join(' ')}\n\n${migrations}`;

						await Effect.runPromise(log.step(responseMessage));
					},
				});
				break;
			}
			case MigrationMode.LATEST: {
				context.tasks.push({
					title: 'Migration to latest version',
					task: async (message) => {
						message('Applying latest migrations...');

						const { error, results } = await Effect.runPromiseWith(effectContext)(
							migrator.toLatest
						);

						await handleResults(results, true);
						await handleError(error, true, context.exit(1));
					},
				});

				break;
			}
			case MigrationMode.ROLLBACK:
				context.tasks.push({
					title: 'Rolled back to last migration',
					task: async (message) => {
						message('Reverting last migration...');

						const { error, results } = await Effect.runPromiseWith(effectContext)(migrator.down);

						await handleResults(results, false);
						await handleError(error, false, context.exit(1));
					},
				});
				break;
			default:
				return yield* context.exit(0);
		}

		yield* exitIfEmpty(context.tasks, 'tasks');

		if (debug)
			yield* Effect.all([
				Effect.logDebug(`Tasks to run: ${context.tasks.length}`),
				Effect.logDebug('Running tasks...'),
			]);

		yield* tasks(context.tasks).pipe(Effect.andThen(outro(outroMessage[migrationMode])));

		if (debug) yield* Effect.logDebug('Interactive CLI completed, exiting...');

		yield* context.exit(0);
	})
).pipe(Command.withDescription('Manage database migrations for StudioCMS.'));
