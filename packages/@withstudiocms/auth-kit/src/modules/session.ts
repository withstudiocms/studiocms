import { encodeBase32LowerCaseNoPadding } from '@withstudiocms/internal_helpers/encoding';
import type { APIContext, AstroGlobal } from 'astro';
import { Context, Effect, Layer } from 'effect';
import { SessionError, useSessionError, useSessionErrorPromise } from '../errors';
import type { SessionConfig, SessionValidationResult, UserSession } from '../types';
import { defaultSessionConfig, makeExpirationDate, makeSessionId } from '../utils/session';

/**
 * Interface representing the session management module.
 */
export interface SessionModule {
	/**
	 * Generates a session token.
	 *
	 * This function creates a random 20-byte array and encodes it using
	 * base32 encoding without padding. The resulting string is used as
	 * a session token.
	 */
	generateSessionToken: () => Effect.Effect<string, SessionError, never>;
	/**
	 * Creates a new session for a user.
	 *
	 * @param token - The token used to create the session.
	 * @param userId - The ID of the user for whom the session is being created.
	 * @returns The created session object.
	 */
	createSession: (token: string, userId: string) => Effect.Effect<UserSession, SessionError, never>;
	/**
	 * Validates a session token by checking its existence and expiration in the database.
	 * If the session is valid but close to expiration, it extends the session expiration time.
	 * If the session is expired, it deletes the session from the database.
	 *
	 * @param token - The session token to validate.
	 * @returns A promise that resolves to an object containing the session and user information.
	 *          If the session is invalid or expired, both session and user will be null.
	 */
	validateSessionToken: (
		token: string
	) => Effect.Effect<SessionValidationResult, SessionError, never>;
	/**
	 * Invalidates a session by deleting it from the database.
	 *
	 * @param sessionId - The unique identifier of the session to be invalidated.
	 * @returns A promise that resolves when the session has been successfully deleted.
	 */
	invalidateSession: (sessionId: string) => Effect.Effect<void, SessionError, never>;
	/**
	 * Sets a session token cookie in the provided API context.
	 *
	 * @param context - The API context where the cookie will be set.
	 * @param token - The session token to be stored in the cookie.
	 * @param expiresAt - The expiration date of the cookie.
	 * @param secure - Whether the cookie should be marked as secure.
	 */
	setSessionTokenCookie: (
		context: APIContext | AstroGlobal,
		token: string,
		expiresAt: Date,
		secure?: boolean | undefined
	) => Effect.Effect<void, SessionError, never>;
	/**
	 * Deletes the session token cookie by setting it with an empty value and a max age of 0.
	 *
	 * @param context - The context in which the cookie is being set. This can be either an APIContext or AstroGlobal.
	 * @param secure - Whether the cookie should be marked as secure.
	 */
	deleteSessionTokenCookie: (
		context: APIContext | AstroGlobal,
		secure?: boolean | undefined
	) => Effect.Effect<void, SessionError, never>;
	/**
	 * Sets an OAuth session token cookie in the given API context.
	 *
	 * @param context - The API context which contains the cookies object.
	 * @param key - The name of the cookie to set.
	 * @param value - The value of the cookie to set.
	 * @param secure - Whether the cookie should be marked as secure.
	 */
	setOAuthSessionTokenCookie: (
		context: APIContext | AstroGlobal,
		key: string,
		value: string,
		secure?: boolean | undefined
	) => Effect.Effect<void, SessionError, never>;
	/**
	 * Creates a new user session.
	 *
	 * @param userId - The ID of the user for whom the session is being created.
	 * @param context - The API context which includes request and response objects.
	 * @returns A promise that resolves when the session has been successfully created.
	 * @param secure - Whether the cookies should be marked as secure.
	 */
	createUserSession: (
		userId: string,
		context: APIContext | AstroGlobal,
		secure?: boolean | undefined
	) => Effect.Effect<void, SessionError, never>;
}

const makeSessionServiceEffect = Effect.fn(
	'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect'
)(function* (config: SessionConfig) {
	const { expTime, cookieName, sessionTools } = {
		...defaultSessionConfig,
		...config,
	} as SessionConfig;

	if (!sessionTools) {
		return yield* new SessionError({
			cause: 'Session tools must be provided in the configuration',
		});
	}

	if (!Number.isFinite(expTime) || expTime <= 0) {
		return yield* new SessionError({
			cause: 'Invalid session config: expTime must be a positive number (ms)',
		});
	}
	if (typeof cookieName !== 'string' || cookieName.trim().length === 0) {
		return yield* new SessionError({
			cause: 'Invalid session config: cookieName must be a non-empty string',
		});
	}

	const expTimeHalf = expTime / 2;
	const defaultSecure = process.env.NODE_ENV === 'production';

	const generateSessionToken = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.generateSessionToken'
	)(() =>
		useSessionError(() => {
			const data = new Uint8Array(20);
			const random = crypto.getRandomValues(data);
			const returnable = encodeBase32LowerCaseNoPadding(random);
			return returnable;
		})
	);

	const createSession = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.createSession'
	)(function* (token: string, userId: string) {
		const [sessionId, expirationDate] = yield* Effect.all([
			makeSessionId(token),
			makeExpirationDate(expTime),
		]);
		return yield* useSessionErrorPromise(() =>
			sessionTools.createSession({ expiresAt: expirationDate, id: sessionId, userId })
		);
	});

	const validateSessionToken = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.validateSessionToken'
	)(function* (token: string) {
		const sessionId = yield* makeSessionId(token);

		const nullSession: SessionValidationResult = {
			session: null,
			user: null,
		};

		const userSession = yield* useSessionErrorPromise(() =>
			sessionTools.sessionAndUserData(sessionId)
		);

		if (!userSession) {
			return nullSession;
		}

		const { user, session } = userSession;

		const now = Date.now();
		const expiresAtMs =
			session.expiresAt instanceof Date
				? session.expiresAt.getTime()
				: new Date(session.expiresAt).getTime();

		if (!Number.isFinite(expiresAtMs)) {
			// Corrupt/invalid stored date — invalidate defensively
			yield* useSessionErrorPromise(() => sessionTools.deleteSession(session.id));
			return nullSession;
		}

		if (now >= expiresAtMs) {
			yield* useSessionErrorPromise(() => sessionTools.deleteSession(session.id));
			return nullSession;
		}

		let sessionOut = session;
		if (now >= expiresAtMs - expTimeHalf) {
			const expiresAt = new Date(now + expTime);
			yield* useSessionErrorPromise(() =>
				sessionTools.updateSession(session.id, { ...session, expiresAt })
			);
			sessionOut = { ...session, expiresAt };
		}

		return { session: sessionOut, user } as SessionValidationResult;
	});

	const invalidateSession = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.invalidateSession'
	)((sessionId: string) => useSessionErrorPromise(() => sessionTools.deleteSession(sessionId)));

	const setSessionTokenCookie = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.setSessionTokenCookie'
	)((context: APIContext | AstroGlobal, token: string, expiresAt: Date, secure?: boolean) =>
		useSessionError(() =>
			context.cookies.set(cookieName, token, {
				httpOnly: true,
				sameSite: 'lax',
				secure: secure ?? defaultSecure,
				expires: expiresAt,
				path: '/',
			})
		)
	);

	const deleteSessionTokenCookie = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.deleteSessionTokenCookie'
	)((context: APIContext | AstroGlobal, secure?: boolean) =>
		useSessionError(() =>
			context.cookies.set(cookieName, '', {
				httpOnly: true,
				sameSite: 'lax',
				secure: secure ?? defaultSecure,
				maxAge: 0,
				path: '/',
			})
		)
	);

	const setOAuthSessionTokenCookie = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.setOAuthSessionTokenCookie'
	)((context: APIContext | AstroGlobal, key: string, value: string, secure?: boolean) =>
		useSessionError(() =>
			context.cookies.set(key, value, {
				httpOnly: true,
				sameSite: 'lax',
				secure: secure ?? defaultSecure,
				maxAge: 60 * 10,
				path: '/',
			})
		)
	);

	const createUserSession = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/session.makeSessionServiceEffect.createUserSession'
	)(function* (userId: string, context: APIContext | AstroGlobal, secure?: boolean) {
		const sessionToken = yield* generateSessionToken();
		const expirationDate = yield* makeExpirationDate(expTime);
		yield* createSession(sessionToken, userId);
		yield* setSessionTokenCookie(context, sessionToken, expirationDate, secure);
	});

	return {
		generateSessionToken,
		createSession,
		validateSessionToken,
		invalidateSession,
		setSessionTokenCookie,
		deleteSessionTokenCookie,
		setOAuthSessionTokenCookie,
		createUserSession,
	};
});

/**
 * Service class for managing user sessions.
 */
export class SessionService extends Context.Service<SessionService, SessionModule>()(
	'@withstudiocms/auth-kit/src/modules/session.SessionService'
) {
	/**
	 * Creates a layer for the session service using the provided configuration.
	 */
	static Make = (config: SessionConfig): Layer.Layer<SessionService, SessionError, never> =>
		Layer.effect(this, makeSessionServiceEffect(config));
}
