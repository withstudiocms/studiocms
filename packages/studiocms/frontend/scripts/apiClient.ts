import { site } from 'astro:config/client';
import {
	StudioCMSAuthApi,
	StudioCMSDashboardApiSpec,
	StudioCMSIntegrationsApiSpec,
	StudioCMSRestApiV1Spec,
	StudioCMSSDKApiSpec,
} from '@withstudiocms/api-spec';
import { Effect } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { type HttpApi, HttpApiClient, type HttpApiGroup } from 'effect/http-api';

// Get the base URL from the Astro client config, or default to localhost if not set.
const baseUrl = site ?? 'http://localhost:4321';

/**
 * Utility function to create an HTTP API client for a given API specification. This function takes an API specification as input and returns a configured HTTP client that can be used to make requests to the corresponding API endpoints. The client is set up with the base URL and uses the FetchHttpClient for making requests to the backend.
 */
const makeClient = <ApiId extends string, Groups extends HttpApiGroup.Constraint>(
	api: HttpApi.HttpApi<ApiId, Groups>
) =>
	HttpApiClient.make(api, {
		baseUrl,
	}).pipe(Effect.provide(FetchHttpClient.layer));

/**
 * Auth Client - A client for the StudioCMS Authentication API, allowing for interactions with the authentication endpoints defined in the API specification. This client is configured with the base URL and uses the FetchHttpClient for making requests to the backend.
 */
export const authClient = makeClient(StudioCMSAuthApi);

/**
 * Dashboard Client - A client for the StudioCMS Dashboard API, allowing for interactions with the dashboard endpoints defined in the API specification. This client is configured with the base URL and uses the FetchHttpClient for making requests to the backend.
 */
export const dashboardClient = makeClient(StudioCMSDashboardApiSpec);

/**
 * Integrations Client - A client for the StudioCMS Integrations API, allowing for interactions with the integration endpoints defined in the API specification. This client is configured with the base URL and uses the FetchHttpClient for making requests to the backend.
 */
export const integrationsClient = makeClient(StudioCMSIntegrationsApiSpec);

/**
 * REST Client - A client for the StudioCMS REST API v1, allowing for interactions with the REST endpoints defined in the API specification. This client is configured with the base URL and uses the FetchHttpClient for making requests to the backend.
 */
export const restClient = makeClient(StudioCMSRestApiV1Spec);

/**
 * SDK Client - A client for the StudioCMS SDK API, allowing for interactions with the SDK endpoints defined in the API specification. This client is configured with the base URL and uses the FetchHttpClient for making requests to the backend.
 */
export const sdkClient = makeClient(StudioCMSSDKApiSpec);
