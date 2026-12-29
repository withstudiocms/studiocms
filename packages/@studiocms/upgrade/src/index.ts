#!/usr/bin/env node

import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { StudioCMSColorwayBg } from '@withstudiocms/cli-kit/colors';
import { label, random, say } from '@withstudiocms/cli-kit/messages';
import { Cause, Effect } from 'effect';
import { Command } from 'effect/cli';
import { intro, tasks } from 'effectify/clack';
import { NodeVersionCheck, setMinimumNodeVersion } from 'effectify/nodeCheck';
import pkgJson from '../package.json';
import { commandArgs } from './args';
import { CLIError, type EffectStepFn, getContext } from './context';
import { bye, celebrations, done } from './messages';
import { install } from './steps/install';
import { verify } from './steps/verify';

/**
 * Define the steps for the upgrade process
 */
const steps: EffectStepFn[] = [verify, install];

/**
 * Define the CLI command
 */
const command = Command.make(
	'@studiocms/upgrade',
	commandArgs,
	Effect.fn(({ dryRun, version }) =>
		Effect.all([
			getContext(version, dryRun).pipe(
				Effect.tap((data) => Effect.logDebug(`Context obtained: ${JSON.stringify(data)}`))
			),
			Effect.logDebug('Starting interactive CLI...'),
			Effect.logDebug(`Options: dryRun=${dryRun}, version=${version}`),
			intro(`${label('StudioCMS', StudioCMSColorwayBg, 'black')} Upgrade Utility`),
		]).pipe(
			Effect.flatMap(([context]) =>
				Effect.forEach(steps, (step) => step(context)).pipe(
					Effect.andThen(
						Effect.suspend(() =>
							context.tasks.length > 0
								? Effect.logDebug(`Running ${context.tasks.length} tasks...`).pipe(
										Effect.andThen(tasks(context.tasks))
									)
								: Effect.void
						)
					),
					Effect.andThen(
						Effect.tryPromise({
							try: async () =>
								say([`${random(celebrations)} ${random(done)}`, random(bye)], { clear: false }),
							catch: () => new CLIError({ cause: 'Failed to display goodbye message' }),
						})
					),
					Effect.andThen(Effect.promise(() => context.exit(0)))
				)
			),
			Effect.catchCause((cause) =>
				Effect.logError('Unexpected Error:', Cause.pretty(cause)).pipe(
					Effect.andThen(Effect.promise(() => process.exit(1)))
				)
			)
		)
	)
).pipe(Command.withDescription('StudioCMS CLI Upgrade Utility'));

/**
 * Run the CLI command
 */
const cli = Command.run(command, {
	version: pkgJson.version,
});

/**
 * Entry point for the CLI program
 */
const program = () =>
	setMinimumNodeVersion.pipe(
		Effect.provide(NodeVersionCheck.Make({ major: 22, minor: 20 })),
		Effect.andThen(cli.pipe(Effect.provide(NodeServices.layer))),
		NodeRuntime.runMain
	);

program();
