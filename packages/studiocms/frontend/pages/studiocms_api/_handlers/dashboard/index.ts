import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { Layer } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { apiTokensHandlers } from './api-tokens';
import { configHandlers } from './config';
import { contentHandlers } from './content';
import { createHandlers } from './create';
import { emailNotificationHandlers } from './email-notifications';
import { mailerHandlers } from './mailer';
import { pluginsHandlers } from './plugins';
import { profileHandlers } from './profile';
import { resetPasswordHandlers } from './reset-password';
import { searchHandlers } from './search';
import { taxonomyHandlers } from './taxonomy';
import { templatesHandlers } from './templates';
import { usersHandlers } from './users';
import { verifyEndpointHandlers } from './verify-endpoints';

/**
 * Dependencies for the dashboard handlers.
 */
const dashboardHandlersDeps = Layer.mergeAll(
	apiTokensHandlers,
	configHandlers,
	contentHandlers,
	createHandlers,
	emailNotificationHandlers,
	mailerHandlers,
	pluginsHandlers,
	profileHandlers,
	resetPasswordHandlers,
	searchHandlers,
	taxonomyHandlers,
	templatesHandlers,
	usersHandlers,
	verifyEndpointHandlers
);

/**
 * Dashboard API handlers.
 */
export const dashboardHandlers = HttpApiBuilder.layer(StudioCMSDashboardApiSpec).pipe(
	Layer.provide(dashboardHandlersDeps)
);
