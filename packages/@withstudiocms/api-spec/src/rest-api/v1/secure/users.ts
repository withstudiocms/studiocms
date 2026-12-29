import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIAuthorization } from '../../../middleware';
import { RestAPIError } from '../../errors';
import {
	APISafeUserFields,
	RestUsersIdJSONData,
	RestUsersIndexJSONData,
	SuccessResponse,
	UsersV1GetSearchParams,
} from '../../schemas';

/**
 * GET /users
 * Retrieves a list of users.
 */
export const UsersIndexGet = HttpApiEndpoint.get('getUsers', '/users', {
	query: UsersV1GetSearchParams,
	success: Schema.Array(APISafeUserFields),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Users')
	.annotate(Summary, 'Retrieve Users')
	.annotate(
		Description,
		'Retrieves a list of users, with optional filtering by username, name, and rank.'
	)
	.middleware(RestAPIAuthorization);

/**
 * POST /users
 * Creates a new user.
 */
export const UsersIndexPost = HttpApiEndpoint.post('createUser', '/users', {
	payload: RestUsersIndexJSONData,
	success: APISafeUserFields,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		RestAPIError.annotate({
			httpApiStatus: 403,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Create User')
	.annotate(Summary, 'Create User')
	.annotate(Description, 'Creates a new user.')
	.middleware(RestAPIAuthorization);

/**
 * GET /users/{id}
 * Retrieves a user by their ID.
 */
export const UsersByIdGet = HttpApiEndpoint.get('getUser', '/users/:id', {
	params: {
		id: Schema.String,
	},
	success: APISafeUserFields,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get User by ID')
	.annotate(Summary, 'Retrieve User by ID')
	.annotate(Description, 'Retrieves a user by their ID.')
	.middleware(RestAPIAuthorization);

/**
 * PATCH /users/{id}
 * Updates a user by their ID.
 */
export const UsersByIdPatch = HttpApiEndpoint.patch('updateUser', '/users/:id', {
	params: {
		id: Schema.String,
	},
	success: APISafeUserFields,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
		RestAPIError.annotate({
			httpApiStatus: 403,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
	payload: RestUsersIdJSONData,
})
	.annotate(Title, 'Update User by ID')
	.annotate(Summary, 'Update User by ID')
	.annotate(Description, 'Updates a user by their ID.')
	.middleware(RestAPIAuthorization);

/**
 * DELETE /users/{id}
 * Deletes a user by their ID.
 */
export const UsersByIdDelete = HttpApiEndpoint.delete('deleteUser', '/users/:id', {
	params: {
		id: Schema.String,
	},
	success: SuccessResponse,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
		RestAPIError.annotate({
			httpApiStatus: 403,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Delete User by ID')
	.annotate(Summary, 'Delete User by ID')
	.annotate(Description, 'Deletes a user by their ID.')
	.middleware(RestAPIAuthorization);
