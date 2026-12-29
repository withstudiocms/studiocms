import { Notifications } from 'studiocms:notifier';
import { notifierLive, SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import type {
	TaxonomyDeletePayload,
	TaxonomyNode,
	TaxonomyPostPayload,
} from '@withstudiocms/api-spec/dashboard/schemas';
import { StudioCMSPageDataCategories, StudioCMSPageDataTags } from '@withstudiocms/api-spec/tables';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect, Schema } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import {
	categoriesToTaxonomyNodes,
	tagsToTaxonomyNodes,
} from '../../../../components/shared/taxonomy/shared.ts';
import {
	isAuthorized,
	isDashboardApiEnabled,
	sdkCatchErrors,
	verifyEmailCatchErrors,
} from './_shared';

/**
 * Handles the creation and editing of a category.
 */
const handleCategory = Effect.fn(function* ({
	mode,
	type: _,
	...categoryData
}: typeof TaxonomyPostPayload.Type) {
	const [sdk, notifier] = yield* Effect.all([StudioCMSSDK, Notifications]);
	const decoder = Schema.encodeSync(StudioCMSPageDataCategories.Select);
	const newId = yield* sdk.UTIL.Generators.generateRandomIDNumber(9);

	switch (mode) {
		case 'create': {
			const newCategory = yield* sdk.POST.databaseEntry.categories(
				decoder({
					...categoryData,
					id: categoryData.id && categoryData.id > 0 ? categoryData.id : newId,
				})
			);

			if (!newCategory) {
				return yield* new DashboardAPIError({ error: 'Failed to create category' });
			}

			yield* notifier
				.sendEditorNotification('new_category', categoryData.name)
				.pipe(Effect.catch(() => new DashboardAPIError({ error: 'Failed to send notification' })));

			return {
				message: 'Category created successfully',
			};
		}
		case 'edit': {
			if ('parent' in categoryData && categoryData.id === categoryData.parent) {
				return yield* new DashboardAPIError({
					error: 'Category cannot be its own parent',
				});
			}

			const updatedCategory = yield* sdk.UPDATE.categories(decoder(categoryData));

			if (!updatedCategory) {
				return yield* new DashboardAPIError({ error: 'Failed to update category' });
			}

			yield* notifier
				.sendEditorNotification('update_category', categoryData.name)
				.pipe(Effect.catch(() => new DashboardAPIError({ error: 'Failed to send notification' })));

			return {
				message: 'Category updated successfully',
			};
		}
		default:
			return yield* new DashboardAPIError({ error: 'Invalid mode' });
	}
});

/**
 * Handles the creation and editing of a tag.
 */
const handleTag = Effect.fn(function* ({
	mode,
	type: _,
	...tagData
}: typeof TaxonomyPostPayload.Type) {
	const [sdk, notifier] = yield* Effect.all([StudioCMSSDK, Notifications]);
	const decoder = Schema.encodeSync(StudioCMSPageDataTags.Select);
	const newId = yield* sdk.UTIL.Generators.generateRandomIDNumber(9);

	switch (mode) {
		case 'create': {
			const newTag = yield* sdk.POST.databaseEntry.tags(
				decoder({
					...tagData,
					id: tagData.id && tagData.id > 0 ? tagData.id : newId,
				})
			);

			if (!newTag) {
				return yield* new DashboardAPIError({ error: 'Failed to create tag' });
			}

			yield* notifier
				.sendEditorNotification('new_tag', tagData.name)
				.pipe(Effect.catch(() => new DashboardAPIError({ error: 'Failed to send notification' })));

			return {
				message: 'Tag created successfully',
			};
		}
		case 'edit': {
			const updatedTag = yield* sdk.UPDATE.tags(decoder(tagData));

			if (!updatedTag) {
				return yield* new DashboardAPIError({ error: 'Failed to update tag' });
			}

			yield* notifier
				.sendEditorNotification('update_tag', tagData.name)
				.pipe(Effect.catch(() => new DashboardAPIError({ error: 'Failed to send notification' })));

			return {
				message: 'Tag updated successfully',
			};
		}
		default:
			return yield* new DashboardAPIError({ error: 'Invalid mode' });
	}
});

/**
 * Handles the creation and editing of a category or tag based on the payload type.
 */
const handleTagOrCategory = (payload: typeof TaxonomyPostPayload.Type) => {
	switch (payload.type) {
		case 'categories':
			return handleCategory(payload);
		case 'tags':
			return handleTag(payload);
		default:
			return Effect.fail(
				new DashboardAPIError({
					error: 'Invalid taxonomy type',
				})
			);
	}
};

/**
 * Handles the deletion of a category.
 */
const handleDeleteCategory = Effect.fn(function* (payload: typeof TaxonomyDeletePayload.Type) {
	const [sdk, notifier] = yield* Effect.all([StudioCMSSDK, Notifications]);
	const allCategories = yield* sdk.GET.categories.getAll();
	const isParentCategory = allCategories.some((c) => c.parent === payload.id);
	if (isParentCategory) {
		return yield* new DashboardAPIError({
			error: 'Cannot delete category that has child categories',
		});
	}
	const foundCategory = allCategories.find((c) => c.id === payload.id);
	if (!foundCategory) {
		return yield* new DashboardAPIError({ error: 'Category not found' });
	}
	const deletionSuccess = yield* sdk.DELETE.categories(payload.id);
	if (!deletionSuccess) {
		return yield* new DashboardAPIError({ error: 'Failed to delete category' });
	}
	yield* notifier
		.sendEditorNotification('delete_category', foundCategory.name)
		.pipe(Effect.catch(() => new DashboardAPIError({ error: 'Failed to send notification' })));
	return {
		message: 'Category deleted successfully',
	};
});

/**
 * Handles the deletion of a tag.
 */
const handleDeleteTag = Effect.fn(function* (payload: typeof TaxonomyDeletePayload.Type) {
	const [sdk, notifier] = yield* Effect.all([StudioCMSSDK, Notifications]);
	const foundTag = yield* sdk.GET.tags.byId(payload.id);
	if (!foundTag) {
		return yield* new DashboardAPIError({ error: 'Tag not found' });
	}
	const deletionSuccess = yield* sdk.DELETE.tags(payload.id);
	if (!deletionSuccess) {
		return yield* new DashboardAPIError({ error: 'Failed to delete tag' });
	}
	yield* notifier
		.sendEditorNotification('delete_tag', foundTag.name)
		.pipe(Effect.catch(() => new DashboardAPIError({ error: 'Failed to send notification' })));
	return {
		message: 'Tag deleted successfully',
	};
});

/**
 * Handles the deletion of a taxonomy node, delegating to the appropriate handler based on type.
 */
const handleDeleteTaxonomy = (payload: typeof TaxonomyDeletePayload.Type) => {
	switch (payload.type) {
		case 'categories':
			return handleDeleteCategory(payload);
		case 'tags':
			return handleDeleteTag(payload);
		default:
			return Effect.fail(
				new DashboardAPIError({
					error: 'Invalid taxonomy type',
				})
			);
	}
};

/**
 * Re-maps the categories and tags into a single array of taxonomy nodes.
 */
const reMapTagsAndCategories = ([categories, tags]: [
	TaxonomyNode[],
	TaxonomyNode[],
]): TaxonomyNode[] => [...categories, ...tags];

/**
 * Groups all taxonomy-related API handlers under the 'taxonomy' route.
 */
export const taxonomyHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'taxonomy',
	(handlers) =>
		handlers
			.handle('taxonomy', ({ payload }) =>
				Effect.all([isDashboardApiEnabled, isAuthorized('isEditor')]).pipe(
					Effect.andThen(handleTagOrCategory(payload)),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error',
							}),
					})
				)
			)
			.handle('taxonomyDelete', ({ payload }) =>
				Effect.all([isDashboardApiEnabled, isAuthorized('isAdmin')]).pipe(
					Effect.andThen(handleDeleteTaxonomy(payload)),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error',
							}),
					})
				)
			)
			.handle('taxonomySearch', () =>
				Effect.all([StudioCMSSDK, isDashboardApiEnabled, isAuthorized('isEditor')]).pipe(
					Effect.flatMap(([{ GET }]) =>
						Effect.all([
							GET.categories.getAll().pipe(Effect.map(categoriesToTaxonomyNodes)),
							GET.tags.getAll().pipe(Effect.map(tagsToTaxonomyNodes)),
						])
					),
					Effect.map(reMapTagsAndCategories),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
);
