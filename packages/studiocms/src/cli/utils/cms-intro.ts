import { StudioCMSColorway, StudioCMSColorwayBg } from '@withstudiocms/cli-kit/colors';
import { label, say } from '@withstudiocms/cli-kit/messages';
import { Effect } from 'effect';
import pkgJson from '../../../package.json';
import { StudioCMSCliError } from '../errors.js';
import { CliContext } from './context.js';
import getSeasonalMessages from './seasonal.js';

/**
 * Returns a random element from the provided array(s).
 */
// biome-ignore lint/suspicious/noExplicitAny: this is a valid use case for explicit any
export const random = (...arr: any[]) => {
	const flattenedArray = arr.flat(1);
	return flattenedArray[Math.floor(flattenedArray.length * Math.random())];
};

/**
 * Prints the CMS introduction message.
 */
export const cmsIntro = (debug: boolean | undefined) =>
	Effect.gen(function* () {
		const { username } = yield* CliContext;

		const { messages } = getSeasonalMessages();

		const welcome = random(messages);

		debug && Effect.logDebug('Printing welcome message...');

		yield* Effect.tryPromise({
			try: () =>
				say(
					[
						[
							'Welcome',
							'to',
							label('StudioCMS', StudioCMSColorwayBg, 'black'),
							StudioCMSColorway(`v${pkgJson.version}`),
							username,
						],
						welcome,
					] as string[],
					{ clear: true }
				),
			catch: (cause) =>
				new StudioCMSCliError({
					message: `Failed to print welcome message: ${cause}`,
					cause,
				}),
		});
		debug && Effect.logDebug('Welcome message printed');
	});
