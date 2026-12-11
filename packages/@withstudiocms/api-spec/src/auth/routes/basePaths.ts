import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { NotFound } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AuthAPIError } from '../errors';
import {
	AuthAPISuccess,
	JsonEmailPayload,
	JsonRegisterPayload,
	JsonUserPasswordPayload,
} from '../schemas';

/**
 * Endpoint for initiating forgot password process.
 *
 * @remarks
 * This endpoint sends a password reset email to the user if the email is registered.
 *
 * @returns A success message indicating that the password reset email has been sent
 * @throws {AuthAPIError} Returns a 400 status code for bad requests
 * @throws {AuthAPIError} Returns a 403 status code for forbidden access
 * @throws {AuthAPIError} Returns a 500 status code on server error
 */
export const forgotPasswordPost = HttpApiEndpoint.post('forgotPassword', '/forgot-password', {
	payload: JsonEmailPayload,
	success: AuthAPISuccess,
	error: Schema.Union([
		NotFound.annotate({
			httpApiStatus: 404,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 400,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 403,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Forgot Password')
	.annotate(Summary, 'Initiate password reset process')
	.annotate(Description, 'Sends a password reset email to the user if the email is registered.');

/**
 * Endpoint for user login.
 *
 * @remarks
 * This endpoint authenticates the user with provided credentials and creates a session.
 * It accepts a multipart/form-data payload containing username and password.
 *
 * @returns A no-content response on successful login
 * @throws {AuthAPIError} Returns a 400 status code for bad requests
 * @throws {AuthAPIError} Returns a 403 status code for forbidden access
 * @throws {AuthAPIError} Returns a 500 status code on server error
 */
export const loginPost = HttpApiEndpoint.post('login', '/login', {
	payload: JsonUserPasswordPayload,
	success: Schema.Struct({ ok: Schema.Boolean }).annotate({
		description: 'Returns an empty response on successful login for frontend to handle.',
	}),
	error: Schema.Union([
		NotFound.annotate({
			httpApiStatus: 404,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 400,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 403,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Login')
	.annotate(Summary, 'Authenticate user and create a session')
	.annotate(Description, 'Authenticates the user with provided credentials and creates a session.');

/**
 * Endpoint for user logout.
 *
 * @remarks
 * This endpoint terminates the current user session.
 *
 * @returns A redirect response on successful logout
 * @throws {AuthAPIError} Returns a 500 status code on server error
 */
export const logoutPost = HttpApiEndpoint.post('logout', '/logout', {
	success: Schema.Null.annotate({
		Description: 'Redirect... (Location header set to URL)',
		httpApiStatus: 302,
	}),
	error: Schema.Union([
		NotFound.annotate({
			httpApiStatus: 404,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Logout')
	.annotate(Summary, 'Terminate user session')
	.annotate(Description, 'Logs out the user by terminating the current session.');

/**
 * Endpoint for user registration.
 *
 * @remarks
 * This endpoint allows new users to create an account by providing necessary details.
 * It accepts a multipart/form-data payload containing username, password, email, and display name.
 *
 * @returns A no-content response on successful registration
 * @throws {AuthAPIError} Returns a 400 status code for bad requests
 * @throws {AuthAPIError} Returns a 500 status code on server error
 */
export const registerPost = HttpApiEndpoint.post('register', '/register', {
	success: Schema.Struct({ ok: Schema.Boolean }).annotate({
		description: 'Returns an empty response on successful registration for frontend to handle.',
	}),
	payload: JsonRegisterPayload,
	error: Schema.Union([
		NotFound.annotate({
			httpApiStatus: 404,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 400,
		}),
		AuthAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Register')
	.annotate(Summary, 'Create a new user account')
	.annotate(Description, 'Registers a new user account with the provided details.');
