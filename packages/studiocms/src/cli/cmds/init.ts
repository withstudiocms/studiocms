import { Effect } from 'effect';
import { Command } from 'effect/cli';
import { multiselect, tasks } from 'effectify/clack';
import { initCmdArgs } from '../args';
import { cmsIntro } from '../utils/cms-intro';
import { CliContext } from '../utils/context';
import { exitIfEmpty } from '../utils/exit-if-empty';
import { appendOptionsToSteps, type EffectStepFn } from '../utils/steps';
import { env } from './init-steps/env';
import { nextSteps } from './init-steps/next-steps';

/**
 * The initialization command for StudioCMS.
 */
export const initCmd = Command.make(
	'init',
	initCmdArgs,
	Effect.fn(function* ({ debug, dryRun }) {
		const context = yield* CliContext;

		if (debug) {
			yield* Effect.all([
				Effect.logDebug('Starting interactive CLI...'),
				Effect.logDebug(`Options: ${JSON.stringify({ debug, dryRun }, null, 2)}`),
				Effect.logDebug(`Context: ${JSON.stringify(context, null, 2)}`),
			]);
		}

		yield* cmsIntro(debug);

		const steps: EffectStepFn[] = [];

		if (debug) yield* Effect.logDebug('Running option selection...');

		const options = yield* multiselect({
			message: 'What would you like to do? (Select all that apply)',
			options: [{ value: 'env', label: 'Setup Environment File', hint: 'Create a .env file' }],
		});

		if (typeof options === 'symbol') {
			return yield* context.pCancel(options);
		}

		appendOptionsToSteps(options, steps, {
			env,
		});

		yield* exitIfEmpty(steps, 'steps');

		if (debug) yield* Effect.logDebug('Running steps...');

		yield* Effect.forEach(steps, (step) => step(debug, dryRun));

		yield* exitIfEmpty(context.tasks, 'tasks');

		if (debug)
			yield* Effect.all([
				Effect.logDebug(`Tasks to run: ${context.tasks.length}`),
				Effect.logDebug('Running tasks...'),
			]);

		yield* tasks(context.tasks);

		if (debug) yield* Effect.logDebug('All tasks completed. running post-task steps...');

		yield* nextSteps(debug);

		if (debug) yield* Effect.logDebug('Post-task steps completed. Exiting...');
		yield* context.exit(0);
	})
).pipe(Command.withDescription('Initialize the StudioCMS project after new installation.'));
