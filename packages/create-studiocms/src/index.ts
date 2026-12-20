#!/usr/bin/env node

import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { StudioCMSColorwayBg } from '@withstudiocms/cli-kit/colors';
import { label } from '@withstudiocms/cli-kit/messages';
import { Effect } from 'effect';
import { Command } from 'effect/cli';
import { intro, tasks } from 'effectify/clack';
import { NodeVersionCheck, setMinimumNodeVersion } from 'effectify/nodeCheck';
import pkgJson from '../package.json';
import { CommandConfig } from './args';
import { type EffectStepFn, getContext } from './context';
import { dependencies } from './steps/dependencies';
import { git } from './steps/git';
import { intro as introStep } from './steps/intro';
import { next } from './steps/next';
import { projectName } from './steps/projectName';
import { template } from './steps/template';
import { verify } from './steps/verify';

const command = Command.make(
	'create-studiocms',
	CommandConfig,
	Effect.fn(function* (options) {
		// Log starting messages
		yield* Effect.all([
			Effect.logDebug('Starting interactive CLI...'),
			Effect.logDebug(`Options: ${JSON.stringify(options, null, 2)}`),
			intro(`${label('StudioCMS', StudioCMSColorwayBg, 'black')} Project Setup`),
		]);

		// Get the current context
		const context = yield* getContext(options).pipe(
			Effect.tap((data) => Effect.logDebug(`Context obtained: ${JSON.stringify(data, null, 2)}`))
		);

		// Define the steps to execute
		const steps: EffectStepFn[] = [
			verify,
			introStep,
			projectName,
			template,
			dependencies,
			// --- Steps which write files should go above this line ---
			git,
		];

		// Execute each step in sequence
		for (const step of steps) {
			yield* step(context);
		}

		// If there are tasks to run, execute them
		if (context.tasks.length > 0) {
			yield* Effect.logDebug(`Running ${context.tasks.length} tasks...`);
			yield* tasks(context.tasks);
			yield* Effect.logDebug('All tasks completed.');
		}

		// Log completion messages
		yield* Effect.all([
			Effect.logDebug('Project setup process completed. Preparing to exit...'),
			next(context),
			Effect.logDebug('Exiting with code 0...'),
		]);

		// Exit successfully
		process.exit(0);
	})
).pipe(Command.withDescription('Create a new StudioCMS project'));

const cli = Command.run(command, {
	version: `v${pkgJson.version}`,
});

const program = () =>
	setMinimumNodeVersion.pipe(
		Effect.provide(NodeVersionCheck.Make({ major: 22, minor: 20 })),
		Effect.andThen(cli.pipe(Effect.provide(NodeServices.layer))),
		NodeRuntime.runMain
	);

program();
