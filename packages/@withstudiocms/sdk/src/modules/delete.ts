import type { DBCallbackFailure } from '@withstudiocms/kysely';
import type { DatabaseError, QueryError, QueryParseError } from '@withstudiocms/kysely/core/errors';
import { Context, Effect, Layer, Schema } from 'effect';
import { CacheService } from 'effectify/cache';
import type { Merge } from 'effectify/merge';
import { cacheTags } from '../consts';
import { DBClientLive, SDKDefaults, type StorageManagerResolver } from '../context';
import { KillSwitch, type StudioCMSSDKError } from '../errors';
import type { DeletionResponse, DeletionResult, ErrorResponse } from '../types';
import { SDKClearModule } from './clear';
import { SDKUpdateModule } from './update';
import { SDKUtilModule } from './util';

/**
 * Converts an error message into an effect that represents an error response.
 */
const toErrorResponse = (message: string) =>
	Effect.succeed({
		status: 'error',
		message,
	} as ErrorResponse);

/**
 * Handles errors that may occur during database operations.
 *
 * @param cause - The error cause.
 * @returns An effect that represents the error handling operation.
 */
const _handleErrors = Effect.catchTags<
	StudioCMSSDKError | DBCallbackFailure | DatabaseError,
	{
		StudioCMSSDKError: (cause: StudioCMSSDKError) => Effect.Effect<ErrorResponse, never, never>;
		DBCallbackFailure: (cause: DBCallbackFailure) => Effect.Effect<ErrorResponse, never, never>;
		NotFoundError: () => Effect.Effect<ErrorResponse, never, never>;
		QueryError: (cause: QueryError) => Effect.Effect<ErrorResponse, never, never>;
		QueryParseError: (cause: QueryParseError) => Effect.Effect<ErrorResponse, never, never>;
	}
>({
	StudioCMSSDKError: (cause) => toErrorResponse(cause.message),
	DBCallbackFailure: (cause) => toErrorResponse(cause.message),
	NotFoundError: () => toErrorResponse('database entry not found'),
	QueryError: (cause) => toErrorResponse(cause.message),
	QueryParseError: (cause) => toErrorResponse(cause.message),
});

/**
 * Delete Module Interface
 *
 * Defines the structure of the delete module and its operations.
 */
export interface DeleteModule {
	/**
	 * Deletes a page by its ID.
	 *
	 * @param id - The ID of the page to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	page: (id: string) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes page content by its ID.
	 *
	 * @param id - The ID of the page content to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	pageContent: (id: string) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes page content for a specific language by its ID and language.
	 *
	 * @param id - The ID of the page content to delete.
	 * @param lang - The language of the page content to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	pageContentLang: (id: string, lang: string) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes a tag by its ID.
	 *
	 * @param id - The ID of the tag to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	tags: (id: number) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes a category by its ID.
	 *
	 * @param id - The ID of the category to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	categories: (id: number) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes permissions for a specific user by their ID.
	 *
	 * @param userId - The ID of the user whose permissions to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	permissions: (userId: string) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes diff tracking entry by diff ID.
	 *
	 * @param id - The ID of the diff tracking entry to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	diffTracking: (id: string) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes a folder by its ID.
	 *
	 * @param folderId - The ID of the folder to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	folder: (folderId: string) => Effect.Effect<DeletionResult, never, never>;
	/**
	 * Deletes a user by their ID.
	 *
	 * @param userId - The ID of the user to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	user: (userId: string) => Effect.Effect<DeletionResult, never, never>;
}

/**
 * SDK Delete Module Implementation
 *
 * Provides the actual implementation for the delete module operations.
 */
const makeSdkDeleteModule = Effect.gen(function* () {
	const [
		{ withEncoder },
		clear,
		{ Users: users },
		update,
		{ GhostUserDefaults },
		{ invalidateTags },
	] = yield* Effect.all([
		DBClientLive,
		SDKClearModule,
		SDKUtilModule,
		SDKUpdateModule,
		SDKDefaults,
		CacheService,
	]);

	// ===========================================
	// DB Operations
	// ===========================================

	/**
	 * Deletes diff tracking entries by page ID.
	 *
	 * @param pageId - The ID of the page whose diff tracking entries are to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deleteDiffTrackingByPageId = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, pageId) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSDiffTracking')
					.where('pageId', '=', pageId)
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes diff tracking entry by diff ID.
	 *
	 * @param diffId - The ID of the diff tracking entry to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deleteDiffTrackingByDiffId = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, diffId) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSDiffTracking')
					.where('id', '=', diffId)
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes page content entries by page ID.
	 *
	 * @param pageId - The ID of the page whose content entries are to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deletePageContentByPageId = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, pageId) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSPageContent')
					.where('contentId', '=', pageId)
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes page data by page ID.
	 *
	 * @param pageId - The ID of the page to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deletePageDataById = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, pageId) =>
			db((client) =>
				client.deleteFrom('StudioCMSPageData').where('id', '=', pageId).executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes page content for a specific language by page ID and language.
	 *
	 * @param params - An object containing the page ID and language.
	 * @param params.id - The ID of the page content to be deleted.
	 * @param params.lang - The language of the page content to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deletePageContentLangByIdAndLang = withEncoder({
		encoder: Schema.Struct({
			id: Schema.String,
			lang: Schema.String,
		}),
		callbackFn: (db, { id, lang }) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSPageContent')
					.where((eb) => eb.and([eb('contentId', '=', id), eb('contentLang', '=', lang)]))
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes tags associated with a page by page ID.
	 *
	 * @param pageId - The ID of the page whose tags are to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deleteTagsById = withEncoder({
		encoder: Schema.Number,
		callbackFn: (db, id) =>
			db((client) =>
				client.deleteFrom('StudioCMSPageDataTags').where('id', '=', id).executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes categories associated with a page by page ID.
	 *
	 * @param pageId - The ID of the page whose categories are to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deleteCategoriesById = withEncoder({
		encoder: Schema.Number,
		callbackFn: (db, id) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSPageDataCategories')
					.where('id', '=', id)
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes permission data associated with a user by user ID.
	 *
	 * @param userId - The ID of the user whose permission data is to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deletePermissionDataByUserId = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, userId) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSPermissions')
					.where('user', '=', userId)
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes a folder by its ID.
	 *
	 * @param folderId - The ID of the folder to delete.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deleteFolderById = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, folderId) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSPageFolderStructure')
					.where('id', '=', folderId)
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Deletes a user by their ID.
	 *
	 * @param userId - The ID of the user to delete.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deleteUserById = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, userId) =>
			db((client) =>
				client.deleteFrom('StudioCMSUsersTable').where('id', '=', userId).executeTakeFirstOrThrow()
			),
	});

	// ===========================================
	// Helpers
	// ===========================================

	/**
	 * Deletes a page by its ID, handling related deletions and cache clearing.
	 *
	 * @param id - The ID of the page to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deletePageById = Effect.fn(
		(id: string): DeletionResponse =>
			_deleteDiffTrackingByPageId(id).pipe(
				Effect.flatMap(() => _deletePageContentByPageId(id)),
				Effect.flatMap(() => _deletePageDataById(id)),
				Effect.flatMap(() => clear.page.byId(id)),
				Effect.map(() => ({
					status: 'success' as const,
					message: `Page with ID ${id} has been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Deletes page content by its ID.
	 *
	 * @param id - The ID of the page content to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deletePageContent = Effect.fn(
		(id: string): DeletionResponse =>
			_deletePageContentByPageId(id).pipe(
				Effect.flatMap(() => clear.page.byId(id)),
				Effect.map(() => ({
					status: 'success' as const,
					message: `Page content with ID ${id} has been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Deletes page content for a specific language by its ID and language.
	 *
	 * @param id - The ID of the page content to delete.
	 * @param lang - The language of the page content to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deletePageContentLang = Effect.fn(
		(id: string, lang: string): DeletionResponse =>
			_deletePageContentLangByIdAndLang({ id, lang }).pipe(
				Effect.flatMap(() => clear.page.byId(id)),
				Effect.map(() => ({
					status: 'success' as const,
					message: `Page content with ID ${id} and language ${lang} has been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Deletes a tag by its ID.
	 *
	 * @param id - The ID of the tag to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deletePageTag = Effect.fn(
		(id: number): DeletionResponse =>
			_deleteTagsById(id).pipe(
				Effect.tap(() => invalidateTags(cacheTags.tags)),
				Effect.map(() => ({
					status: 'success' as const,
					message: `Tag with ID ${id} has been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Deletes a category by its ID.
	 *
	 * @param id - The ID of the category to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deletePageCategory = Effect.fn(
		(id: number): DeletionResponse =>
			_deleteCategoriesById(id).pipe(
				Effect.tap(() => invalidateTags(cacheTags.categories)),
				Effect.map(() => ({
					status: 'success' as const,
					message: `Category with ID ${id} has been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Deletes permissions for a specific user by their ID.
	 *
	 * @param userId - The ID of the user whose permissions to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deletePermission = Effect.fn(
		(userId: string): DeletionResponse =>
			_deletePermissionDataByUserId(userId).pipe(
				Effect.map(() => ({
					status: 'success' as const,
					message: `Permissions for user with ID ${userId} have been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Deletes diff tracking entry by diff ID.
	 *
	 * @param id - The ID of the diff tracking entry to be deleted.
	 * @returns An effect that represents the deletion operation.
	 */
	const _deleteDiffTracking = Effect.fn(
		(id: string): DeletionResponse =>
			_deleteDiffTrackingByDiffId(id).pipe(
				Effect.map(() => ({
					status: 'success' as const,
					message: `Diff tracking entry with ID ${id} has been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Deletes a folder by its ID.
	 *
	 * @param folderId - The ID of the folder to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deleteFolder = Effect.fn(
		(folderId: string): DeletionResponse =>
			_deleteFolderById(folderId).pipe(
				Effect.tap(() => Effect.all([update.folderList, update.folderTree])),
				Effect.map(() => ({
					status: 'success' as const,
					message: `Folder with ID ${folderId} has been deleted successfully`,
				})),
				_handleErrors
			)
	);

	/**
	 * Checks if the user ID is not the Ghost user ID.
	 *
	 * @param userId - The ID of the user to check.
	 * @returns An effect that fails with GhostUserError if the user ID is the Ghost user ID, otherwise succeeds with false.
	 */
	const _isNotGhostUser = (userId: string): Effect.Effect<boolean, KillSwitch, never> =>
		userId !== GhostUserDefaults.id ? Effect.fail(new KillSwitch()) : Effect.succeed(false);

	/**
	 * Deletes a user by their ID.
	 *
	 * @param userId - The ID of the user to delete.
	 * @returns An effect that resolves to a success or error message.
	 */
	const _deleteUser = Effect.fn(
		(userId: string): DeletionResponse =>
			_isNotGhostUser(userId).pipe(
				Effect.flatMap(() => users.clearUserReferences(userId)),
				Effect.flatMap(() => _deleteUserById(userId)),
				Effect.map(() => ({
					status: 'success' as const,
					message: `User with ID ${userId} has been deleted successfully`,
				})),
				Effect.catchTag('KillSwitch', () =>
					Effect.succeed({
						status: 'error' as const,
						message: `User with ID ${userId} is an internal user and cannot be deleted.`,
					})
				),
				_handleErrors
			)
	);

	// ===========================================
	// Exposed API
	// ===========================================

	/**
	 * Delete Module
	 */
	const DELETE = {
		page: _deletePageById,
		pageContent: _deletePageContent,
		pageContentLang: _deletePageContentLang,
		tags: _deletePageTag,
		categories: _deletePageCategory,
		permissions: _deletePermission,
		diffTracking: _deleteDiffTracking,
		folder: _deleteFolder,
		user: _deleteUser,
	};

	return DELETE;
});

/**
 * SDK Delete Module Class
 *
 * Provides a service class for the delete module, allowing it to be integrated with the SDK's dependency injection system.
 */
export class SDKDeleteModule extends Context.Service<SDKDeleteModule, DeleteModule>()(
	'SDKDeleteModule'
) {
	/**
	 * Creates an instance of the SDKDeleteModule with the provided dependencies.
	 *
	 * @param deps - The layer containing the necessary dependencies for the delete module.
	 * @returns A layer that provides the SDKDeleteModule.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKClearModule | SDKUtilModule | SDKUpdateModule,
			StudioCMSSDKError,
			CacheService | SDKDefaults | DBClientLive | StorageManagerResolver | Merge
		>
	) => Layer.effect(this, makeSdkDeleteModule).pipe(Layer.provide(deps));
}
