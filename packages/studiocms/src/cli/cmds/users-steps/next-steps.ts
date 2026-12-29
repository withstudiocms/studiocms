import { styleText } from 'node:util';
import { StudioCMSColorway, StudioCMSColorwayBg } from '@withstudiocms/cli-kit/colors';
import { label } from '@withstudiocms/cli-kit/messages';
import { Effect } from 'effect';
import { outro } from 'effectify/clack';

/**
 * Prints the next steps for the user after completing user-related actions.
 */
export const nextSteps = (debug: boolean | undefined) =>
	Effect.gen(function* () {
		yield* outro(
			`${label('Action Complete!', StudioCMSColorwayBg, 'bold')} Stuck? Join us on Discord at ${StudioCMSColorway(styleText(['bold', 'underline'], 'https://chat.studiocms.dev'))}`
		);

		if (debug) yield* Effect.logDebug('Next steps completed');
	});
