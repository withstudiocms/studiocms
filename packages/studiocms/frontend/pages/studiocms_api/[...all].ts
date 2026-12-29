import config from 'studiocms:config';
import {
	StudioCMSAuthApi,
	StudioCMSDashboardApiSpec,
	StudioCMSIntegrationsApiSpec,
	StudioCMSRestApiV1Spec,
	StudioCMSSDKApiSpec,
} from '@withstudiocms/api-spec';
import type { APIRoute } from 'astro';
import { Layer } from 'effect';
import { HttpRouter, HttpServerResponse } from 'effect/http';
import { HandlerToAstroRoute } from 'effectify/astro/http-api';
import * as Scalar from 'effectify/web/scalar';
import { authHandlers } from './_handlers/auth';
import { dashboardHandlers } from './_handlers/dashboard';
import { integrationsHandlers } from './_handlers/integrations';
import { restApiHandlers } from './_handlers/rest-api';
import { sdkHandlers } from './_handlers/sdk';
import { AstroLocalsMiddlewareLive, RestApiMiddlewareLive } from './_middleware';

/**
 * Scalar documentation layer for the StudioCMS API.
 */
const scalarDocsLive = Scalar.layer({
	title: 'StudioCMS API Documentation',
	description:
		'The Documentation for the StudioCMS API, including all available endpoints and specifications.',
	customHeader: {
		title: {
			text: 'StudioCMS API Documentation',
			link: '/studiocms_api/docs',
		},
		nav: [
			{
				text: 'StudioCMS Website',
				link: 'https://studiocms.dev',
			},
			{
				text: 'GitHub Repository',
				link: 'https://github.com/withstudiocms/studiocms',
			},
			{
				text: 'StudioCMS Discord',
				link: 'https://chat.studiocms.dev',
			},
		],
	},
	path: '/studiocms_api/docs',
	sources: [
		{
			title: 'Auth API',
			content: Scalar.openApiToString(StudioCMSAuthApi),
		},
		{
			title: 'Dashboard API',
			content: Scalar.openApiToString(StudioCMSDashboardApiSpec),
		},
		{
			title: 'Integrations API',
			content: Scalar.openApiToString(StudioCMSIntegrationsApiSpec),
		},
		{
			title: 'REST API v1',
			content: Scalar.openApiToString(StudioCMSRestApiV1Spec),
		},
		{
			title: 'SDK API',
			content: Scalar.openApiToString(StudioCMSSDKApiSpec),
		},
	],
});

/**
 * Catch-all handler for undefined routes.
 */
const catchAllHandler = HttpRouter.use((router) =>
	router.add('GET', '*', HttpServerResponse.redirect('/404'))
);

/**
 * Merged API handlers.
 */
const apiHandlers = Layer.mergeAll(
	authHandlers,
	dashboardHandlers,
	integrationsHandlers,
	restApiHandlers,
	sdkHandlers,
	catchAllHandler
);

/**
 * Dependencies for the API handlers.
 */
const apiHandlersDeps = Layer.mergeAll(RestApiMiddlewareLive, AstroLocalsMiddlewareLive);

/**
 * API handlers with provided dependencies.
 */
const apiHandlersLive = apiHandlers.pipe(Layer.provide(apiHandlersDeps));

/**
 * Merged API layer including documentation if enabled.
 */
const apiLive = config.features.api.apiDocs
	? Layer.merge(scalarDocsLive, apiHandlersLive)
	: apiHandlersLive;

/**
 * Handler for all integrations API routes.
 */
export const ALL: APIRoute = HandlerToAstroRoute(apiLive);
