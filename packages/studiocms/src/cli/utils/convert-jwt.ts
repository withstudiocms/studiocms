import { Effect } from 'effect';
import { StudioCMSCliError } from '../errors';

/**
 * Converts a JWT token to URL-safe base64 format.
 * @param jwtToken - The original JWT token to convert
 * @returns The JWT token in URL-safe base64 format
 */
export const convertJwtToBase64Url = (jwtToken: string) =>
	Effect.try({
		try: () => Buffer.from(jwtToken).toString('base64url'),
		catch: (cause) =>
			new StudioCMSCliError({ message: 'Failed to convert JWT to base64url', cause }),
	});
