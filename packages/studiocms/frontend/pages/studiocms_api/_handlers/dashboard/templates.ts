import { SDKCoreLayer } from 'studiocms:runtime';
import templateEngine, {
	type TemplateEngineService,
	type TemplateKeys,
} from 'studiocms:template-engine';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import {
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	sdkCatchErrors,
} from './_shared';

/**
 * Parses the updates for the email templates.
 */
const parseUpdates =
	(payload: { readonly [x: string]: string }) =>
	(
		engine: TemplateEngineService
	): Effect.Effect<Partial<Record<TemplateKeys, string>>, DashboardAPIError, never> => {
		const keys = engine.availableTemplates;
		type Keys = (typeof keys)[number];
		const updates: Partial<Record<Keys, string>> = {};
		for (const key of keys) {
			if (key in payload) {
				updates[key] = payload[key];
			}
		}

		if (Object.keys(updates).length === 0) {
			return Effect.fail(
				new DashboardAPIError({ error: 'No valid templates provided for update.' })
			);
		}

		return Effect.succeed(updates);
	};

/**
 * Handlers for template-related API endpoints.
 */
export const templatesHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'templates',
	(handlers) =>
		handlers.handle('updateEmailTemplates', ({ payload }) =>
			Effect.all([
				StudioCMSSDK,
				isAuthorized('isAdmin'),
				isDashboardApiEnabled,
				isDashboardInDemoMode,
			]).pipe(
				Effect.flatMap(([{ CONFIG }]) =>
					templateEngine.pipe(
						Effect.flatMap(parseUpdates(payload)),
						Effect.flatMap(CONFIG.templateConfig.update),
						Effect.andThen(
							Effect.succeed({
								message: 'Templates updated successfully',
							})
						)
					)
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags({
					...sdkCatchErrors,
					TemplateEngineError: () =>
						new DashboardAPIError({ error: 'Template engine error occurred.' }),
				})
			)
		)
);
