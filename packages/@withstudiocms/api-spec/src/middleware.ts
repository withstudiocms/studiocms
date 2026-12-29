import { Context, Schema } from 'effect';
import { HttpApiMiddleware, HttpApiSecurity, OpenApi } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { AstroAPIContext } from 'effectify/astro/context';
import { RestAPIError } from './rest-api/errors';
import { StudioCMSUsersTable } from './tables';

export { AstroAPIContext };

/**
 * Session data structure extracted from Astro locals.
 */
export class LocalsSessionData extends Schema.Class<LocalsSessionData>('LocalsSessionData')({
	isLoggedIn: Schema.Boolean,
	permissionLevel: Schema.Literals(['owner', 'admin', 'editor', 'visitor', 'unknown']),
	user: Schema.NullOr(StudioCMSUsersTable.Select),
	userPermissionLevel: Schema.Struct({
		isVisitor: Schema.Boolean,
		isEditor: Schema.Boolean,
		isAdmin: Schema.Boolean,
		isOwner: Schema.Boolean,
	}),
}) {}

/**
 * Error thrown when Astro locals are missing or invalid.
 *
 * @remarks
 * This error indicates that the required Astro locals for user session data
 * are not present or the user is not authenticated.
 */
export class AstroLocalsMissing extends Schema.TaggedError<AstroLocalsMissing>()(
	'AstroLocalsMissing',
	{},
	{
		httpApiStatus: 401,
		description: 'Astro locals are missing or invalid. (User is not authenticated.)',
	}
) {}

/**
 * A Context Tag representing the current user session data extracted from Astro locals.
 */
export class CurrentUser extends Context.Service<CurrentUser, LocalsSessionData>()('CurrentUser') {}

/**
 * Middleware to extract user session data from Astro locals and provide it in the context.
 *
 * @remarks
 * This middleware checks the Astro locals for user session data. If the user is not logged in,
 * it throws an `AstroLocalsMissing` error. If the user is logged in, it provides the user session
 * data in the context under the `CurrentUser` tag.
 */
export class AstroLocalsMiddleware extends HttpApiMiddleware.Service<
	AstroLocalsMiddleware,
	{
		provides: CurrentUser;
	}
>()('AstroLocalsMiddleware', {
	error: AstroLocalsMissing,
	security: {
		localUser: HttpApiSecurity.apiKey({ key: 'AstroLocalUser' }).pipe(
			HttpApiSecurity.annotate(
				OpenApi.Description,
				"Astro Locals User Authentication (Uses Astro's Middleware provided locals)"
			)
		),
	},
}) {}

/**
 * Represents a REST API user with authentication credentials and access level.
 *
 * @remarks
 * This class defines the structure for API users, including their unique identifier,
 * authentication key, and role-based rank within the system.
 *
 * @property userId - The unique identifier for the user
 * @property key - The authentication key/token for the user
 * @property rank - The user's access level, which can be one of: 'owner', 'admin', 'editor', 'visitor', or 'unknown'
 *
 * @example
 * ```typescript
 * const user = new RestAPIUser({
 *   userId: "user-123",
 *   key: "api-key-xyz",
 *   rank: "editor"
 * });
 * ```
 */
export class RestAPIUser extends Schema.Class<RestAPIUser>('RestAPIUser')({
	userId: Schema.String,
	key: Schema.String,
	rank: Schema.Literals(['owner', 'admin', 'editor', 'visitor', 'unknown']),
}) {}

/**
 * Context tag for accessing the currently authenticated REST API user.
 *
 * This class provides a typed context tag that can be used with Effect's Context
 * system to inject and access the current REST API user throughout the application.
 *
 * @remarks
 * This is an Effect Context.Tag that enables dependency injection of the current
 * REST API user. Use this tag to access user information in Effect-based workflows.
 *
 * @example
 * ```typescript
 * import { Effect } from 'effect';
 *
 * const getUser = Effect.gen(function* () {
 *   const user = yield* CurrentRestAPIUser;
 *   return user;
 * });
 * ```
 */
export class CurrentRestAPIUser extends Context.Service<CurrentRestAPIUser, RestAPIUser>()(
	'CurrentRestAPIUser'
) {}

/**
 * Middleware for REST API authentication and authorization.
 *
 * This middleware handles bearer token authentication for the REST API endpoints.
 * When authentication fails, it returns an `Unauthorized` error response.
 * Upon successful authentication, it provides the `CurrentRestAPIUser` to downstream handlers.
 *
 * @remarks
 * The middleware uses HTTP bearer token security scheme for authentication.
 * The security scheme is documented in OpenAPI specification as "REST API Bearer Token Authentication".
 *
 * @see {@link HttpApiMiddleware.Tag} for the base middleware implementation
 * @see {@link CurrentRestAPIUser} for the authenticated user context
 * @see {@link Unauthorized} for the failure response type
 */
export class RestAPIAuthorization extends HttpApiMiddleware.Service<
	RestAPIAuthorization,
	{
		provides: CurrentRestAPIUser;
	}
>()('RestAPIAuthorization', {
	error: Schema.Union([Unauthorized, RestAPIError]),
	security: {
		restApiToken: HttpApiSecurity.bearer.pipe(
			HttpApiSecurity.annotate(OpenApi.Description, 'REST API Bearer Token Authentication')
		),
	},
}) {}
