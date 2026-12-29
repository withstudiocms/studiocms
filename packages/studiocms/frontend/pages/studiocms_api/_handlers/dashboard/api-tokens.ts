/** biome-ignore-all lint/style/noNonNullAssertion: Non-null assertions are safe here because user is verified in isAuthorized */
import { SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import { availablePermissionRanks } from '@withstudiocms/auth-kit/types';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import {
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	sdkCatchErrors,
} from './_shared';

/**
 * API handler for managing API tokens in the StudioCMS dashboard.
 */
export const apiTokensHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'apiTokens',
	(handlers) =>
		handlers
			.handle('createApiToken', ({ payload: { description } }) =>
				Effect.all([
					isAuthorized('isEditor'),
					StudioCMSSDK,
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([{ user }, { REST_API }]) => REST_API.tokens.new(user!.id, description)),
					Effect.map(({ key }) => ({ token: key })),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('revokeApiToken', ({ payload: { tokenID } }) =>
				Effect.all([
					isAuthorized('isEditor'),
					StudioCMSSDK,
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([{ user }, { REST_API }]) =>
						REST_API.tokens.verify(tokenID).pipe(
							Effect.flatMap((tokenData) =>
								!tokenData || tokenData.userId !== user!.id
									? Effect.fail(new Unauthorized())
									: Effect.void
							),
							Effect.andThen(
								REST_API.tokens.delete({
									tokenId: tokenID,
									userId: user!.id,
								})
							)
						)
					),
					Effect.andThen(
						Effect.succeed({
							message: 'Token deleted',
						})
					),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('adminRevokeUserApiToken', ({ payload: { tokenID, userID } }) =>
				Effect.all([
					isAuthorized('isAdmin'),
					StudioCMSSDK,
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([adminUser, { REST_API }]) =>
						REST_API.tokens.verify(tokenID).pipe(
							Effect.flatMap((tokenData) =>
								!tokenData
									? Effect.fail(new DashboardAPIError({ error: 'Token not found' }))
									: Effect.succeed(tokenData)
							),
							Effect.flatMap((tokenData) =>
								availablePermissionRanks.indexOf(tokenData.rank) >=
								availablePermissionRanks.indexOf(adminUser.permissionLevel)
									? Effect.fail(
											new DashboardAPIError({
												error: 'Unauthorized - insufficient permissions to revoke this token',
											})
										)
									: Effect.void
							),
							Effect.andThen(
								REST_API.tokens.delete({
									tokenId: tokenID,
									userId: userID,
								})
							)
						)
					),
					Effect.andThen(
						Effect.succeed({
							message: 'Token deleted',
						})
					),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
);
