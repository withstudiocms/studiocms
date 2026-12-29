import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { OpenApi } from 'effect/http-api';
import { layer as scalarLayer } from 'effectify/web/scalar';
import {
	StudioCMSAuthApi,
	StudioCMSDashboardApiSpec,
	StudioCMSIntegrationsApiSpec,
	StudioCMSRestApiV1Spec,
	StudioCMSSDKApiSpec,
} from '../src/index.js';

const authApiSpec = OpenApi.fromApi(StudioCMSAuthApi);
const dashboardApiSpec = OpenApi.fromApi(StudioCMSDashboardApiSpec);
const integrationsApiSpec = OpenApi.fromApi(StudioCMSIntegrationsApiSpec);
const restApiV1Spec = OpenApi.fromApi(StudioCMSRestApiV1Spec);
const sdkApiSpec = OpenApi.fromApi(StudioCMSSDKApiSpec);

// Create a route for the API documentation
const DocsRouteLive = scalarLayer({
	title: 'StudioCMS API Documentation',
	description:
		'The Documentation for the StudioCMS API, including all available endpoints and specifications.',
	customHeader: {
		title: {
			text: 'StudioCMS API Documentation',
			link: '/docs',
		},
	},
	path: '/docs',
	sources: [
		{
			title: 'Auth API',
			content: JSON.stringify(authApiSpec),
		},
		{
			title: 'Dashboard API',
			content: JSON.stringify(dashboardApiSpec),
		},
		{
			title: 'Integrations API',
			content: JSON.stringify(integrationsApiSpec),
		},
		{
			title: 'REST API v1',
			content: JSON.stringify(restApiV1Spec),
		},
		{
			title: 'SDK API',
			content: JSON.stringify(sdkApiSpec),
		},
	],
});

// Create the live API implementation
const MyApiLive = DocsRouteLive.pipe(
	HttpRouter.serve,
	Layer.provide(NodeHttpServer.layer(createServer, { port: 3000 }))
);

// Launch the API server with the live implementation
Layer.launch(MyApiLive).pipe(NodeRuntime.runMain);
