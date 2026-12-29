import { AuthAPIError } from '@withstudiocms/api-spec/auth';
import { Effect } from 'effect';
import { isValidEmail } from '#schemas';

/**
 * Validates the given email address.
 * Throws an AuthAPIError if the email is not valid.
 */
export const validateEmail = Effect.fn((email: string) =>
	Effect.try({
		try: () => isValidEmail(email),
		catch: () =>
			new AuthAPIError({
				error: 'Failed to validate email.',
			}),
	})
);
