import { StudioCMSColorwayBg } from '@withstudiocms/cli-kit/colors';
import { label } from '@withstudiocms/cli-kit/messages';
import { type Kysely, sql } from '@withstudiocms/kysely/kysely';
import { Effect } from 'effect';
import { Command } from 'effect/cli';
import { intro, select, tasks } from 'effectify/clack';
import { usersCmdArgs } from '../args';
import { StudioCMSCliError } from '../errors';
import { checkRequiredEnvVarsEffect } from '../utils/check-required-env';
import { cmsIntro } from '../utils/cms-intro';
import { CliContext } from '../utils/context';
import { exitIfEmpty } from '../utils/exit-if-empty';
import { getCliDbClient } from '../utils/get-cli-db-client';
import { appendOptionsToSteps, type EffectStepFn } from '../utils/steps';
import { createUsers } from './users-steps/create';
import { modifyUsers } from './users-steps/modify';
import { nextSteps } from './users-steps/next-steps';

/**
 * Executes a simple query to check the database connection
 */
// biome-ignore lint/suspicious/noExplicitAny: Allowed when using raw sql queries in this context
const getQuery = Effect.fn(({ db }: { db: Kysely<any> }) =>
	Effect.tryPromise({
		try: async () => (await db.executeQuery(sql<string>`SELECT CURRENT_TIME;`.compile(db))).rows[0],
		catch: (cause) =>
			new StudioCMSCliError({
				message: 'Failed to execute query',
				cause,
			}),
	})
);

/**
 * Database edit options for the users command
 */
export enum DBEditOptions {
	create = 'create',
	modify = 'modify',
}

/**
 * Users command
 */
export const usersCmd = Command.make(
	'users',
	usersCmdArgs,
	Effect.fn(function* ({ debug, dryRun }) {
		const context = yield* CliContext;

		if (debug)
			yield* Effect.all([
				Effect.logDebug('Starting interactive CLI...'),
				Effect.logDebug(`Context: ${JSON.stringify(context)}`),
				Effect.logDebug(`Options: ${JSON.stringify({ debug, dryRun })}`),
			]);

		yield* Effect.all([
			intro(
				`${label('StudioCMS', StudioCMSColorwayBg, 'black')} Interactive CLI - initializing...`
			),
			checkRequiredEnvVarsEffect(['CMS_ENCRYPTION_KEY']),
		]);

		yield* getCliDbClient.pipe(
			Effect.flatMap(getQuery),
			Effect.tap((ts) => {
				if (debug) return Effect.logDebug(`Database connection successful: ${ts}`);
				return Effect.void;
			})
		);

		yield* cmsIntro(debug);

		const steps: EffectStepFn[] = [];

		const options = yield* select({
			message: 'What would you like to do?',
			options: [
				{ value: DBEditOptions.create, label: 'Create new user' },
				{ value: DBEditOptions.modify, label: 'Modify an existing user' },
			],
		});

		if (typeof options === 'symbol') {
			return yield* context.pCancel(options);
		}

		appendOptionsToSteps(options, steps, {
			[DBEditOptions.create]: createUsers,
			[DBEditOptions.modify]: modifyUsers,
		});

		yield* exitIfEmpty(steps, 'steps');

		if (debug) yield* Effect.logDebug('Running steps...');

		yield* Effect.forEach(steps, (step) => step(debug, dryRun));

		yield* exitIfEmpty(context.tasks, 'tasks');

		if (debug) yield* Effect.logDebug('Running tasks...');
		yield* tasks(context.tasks);

		if (debug)
			yield* Effect.all([
				Effect.logDebug('Tasks completed.'),
				Effect.logDebug('Running Next Steps'),
			]);

		yield* nextSteps(debug);

		if (debug) yield* Effect.logDebug('Next steps completed, Interactive CLI finished.');
		yield* context.exit(0);
	})
).pipe(Command.withDescription('Utilities for managing user accounts in StudioCMS'));
