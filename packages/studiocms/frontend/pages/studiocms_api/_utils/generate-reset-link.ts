import { site } from 'astro:config/server';
import { StudioCMSRoutes } from 'studiocms:lib';
import { pipe } from 'effect';
import { appendSearchParamsToUrl } from 'effectify/web/utils';

/**
 * Represents a token used for password reset.
 */
export interface Token {
	id: string;
	userId: string;
	token: string;
}

/**
 * Generates a password reset link using the provided token and context.
 * The link is constructed using the main links from the route map and appending
 * the user ID, token, and token ID as search parameters.
 *
 * @param token - An object containing the token details (id, userId, token).
 * @param context - The API context containing the route map for generating the link.
 * @returns A URL object representing the password reset link.
 */
export const generateResetLink = (token: Token) =>
	pipe(
		new URL(StudioCMSRoutes.mainLinks.passwordReset, site),
		appendSearchParamsToUrl('userid', token.userId),
		appendSearchParamsToUrl('token', token.token),
		appendSearchParamsToUrl('id', token.id)
	);
