import { authKitLive, SDKCoreLayer } from 'studiocms:runtime';
import { AuthKit } from '@withstudiocms/auth-kit';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect, Layer } from 'effect';
import {
	AllResponse,
	createEffectAPIRoutes,
	createJsonResponse,
	OptionsResponse,
	readAPIContextJson,
} from 'effectify/astro';
import { isValidEmail } from '#schemas/external-schemas';

export const { POST, OPTIONS, ALL } = createEffectAPIRoutes(
	{
		POST: (ctx) =>
			Effect.gen(function* () {
				const [sdk, { User: userUtils, Password: passwordUtils }, reqData] = yield* Effect.all([
					StudioCMSSDK,
					AuthKit,
					readAPIContextJson<{
						username: string;
						displayname: string;
						email: string;
						password: string;
						confirmPassword: string;
					}>(ctx),
				]);

				const { username, displayname, email, password, confirmPassword } = reqData;

				const requiredFields = [
					{ field: username, name: 'Username' },
					{ field: displayname, name: 'Display name' },
					{ field: email, name: 'Email' },
					{ field: password, name: 'Password' },
					{ field: confirmPassword, name: 'Confirm password' },
				];

				for (const { field, name } of requiredFields) {
					if (!field) {
						return createJsonResponse({ error: `${name} is required` }, { status: 400 });
					}
				}

				if (password !== confirmPassword) {
					return createJsonResponse(
						{
							error: 'Passwords do not match',
						},
						{
							status: 400,
						}
					);
				}

				const [usernameTest, passwordTest] = yield* Effect.all([
					userUtils.verifyUsernameInput(username),
					passwordUtils.verifyPasswordStrength(password),
				]);

				// If the username is invalid, return an error
				if (usernameTest !== true) {
					return createJsonResponse(
						{
							error: usernameTest,
						},
						{
							status: 400,
						}
					);
				}

				// If the password is invalid, return an error
				if (passwordTest !== true) {
					return createJsonResponse(
						{
							error: passwordTest,
						},
						{
							status: 400,
						}
					);
				}

				// If the email is invalid, return an error
				const checkEmail = isValidEmail(email);

				if (!checkEmail.success) {
					return createJsonResponse(
						{
							error: checkEmail.error.message,
						},
						{
							status: 400,
						}
					);
				}

				const newUser = yield* userUtils.createLocalUser(displayname, username, email, password);

				yield* sdk.UPDATE.permissions({
					user: newUser.id,
					rank: 'owner',
				});

				return createJsonResponse({ message: 'Success' }, { status: 200 });
			}).pipe(Effect.provide(Layer.merge(SDKCoreLayer, authKitLive))),
		OPTIONS: () => Effect.try(() => OptionsResponse({ allowedMethods: ['POST'] })),
		ALL: () => Effect.try(() => AllResponse()),
	},
	{
		cors: { methods: ['POST', 'OPTIONS'] },
		onError: (error) => {
			if (error instanceof Error) {
				console.error('Error in first time setup step 2:', error);
				return createJsonResponse({ error: error.message }, { status: 500 });
			}
			// Fallback for non-Error exceptions
			console.error('Non-Error exception:', error);
			// Return a generic error response
			// This could happen if the error is not an instance of Error
			// or if the error handling is not as expected.
			return createJsonResponse({ error: 'Internal Server Error' }, { status: 500 });
		},
	}
);
