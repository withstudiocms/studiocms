import { SDKCoreLayer } from 'studiocms:runtime';
import {
	AstroAPIContext,
	AstroLocalsMiddleware,
	AstroLocalsMissing,
	CurrentRestAPIUser,
	CurrentUser,
	type LocalsSessionData,
	RestAPIAuthorization,
	type RestAPIUser,
} from '@withstudiocms/api-spec/middleware';
import { RestAPIError } from '@withstudiocms/api-spec/rest-api';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { APIContext } from 'astro';
import { Effect, Layer, Redacted } from 'effect';
import { Unauthorized } from 'effect/http-api/HttpApiError';

/**
 * Utility function to check if the provided user object is a valid RestAPIUser.
 *
 * This function takes a user object that may be `false` or a valid `RestAPIUser`.
 * If the user is valid, it returns an Effect that succeeds with the user.
 * If the user is `false`, it returns an Effect that fails with an `Unauthorized` error.
 *
 * @param user - The user object to validate, which can be `false` or a `RestAPIUser`.
 * @returns An Effect that either succeeds with the valid RestAPIUser or fails with an Unauthorized error.
 */
const isRestApiUser = (
	user: false | typeof RestAPIUser.Type
): Effect.Effect<RestAPIUser, Unauthorized, never> =>
	user ? Effect.succeed(user) : Effect.fail(new Unauthorized());

/**
 * Live implementation of the RestApiMiddleware.
 */
export const RestApiMiddlewareLive = Layer.succeed(RestAPIAuthorization, {
	restApiToken: (httpEffect, { credential }) =>
		StudioCMSSDK.pipe(
			Effect.flatMap(({ REST_API }) => REST_API.tokens.verify(Redacted.value(credential))),
			Effect.flatMap(isRestApiUser),
			Effect.flatMap((user) => Effect.provideService(httpEffect, CurrentRestAPIUser, user)),
			Effect.provide(SDKCoreLayer),
			Effect.catchTags({
				DBClientInitializationError: () =>
					new RestAPIError({
						error: 'Database client initialization failed during token verification',
					}),
				SDKInitializationError: () =>
					new RestAPIError({ error: 'SDK initialization error during token verification' }),
				StudioCMSSDKError: (cause) => new RestAPIError({ error: cause.message }),
			})
		),
});

/**
 * Utility function to extract user data from the Astro API context.
 *
 * This function checks if the `locals.StudioCMS?.security?.userSessionData` exists.
 * If it does, it returns an Effect that succeeds with the user data, including the user permission level.
 * If it doesn't, it returns an Effect that fails with an `AstroLocalsMissing` error.
 *
 * @param context - The Astro API context containing the locals.
 * @returns An Effect that either succeeds with the user data or fails with an AstroLocalsMissing error.
 */
const getAstroUserData = ({
	locals,
}: APIContext): Effect.Effect<LocalsSessionData, AstroLocalsMissing> =>
	locals.StudioCMS?.security?.userSessionData
		? Effect.succeed({
				...locals.StudioCMS?.security?.userSessionData,
				userPermissionLevel: locals.StudioCMS?.security?.userPermissionLevel || {
					isVisitor: false,
					isEditor: false,
					isAdmin: false,
					isOwner: false,
				},
			})
		: Effect.fail(new AstroLocalsMissing());

/**
 * Live implementation of the AstroLocalsMiddleware.
 */
export const AstroLocalsMiddlewareLive = Layer.succeed(AstroLocalsMiddleware, {
	localUser: (httpEffect) =>
		AstroAPIContext.pipe(
			Effect.flatMap(getAstroUserData),
			Effect.flatMap((userdata) => Effect.provideService(httpEffect, CurrentUser, userdata))
		),
});
