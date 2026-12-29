import { styleText } from 'node:util';
import {
	StudioCMSColorway,
	StudioCMSColorwayBg,
	StudioCMSColorwayInfoBg,
} from '@withstudiocms/cli-kit/colors';
import { boxen, label } from '@withstudiocms/cli-kit/messages';
import { Effect } from 'effect';
import { log, outro } from 'effectify/clack';
import { CliContext } from '../../utils/context.js';

/**
 * Maps package managers to their respective dev commands.
 */
const commandMap: { [key: string]: string } = {
	npm: 'npm run dev',
	bun: 'bun run dev',
	yarn: 'yarn dev',
	pnpm: 'pnpm dev',
};

/**
 * Maps package managers to their respective run commands.
 */
const runCmdMap: { [key: string]: string } = {
	npm: 'npm run',
	bun: 'bun run',
	yarn: 'yarn run',
	pnpm: 'pnpm run',
};

/**
 * Prints the next steps for the user after initializing the CMS.
 */
export const nextSteps = (debug: boolean | undefined) =>
	Effect.gen(function* () {
		const { packageManager } = yield* CliContext;

		const devCmd = commandMap[packageManager as keyof typeof commandMap] || 'npm run dev';

		const runCmd = runCmdMap[packageManager as keyof typeof runCmdMap] || 'npm run';

		if (debug)
			yield* Effect.all([
				Effect.logDebug(`Dev command: ${devCmd}`),
				Effect.logDebug('Running next steps fn...'),
			]);

		yield* Effect.all([
			log.success(
				boxen(
					styleText(
						'bold',
						`${label('Init Complete!', StudioCMSColorwayInfoBg, 'bold')} Get started with StudioCMS:`
					),
					{
						ln1: `Ensure your ${styleText('cyanBright', '.env')} file is configured correctly.`,
						ln3: `Run ${styleText('cyan', `${runCmd} studiocms migrate`)} to sync your database schema.`,
						ln4: `Run ${styleText('cyan', devCmd)} to start the dev server. ${styleText('cyanBright', 'CTRL+C')} to stop.`,
					}
				)
			),
		]);

		yield* outro(
			`${label('Enjoy your new CMS!', StudioCMSColorwayBg, 'bold')} Stuck? Join us on Discord at ${StudioCMSColorway(styleText(['bold', 'underline'], 'https://chat.studiocms.dev'))}`
		);

		if (debug) yield* Effect.logDebug('Next steps complete');
	});
