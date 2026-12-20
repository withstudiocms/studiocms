import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { IntegrationsAPIError } from '../errors';
import {
	DbStudioQueryError,
	DbStudioQueryRequestPayload,
	DbStudioQueryResponsePayload,
} from '../schemas';

/**
 * Endpoint to handle database queries for DB Studio integration.
 */
export const DbStudioQueryPost = HttpApiEndpoint.post('dbStudioQuery', '/db-studio/query', {
	payload: DbStudioQueryRequestPayload,
	success: Schema.Union([DbStudioQueryResponsePayload, DbStudioQueryError]),
	error: Schema.Union([
		Unauthorized.annotate({ httpApiStatus: 401 }),
		IntegrationsAPIError.annotate({ httpApiStatus: 500 }),
	]),
})
	.annotate(Title, 'DB Studio Query Endpoint')
	.annotate(Summary, 'DB Studio Query Endpoint')
	.annotate(
		Description,
		'Endpoint to handle database queries for DB Studio integration.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);
