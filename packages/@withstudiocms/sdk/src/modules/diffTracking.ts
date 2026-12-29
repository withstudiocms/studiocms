import type { Diff2HtmlConfig } from 'diff2html';
import { Context, Effect, Layer, Schema } from 'effect';
import type { CacheService } from 'effectify/cache';
import type { DeleteResult } from 'kysely';
import { DBClientLive, type SDKDefaults, type StorageManagerResolver } from '../context';
import { StudioCMSSDKError } from '../errors';
import { createTwoFilesPatch, diffHTML } from '../lib/diff';
import { StudioCMSDiffTracking, StudioCMSPageData } from '../tables';
import type { diffItem, diffReturn, tsPageDataSelect } from '../types';
import { SDKUtilModule } from './util';

/**
 * Module for managing diff tracking in the StudioCMS SDK.
 */
export interface DiffTrackingModule {
	/**
	 * Inserts a new diff tracking record into the database.
	 *
	 * @param userId - The ID of the user making the change.
	 * @param pageId - The ID of the page being changed.
	 * @param data - An object containing the start and end content and metadata.
	 * @param diffLength - The maximum number of diffs to retain for the page.
	 * @returns The inserted diff tracking record with parsed metadata.
	 */
	insert: (
		userId: string,
		pageId: string,
		data: {
			content: {
				start: string;
				end: string;
			};
			metaData: {
				start: Partial<tsPageDataSelect>;
				end: Partial<tsPageDataSelect>;
			};
		},
		diffLength: number
	) => Effect.Effect<diffReturn, StudioCMSSDKError, never>;
	/**
	 * Clears all diff tracking records for a given page ID.
	 *
	 * @param pageId - The ID of the page to clear diff tracking records for.
	 * @returns The number of rows affected by the delete operation.
	 */
	clear: (input: string) => Effect.Effect<DeleteResult[], StudioCMSSDKError, never>;
	/**
	 * Reverts the page data and/or content to the state represented by the specified diff ID.
	 *
	 * @param id - The ID of the diff tracking record to revert to.
	 * @param type - The type of revert operation: 'content', 'data', or 'both'.
	 * @returns The reverted diff tracking record with parsed metadata.
	 */
	revertToDiff: (
		id: string,
		type: 'content' | 'data' | 'both'
	) => Effect.Effect<diffReturn, StudioCMSSDKError, never>;
	/**
	 * Utility functions for retrieving diff tracking records.
	 */
	get: {
		/**
		 * Retrieves all diff tracking records for a given page ID.
		 */
		byPageId: {
			/**
			 * Retrieves all diff tracking records for a given page ID.
			 */
			all: (pageId: string) => Effect.Effect<diffReturn[], StudioCMSSDKError, never>;
			/**
			 * Retrieves the latest `count` diff tracking records for a given page ID.
			 */
			latest: (
				pageId: string,
				count: number
			) => Effect.Effect<diffReturn[], StudioCMSSDKError, never>;
		};
		/**
		 * Retrieves all diff tracking records for a given user ID.
		 */
		byUserId: {
			/**
			 * Retrieves all diff tracking records for a given user ID.
			 */
			all: (userId: string) => Effect.Effect<diffReturn[], StudioCMSSDKError, never>;
			/**
			 * Retrieves the latest `count` diff tracking records for a given user ID.
			 */
			latest: (
				userId: string,
				count: number
			) => Effect.Effect<diffReturn[], StudioCMSSDKError, never>;
		};
		/**
		 * Retrieves a single diff tracking record by its ID.
		 */
		single: (diffId: string) => Effect.Effect<diffReturn | undefined, StudioCMSSDKError, never>;
	};
	/**
	 * Utility functions for diff tracking.
	 */
	utils: {
		/**
		 * Compares two metadata objects and returns the differences.
		 *
		 * @param obj1 - The first metadata object to compare.
		 * @param obj2 - The second metadata object to compare.
		 * @returns An array of differences, each containing the label, previous value, and current value.
		 */
		getMetaDataDifferences: <T extends Record<string, unknown>>(
			obj1: T,
			obj2: T
		) => Effect.Effect<
			{
				label: string;
				previous: unknown;
				current: unknown;
			}[],
			never,
			never
		>;
		/**
		 * Generates the HTML representation of a unified diff string.
		 *
		 * @param diff - The unified diff string to convert to HTML.
		 * @returns The HTML representation of the diff.
		 */
		getDiffHTML: (
			diff: string,
			options?: Diff2HtmlConfig | undefined
		) => Effect.Effect<string, StudioCMSSDKError, never>;
	};
}

/**
 * Creates the DiffTrackingModule with the necessary dependencies.
 */
const makeDiffTrackingModule: Effect.Effect<
	DiffTrackingModule,
	never,
	DBClientLive | SDKUtilModule
> = Effect.gen(function* () {
	const [
		{ withCodec, withEncoder },
		{
			Parsers: { fixDiff },
		},
	] = yield* Effect.all([DBClientLive, SDKUtilModule]);

	// ==================================================
	// DB Operations
	// ==================================================

	/**
	 * Selects all diff tracking records for a given page ID, ordered by timestamp ascending.
	 *
	 * @param pageId - The ID of the page to retrieve diff tracking records for.
	 * @returns An array of `StudioCMSDiffTracking.Select` records associated with the specified page ID.
	 */
	const _selectDiffByPageId = withCodec({
		encoder: Schema.String,
		decoder: Schema.Array(StudioCMSDiffTracking.Select),
		callbackFn: (db, pageId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSDiffTracking')
					.selectAll()
					.where('pageId', '=', pageId)
					.orderBy('timestamp', 'desc')
					.execute()
			),
	});

	/**
	 * Selects all diff tracking records for a given user ID, ordered by timestamp ascending.
	 *
	 * @param userId - The ID of the user to retrieve diff tracking records for.
	 * @returns An array of `StudioCMSDiffTracking.Select` records associated with the specified user ID.
	 */
	const _selectDiffByUserId = withCodec({
		encoder: Schema.String,
		decoder: Schema.Array(StudioCMSDiffTracking.Select),
		callbackFn: (db, userId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSDiffTracking')
					.selectAll()
					.where('userId', '=', userId)
					.orderBy('timestamp', 'asc')
					.execute()
			),
	});

	/**
	 * Selects a diff tracking record by its ID.
	 *
	 * @param diffId - The ID of the diff tracking record to retrieve.
	 * @returns The `StudioCMSDiffTracking.Select` record associated with the specified ID, or undefined if not found.
	 */
	const _selectDiffById = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSDiffTracking.Select),
		callbackFn: (db, diffId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSDiffTracking')
					.selectAll()
					.where('id', '=', diffId)
					.executeTakeFirst()
			),
	});

	/**
	 * Deletes a diff tracking record by its ID.
	 *
	 * @param diffId - The ID of the diff tracking record to delete.
	 * @returns The number of rows affected by the delete operation.
	 */
	const _deleteDiffById = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, diffId) =>
			db((client) => client.deleteFrom('StudioCMSDiffTracking').where('id', '=', diffId).execute()),
	});

	/**
	 * Inserts a new diff tracking record into the database.
	 *
	 * @param diff - The diff tracking record to insert.
	 * @returns The inserted `StudioCMSDiffTracking.Select` record.
	 */
	const _insertNewDiff = withCodec({
		encoder: StudioCMSDiffTracking.Insert,
		decoder: StudioCMSDiffTracking.Select,
		callbackFn: (db, diff) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSDiffTracking').values(diff).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSDiffTracking')
						.selectAll()
						.where('id', '=', diff.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Clears all diff tracking records for a given page ID.
	 *
	 * @param pageId - The ID of the page to clear diff tracking records for.
	 * @returns The number of rows affected by the delete operation.
	 */
	const clearPageDiffs = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, pageId) =>
			db((client) =>
				client.deleteFrom('StudioCMSDiffTracking').where('pageId', '=', pageId).execute()
			),
	});

	/**
	 * Updates the page metadata for a given diff tracking record.
	 *
	 * @param data - An object containing the ID of the diff tracking record and the new page metadata.
	 * @returns The number of rows affected by the update operation.
	 */
	const _setPageData = withEncoder({
		encoder: StudioCMSPageData.Update,
		callbackFn: (db, data) =>
			db((client) =>
				client
					.updateTable('StudioCMSPageData')
					.set(data)
					.where('id', '=', data.id as string)
					.execute()
			),
	});

	/**
	 * Updates the page content for a given diff tracking record.
	 *
	 * @param data - An object containing the ID of the diff tracking record and the new page content.
	 * @returns The number of rows affected by the update operation.
	 */
	const _setPageContent = withEncoder({
		encoder: Schema.Struct({
			contentId: Schema.String,
			content: Schema.String,
		}),
		callbackFn: (db, data) =>
			db((client) =>
				client
					.updateTable('StudioCMSPageContent')
					.set({ content: data.content })
					.where('contentId', '=', data.contentId as string)
					.execute()
			),
	});

	// ==================================================
	// Helpers
	// ==================================================

	/**
	 * Checks the number of diffs for a given page ID and removes the oldest diffs
	 * if the count exceeds the specified maximum.
	 */
	const _checkDiffsLengthAndRemoveOldestIfTooLong = Effect.fn(function* (
		pageId: string,
		maxDiffs: number
	) {
		const diffs = yield* _selectDiffByPageId(pageId);
		if (diffs.length > maxDiffs) {
			// Delete oldest diffs until we are within the limit
			const diffsToDelete = diffs.length - maxDiffs;
			for (let i = 0; i < diffsToDelete; i++) {
				const oldestDiff = diffs[i];
				yield* _deleteDiffById(oldestDiff.id);
			}
		}
	});

	// ==================================================
	// Main Diff Modules
	// ==================================================

	/**
	 * Inserts a new diff tracking record into the database after creating a unified diff
	 * between the start and end content. It also ensures that the number of stored diffs
	 * does not exceed the specified limit.
	 */
	const _insert = Effect.fn(
		(
			userId: string,
			pageId: string,
			data: {
				content: {
					start: string;
					end: string;
				};
				metaData: {
					start: Partial<tsPageDataSelect>;
					end: Partial<tsPageDataSelect>;
				};
			},
			diffLength: number
		) =>
			createTwoFilesPatch((patch) =>
				patch('Content', 'Content', data.content.start, data.content.end)
			).pipe(
				Effect.tap(() => _checkDiffsLengthAndRemoveOldestIfTooLong(pageId, diffLength)),
				Effect.flatMap((diff) =>
					_insertNewDiff({
						id: crypto.randomUUID(),
						pageId,
						userId,
						diff,
						pageContentStart: data.content.start,
						pageMetaData: JSON.stringify(data.metaData),
						timestamp: new Date().toISOString(),
					})
				),
				Effect.flatMap((insertedDiff) => fixDiff(insertedDiff as diffItem)),
				Effect.catch((cause) => new StudioCMSSDKError(cause))
			)
	);

	/**
	 * Retrieves all diff tracking records for a given page ID, with parsed metadata.
	 *
	 * @param pageId - The ID of the page to retrieve diff tracking records for.
	 * @returns An array of diff tracking records with parsed metadata.
	 */
	const _getByPageIdAll = Effect.fn((pageId: string) =>
		_selectDiffByPageId(pageId).pipe(Effect.flatMap((diffs) => fixDiff(diffs as diffItem[])))
	);

	/**
	 * Retrieves the latest `count` diff tracking records for a given page ID, with parsed metadata.
	 *
	 * @param pageId - The ID of the page to retrieve diff tracking records for.
	 * @param count - The number of latest diff tracking records to retrieve.
	 * @returns An array of the latest diff tracking records with parsed metadata.
	 */
	const _getByPageIdLatest = Effect.fn((pageId: string, count: number) =>
		_getByPageIdAll(pageId).pipe(Effect.map((diffs) => diffs.slice(0, count)))
	);

	/**
	 * Retrieves all diff tracking records for a given user ID, with parsed metadata.
	 *
	 * @param userId - The ID of the user to retrieve diff tracking records for.
	 * @returns An array of diff tracking records with parsed metadata.
	 */
	const _getByUserIdAll = Effect.fn((userId: string) =>
		_selectDiffByUserId(userId).pipe(Effect.flatMap((diffs) => fixDiff(diffs as diffItem[])))
	);

	/**
	 * Retrieves the latest `count` diff tracking records for a given user ID, with parsed metadata.
	 *
	 * @param userId - The ID of the user to retrieve diff tracking records for.
	 * @param count - The number of latest diff tracking records to retrieve.
	 * @returns An array of the latest diff tracking records with parsed metadata.
	 */
	const _getByUserIdLatest = Effect.fn((userId: string, count: number) =>
		_getByUserIdAll(userId).pipe(Effect.map((diffs) => diffs.slice(0, count)))
	);

	/**
	 * Retrieves a single diff tracking record by its ID, with parsed metadata.
	 *
	 * @param diffId - The ID of the diff tracking record to retrieve.
	 * @returns The diff tracking record with parsed metadata, or undefined if not found.
	 */
	// @effect-diagnostics-next-line effectSucceedWithVoid:off
	const _getSingleDiffById = Effect.fn((diffId: string) =>
		_selectDiffById(diffId).pipe(
			Effect.flatMap((diffOrNull) =>
				diffOrNull ? fixDiff(diffOrNull as diffItem) : Effect.succeed(undefined)
			)
		)
	);

	/**
	 * Reverts a diff tracking record to a previous state.
	 *
	 * @param id - The ID of the diff tracking record to revert.
	 * @param type - The type of revert to perform (content, data, or both).
	 * @returns The reverted diff tracking record with parsed metadata.
	 */
	const _revertToDiff = Effect.fn(
		function* (id: string, type: 'content' | 'data' | 'both') {
			// Get the diff entry by ID
			const diffEntry = yield* _selectDiffById(id);

			// If not found, fail with an error
			if (!diffEntry) {
				return yield* new StudioCMSSDKError({ message: 'Diff entry not found' });
			}

			// Determine what to revert based on the type
			const shouldRevertData = type === 'data' || type === 'both';
			const shouldRevertContent = type === 'content' || type === 'both';

			// Revert the content if needed
			if (shouldRevertData) {
				// Parse the page metadata
				const pageData = diffEntry.pageMetaData as diffReturn['pageMetaData'];

				// Ensure valid IDs are present
				if (!pageData.end.id || !pageData.start.id) {
					return yield* new StudioCMSSDKError({ message: 'Invalid page metadata for revert' });
				}

				// Update the page data to the start state
				yield* Schema.encodeEffect(StudioCMSPageData.Select)(pageData.start).pipe(
					Effect.flatMap(Schema.decodeEffect(StudioCMSPageData.Update)),
					Effect.flatMap(_setPageData)
				);
			}

			// Revert the content if needed
			if (shouldRevertContent) {
				yield* _setPageContent({
					content: diffEntry.pageContentStart,
					contentId: diffEntry.pageId,
				});
			}

			// Get all diffs for the page to determine which diffs to delete
			const allDiffs = yield* _selectDiffByPageId(diffEntry.pageId);

			// Find the index of the current diff
			const diffIndex = allDiffs.findIndex((d) => d.id === id);

			// Delete all diffs that came after this one
			for (let i = diffIndex + 1; i < allDiffs.length; i++) {
				const diffToDelete = allDiffs[i];
				yield* _deleteDiffById(diffToDelete.id);
			}

			// Return the reverted diff entry with parsed metadata
			return yield* fixDiff(diffEntry as diffItem);
		},
		Effect.catch((cause) => new StudioCMSSDKError(cause))
	);

	/**
	 * Compares two metadata objects and returns the differences.
	 *
	 * @param obj1 - The first metadata object to compare.
	 * @param obj2 - The second metadata object to compare.
	 * @returns An array of differences, each containing the label, previous value, and current value.
	 */
	const _getMetaDataDifferences = Effect.fn(function* <T extends Record<string, unknown>>(
		obj1: T,
		obj2: T
	) {
		const differences: { label: string; previous: unknown; current: unknown }[] = [];

		const Labels: Record<string, string> = {
			package: 'Page Type',
			title: 'Page Title',
			description: 'Page Description',
			showOnNav: 'Show in Navigation',
			slug: 'Page Slug',
			contentLang: 'Content Language',
			heroImage: 'Hero/OG Image',
			categories: 'Page Categories',
			tags: 'Page Tags',
			showAuthor: 'Show Author',
			showContributors: 'Show Contributors',
			parentFolder: 'Parent Folder',
			draft: 'Draft',
		};

		const processLabel = (label: string) =>
			Effect.sync(() => (Labels[label] ? Labels[label] : label));

		for (const label in obj1) {
			const blackListedLabels: string[] = [
				'publishedAt',
				'updatedAt',
				'authorId',
				'contributorIds',
			];
			if (blackListedLabels.includes(label)) continue;

			if (Object.hasOwn(obj1, label) && Object.hasOwn(obj2, label)) {
				if (obj1[label] !== obj2[label]) {
					if (Array.isArray(obj1[label]) && Array.isArray(obj2[label])) {
						// Deep comparison for arrays
						const arr1 = obj1[label] as unknown[];
						const arr2 = obj2[label] as unknown[];
						if (arr1.length === arr2.length && arr1.every((val, index) => val === arr2[index]))
							continue;
					}
					differences.push({
						label: yield* processLabel(label),
						previous: obj1[label],
						current: obj2[label],
					});
				}
			}
		}

		return differences;
	});

	return {
		insert: _insert,
		clear: (input) =>
			clearPageDiffs(input).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause))),
		revertToDiff: _revertToDiff,
		get: {
			byPageId: {
				all: (input) =>
					_getByPageIdAll(input).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause))),
				latest: (pageId: string, count: number) =>
					_getByPageIdLatest(pageId, count).pipe(
						Effect.catch((cause) => new StudioCMSSDKError(cause))
					),
			},
			byUserId: {
				all: (input) =>
					_getByUserIdAll(input).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause))),
				latest: (input, count) =>
					_getByUserIdLatest(input, count).pipe(
						Effect.catch((cause) => new StudioCMSSDKError(cause))
					),
			},
			single: (input) =>
				_getSingleDiffById(input).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause))),
		},
		utils: {
			getMetaDataDifferences: _getMetaDataDifferences,
			getDiffHTML: diffHTML,
		},
	};
});

/**
 * SDKDiffTracking class provides a static Make method to create a Layer for the DiffTrackingModule.
 */
export class SDKDiffTracking extends Context.Service<SDKDiffTracking, DiffTrackingModule>()(
	'SDKDiffTracking'
) {
	/**
	 * Creates a Layer for the DiffTrackingModule with the provided dependencies.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKUtilModule,
			StudioCMSSDKError,
			DBClientLive | CacheService | SDKDefaults | StorageManagerResolver
		>
	) => Layer.effect(this, makeDiffTrackingModule).pipe(Layer.provide(deps));
}
