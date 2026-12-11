import { Schema, Struct } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { RestAPIAuthorization } from '../../../middleware';
import { RestAPIError } from '../../errors';
import {
	StudioCMSDynamicSiteConfigComplete,
	StudioCMSDynamicSiteConfigData,
	SuccessResponse,
} from '../../schemas';

/**
 * GET /settings
 * Retrieves the current settings.
 */
export const SettingsIndexGet = HttpApiEndpoint.get('getSettings', '/settings', {
	success: StudioCMSDynamicSiteConfigComplete,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Settings')
	.annotate(Summary, 'Retrieve Settings')
	.annotate(Description, 'Retrieves the current settings.')
	.middleware(RestAPIAuthorization);

/**
 * PATCH /settings
 * Updates the current settings.
 */
export const SettingsIndexPatch = HttpApiEndpoint.patch('updateSettings', '/settings', {
	payload: StudioCMSDynamicSiteConfigData.mapFields(Struct.map(Schema.optional)),
	success: SuccessResponse,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Update Settings')
	.annotate(Summary, 'Update Settings')
	.annotate(Description, 'Updates the current settings.')
	.middleware(RestAPIAuthorization);
