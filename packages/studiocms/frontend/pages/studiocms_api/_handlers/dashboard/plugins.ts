import pluginList from 'studiocms:plugins';
import { settingsEndpoints } from 'studiocms:plugins/endpoints';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import type { APIContext } from 'astro';
import { Effect, pipe } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { AstroAPIContext } from 'effectify/astro';
import { webHandlerToEffectHttpHandler } from 'effectify/web/handlers';
import { isAuthorized, isDashboardApiEnabled, isDashboardInDemoMode } from './_shared';

/**
 * Type representing a settings endpoint for a plugin.
 */
type SettingsEndpoint = {
	identifier: string;
	onSave: import('astro').APIRoute;
};

/**
 * Filters the settings endpoints for a given plugin.
 */
const filterSettingsEndpoints = (
	plugin: string
): Effect.Effect<SettingsEndpoint, DashboardAPIError, never> =>
	pipe(
		pluginList.filter(({ settingsPage }) => !!settingsPage),
		(p) => p.find(({ identifier }) => identifier === plugin),
		(p) => {
			if (!p) {
				return Effect.fail(new DashboardAPIError({ error: 'Plugin not found' }));
			}
			const exists = settingsEndpoints.find(
				({ identifier, onSave }) => identifier === plugin && onSave !== null
			);
			if (!exists) {
				return Effect.fail(
					new DashboardAPIError({ error: 'Plugin does not have a settings page' })
				);
			}
			return Effect.succeed(
				exists as {
					identifier: string;
					onSave: import('astro').APIRoute;
				}
			);
		}
	);

/**
 * Converts a settings endpoint to a web handler.
 */
const toWebHandler = (ctx: APIContext) => (res: SettingsEndpoint) => async (_request: Request) =>
	res.onSave(ctx);

/**
 * Handlers for the plugins API endpoints in the StudioCMS dashboard.
 */
export const pluginsHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'plugins',
	(handlers) =>
		handlers.handle('savePluginSettings', ({ params: { plugin } }) =>
			Effect.all([
				AstroAPIContext,
				isDashboardApiEnabled,
				isDashboardInDemoMode,
				isAuthorized('isAdmin'),
			]).pipe(
				Effect.flatMap(([ctx]) =>
					filterSettingsEndpoints(plugin).pipe(
						Effect.map(toWebHandler(ctx)),
						Effect.flatMap(webHandlerToEffectHttpHandler)
					)
				),
				Effect.catchTags({
					'effectify/webHandler.WebHandlerError': (error) =>
						new DashboardAPIError({ error: error.message || 'Internal Server Error' }),
				})
			)
		)
);
