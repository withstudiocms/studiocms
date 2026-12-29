import { VerifyEmail } from 'studiocms:auth/lib';
import { authConfig } from 'studiocms:config';
import { StudioCMSRoutes } from 'studiocms:lib';
import { Mailer } from 'studiocms:mailer';
import { Notifications } from 'studiocms:notifier';
import { oAuthProviders } from 'studiocms:plugins/auth/providers';
import { authKitLive, runtimeDepsLive } from 'studiocms:runtime';
import templateEngine from 'studiocms:template-engine';
import routeConfig from 'virtual:studiocms/route-config';
import { StudioCMSAuthApi } from '@withstudiocms/api-spec';
import { AuthAPIError } from '@withstudiocms/api-spec/auth';
import { AstroAPIContext } from '@withstudiocms/api-spec/middleware';
import { AuthKit } from '@withstudiocms/auth-kit';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect, Layer } from 'effect';
import { HttpServerResponse } from 'effect/http';
import { HttpApiBuilder } from 'effect/http-api';
import { NotFound } from 'effect/http-api/HttpApiError';
import { ResponseToHttpServerResponse } from 'effectify/web/handlers';
import { AuthSessionCookieName } from '#consts';
import { demoModeCheck } from '../_utils/demo-mode';
import { generateResetLink } from '../_utils/generate-reset-link';
import { isValueTrueOrNotFound } from '../_utils/value-true';
import { validateEmail } from '../_utils/verify-email';

/**
 * Checks if authentication is enabled and returns an effect.
 */
const isAuthEnabled: Effect.Effect<void, NotFound, never> = isValueTrueOrNotFound(
	routeConfig.dashboardEnabled
);

/**
 * Checks if username and password routes are enabled and returns an effect.
 */
const isUsernamePasswordRoutesEnabled = isValueTrueOrNotFound(
	authConfig.enabled && authConfig.providers.usernameAndPassword
);

/**
 * Checks if user registration is enabled and returns an effect.
 */
const isUserRegistrationEnabled = isValueTrueOrNotFound(
	authConfig.enabled && authConfig.providers.usernameAndPasswordConfig.allowUserRegistration
);

/**
 * Checks if OAuth is enabled and returns an effect.
 */
const isOAuthEnabled: Effect.Effect<void, NotFound, never> = isValueTrueOrNotFound(
	authConfig.enabled && routeConfig.dashboardEnabled && routeConfig.oAuthEnabled
);

/**
 * Checks if a value is not undefined and returns an effect.
 */
const isNotUndefined =
	(error: string) =>
	<T>(value: T | undefined): Effect.Effect<T, AuthAPIError, never> =>
		value !== undefined ? Effect.succeed(value) : Effect.fail(new AuthAPIError({ error }));

/**
 * Checks if a value is not null or undefined and returns an effect.
 */
const isNotNullOrUndefined = <T>(
	val: T | null | undefined,
	error: string
): Effect.Effect<T, AuthAPIError, never> =>
	val !== null && val !== undefined
		? Effect.succeed(val)
		: Effect.fail(new AuthAPIError({ error }));

/**
 * Retrieves the OAuth provider based on the provider name and type.
 */
const getOAuthProvider = (provider: string, type: 'initSession' | 'initCallback') => {
	const matchedProvider = oAuthProviders.find((p) => p.safeName === provider);
	if (!matchedProvider?.enabled || !matchedProvider[type]) {
		return Effect.fail(new NotFound());
	}
	return Effect.succeed(matchedProvider);
};

/**
 * Catch cases for authentication kit errors.
 */
const authKitCatchCases = {
	'@withstudiocms/auth-kit/src/errors.EncryptionError': () =>
		new AuthAPIError({ error: 'Encryption error occurred.' }),
	'@withstudiocms/auth-kit/src/errors.SessionError': () =>
		new AuthAPIError({ error: 'Session error occurred.' }),
	'@withstudiocms/auth-kit/src/errors.UserError': () =>
		new AuthAPIError({ error: 'User error occurred.' }),
};

/**
 * Catch cases for runtime dependency errors.
 */
const runtimeDepsCatchCases = {
	...authKitCatchCases,
	'effectify/smtp.SMTPError': () => new AuthAPIError({ error: 'SMTP error occurred.' }),
	DBClientInitializationError: () =>
		new AuthAPIError({ error: 'Database client initialization error occurred.' }),
	SDKInitializationError: () => new AuthAPIError({ error: 'SDK initialization error occurred.' }),
	StudioCMSCoreError: () => new AuthAPIError({ error: 'StudioCMS core error occurred.' }),
	StudioCMSSDKError: () => new AuthAPIError({ error: 'StudioCMS SDK error occurred.' }),
	TemplateEngineError: () => new AuthAPIError({ error: 'Template engine error occurred.' }),
};

/**
 * Handlers for the authentication routes within the StudioCMS Auth API.
 */
const authApiHandlers = HttpApiBuilder.group(StudioCMSAuthApi, 'auth', (handlers) =>
	handlers
		.handle('login', ({ payload: { password, username } }) =>
			Effect.all([
				StudioCMSSDK.pipe(
					Effect.flatMap(({ GET }) =>
						GET.users.byUsername(username).pipe(
							Effect.catch(() => new AuthAPIError({ error: 'Invalid username or password' })),
							Effect.flatMap(isNotUndefined('Invalid username or password'))
						)
					)
				),
				AuthKit,
				VerifyEmail,
				AstroAPIContext,

				// These are ran, but values are ignored... this is because they will fail the request if the feature is not enabled.
				isAuthEnabled,
				isUsernamePasswordRoutesEnabled,
				Effect.log(`Login attempt for username: ${username}`),
			]).pipe(
				Effect.flatMap(
					([
						existingUser,
						{
							Password: { verifyPasswordHash },
							Session: { createUserSession },
						},
						{ isEmailVerified },
						ctx,
					]) =>
						isNotNullOrUndefined(existingUser.password, 'Invalid username or password').pipe(
							Effect.flatMap((hash) =>
								verifyPasswordHash(hash, password).pipe(
									Effect.catch(() => new AuthAPIError({ error: 'Invalid username or password' }))
								)
							),
							Effect.flatMap((valid) =>
								valid
									? Effect.succeed(true)
									: Effect.fail(new AuthAPIError({ error: 'Invalid username or password' }))
							),
							Effect.andThen(
								isEmailVerified(existingUser).pipe(
									Effect.catch(() => new AuthAPIError({ error: 'Email address is not verified' }))
								)
							),
							Effect.flatMap((isEmailVerified) =>
								isEmailVerified
									? Effect.succeed(true)
									: Effect.fail(
											new AuthAPIError({
												error:
													'Email address is not verified. Please verify your email before logging in.',
											})
										)
							),
							Effect.andThen(
								createUserSession(existingUser.id, ctx).pipe(
									Effect.catch(() => new AuthAPIError({ error: 'Failed to create user session' }))
								)
							),
							Effect.andThen(Effect.log(`User ${existingUser.username} logged in successfully.`)),
							Effect.andThen(Effect.succeed({ ok: true }))
						)
				),
				Effect.provide(runtimeDepsLive),
				Effect.catchTags(runtimeDepsCatchCases)
			)
		)
		.handle('logout', () =>
			Effect.all([
				AuthKit,
				AstroAPIContext,

				// These are ran, but values are ignored... this is because they will fail the request if the feature is not enabled.
				isAuthEnabled,
			]).pipe(
				Effect.flatMap(
					([
						{
							Session: { validateSessionToken, deleteSessionTokenCookie, invalidateSession },
						},
						ctx,
					]) =>
						isNotNullOrUndefined(
							ctx.cookies.get(AuthSessionCookieName)?.value ?? null,
							'No session token found'
						).pipe(
							Effect.flatMap(validateSessionToken),
							Effect.flatMap(({ session, user }) =>
								Effect.all([
									isNotNullOrUndefined(session, 'No session token found'),
									isNotNullOrUndefined(user, 'No session token found'),
									// biome-ignore lint/style/noNonNullAssertion: this is checked above
								]).pipe(Effect.andThen(Effect.succeed(session!.id)))
							),
							Effect.flatMap(invalidateSession),
							Effect.andThen(deleteSessionTokenCookie(ctx)),
							Effect.andThen(
								Effect.succeed(HttpServerResponse.redirect(StudioCMSRoutes.mainLinks.baseSiteURL))
							),

							Effect.catchTag(
								'@withstudiocms/auth-kit/src/errors.SessionError',
								() => new AuthAPIError({ error: 'Invalid session token' })
							),
							Effect.catchTag('AuthAPIError', (error) =>
								error.error === 'No session token found'
									? deleteSessionTokenCookie(ctx).pipe(
											Effect.catch(
												() => new AuthAPIError({ error: 'Failed to clear session cookie' })
											),
											Effect.andThen(
												Effect.succeed(
													HttpServerResponse.redirect(StudioCMSRoutes.authLinks.loginURL)
												)
											)
										)
									: Effect.fail(error)
							)
						)
				),
				Effect.provide(authKitLive),
				Effect.catchTags(authKitCatchCases)
			)
		)
		.handle(
			'forgotPassword',
			Effect.fn(
				function* ({ payload: { email } }) {
					const [
						sdk,
						{ sendMail },
						{ sendAdminNotification },
						{
							locals: {
								StudioCMS: {
									siteConfig: { data: config },
								},
							},
						},
						engine,
					] = yield* Effect.all([
						StudioCMSSDK,
						Mailer,
						Notifications,
						AstroAPIContext,
						templateEngine,

						// These are ran, but values are ignored... this is because they will fail the request if the feature is not enabled.
						isAuthEnabled,
						isUsernamePasswordRoutesEnabled,
						demoModeCheck,
					]).pipe(
						Effect.catchTags({
							Unauthorized: () =>
								new AuthAPIError({
									error: 'Demo mode is enabled, this action is not allowed.',
								}),
						})
					);

					if (!config.enableMailer) {
						return yield* new AuthAPIError({
							error: 'Mailer is not enabled in the site configuration.',
						});
					}

					const checkEmail = yield* validateEmail(email).pipe(
						Effect.catch(
							(err) => new AuthAPIError({ error: `Email validation failed: ${String(err)}` })
						)
					);

					if (!checkEmail.success) {
						return yield* new AuthAPIError({
							error: checkEmail.error.message,
						});
					}

					const { emailSearch } = yield* sdk.AUTH.user
						.searchUsersForUsernameOrEmail('', checkEmail.data)
						.pipe(Effect.catch(() => new AuthAPIError({ error: 'Unknown Server Error' })));

					if (emailSearch.length === 0) {
						return {
							message: `If an account with the email ${email} exists, a password reset email has been sent.`,
						};
					}

					// Get the first user from the search results. There should only be one user with a given email address as we enforce unique email addresses in the system.
					const user = emailSearch[0];

					const token = yield* sdk.resetTokenBucket
						.new(user.id)
						.pipe(
							Effect.catch(
								(err) => new AuthAPIError({ error: `Token creation failed: ${err.toString()}` })
							)
						);

					if (!token) {
						return yield* new AuthAPIError({
							error: 'Failed to create password reset token.',
						});
					}

					yield* sendAdminNotification('user_updated', user.username).pipe(
						Effect.catch(
							(err) =>
								new AuthAPIError({ error: `Failed to send admin notification: ${err.toString()}` })
						)
					);

					if (!user.email) {
						return yield* new AuthAPIError({
							error: 'User does not have an email address.',
						});
					}

					const resetLink = generateResetLink(token);

					const { title: siteTitle, description, siteIcon } = config;

					const passwordResetTemplate = yield* engine
						.render('passwordReset', {
							site: { title: siteTitle, description, icon: siteIcon ?? undefined },
							data: { link: resetLink.toString() },
						})
						.pipe(
							Effect.catch(
								() => new AuthAPIError({ error: 'Failed to render password reset template.' })
							)
						);

					const mailRes = yield* sendMail({
						to: user.email,
						subject: 'Password Reset',
						html: passwordResetTemplate,
					}).pipe(
						Effect.catch(
							(err) =>
								new AuthAPIError({
									error: `Failed to send password reset email: ${err.toString()}`,
								})
						)
					);

					if (!mailRes) {
						return yield* new AuthAPIError({
							error: 'Failed to send password reset email.',
						});
					}

					if ('error' in mailRes) {
						return yield* new AuthAPIError({
							error: `Failed to send password reset email: ${mailRes.error}`,
						});
					}

					return {
						message: `If an account with the email ${email} exists, a password reset email has been sent.`,
					};
				},
				Effect.provide(runtimeDepsLive),
				Effect.catchTags(runtimeDepsCatchCases)
			)
		)
		.handle(
			'register',
			Effect.fn(
				function* ({ payload: { displayname, email, password, username } }) {
					const [
						{ AUTH },
						{
							User: { verifyUsernameInput, createLocalUser },
							Password: { verifyPasswordStrength },
							Session: { createUserSession },
						},
						{ sendVerificationEmail },
						ctx,
					] = yield* Effect.all([
						StudioCMSSDK,
						AuthKit,
						VerifyEmail,
						AstroAPIContext,

						// These are ran, but values are ignored... this is because they will fail the request if the feature is not enabled.
						isAuthEnabled,
						isUsernamePasswordRoutesEnabled,
						isUserRegistrationEnabled,
					]);

					const [verifyUsernameResponse, verifyPasswordResponse, checkEmail] = yield* Effect.all([
						verifyUsernameInput(username),
						verifyPasswordStrength(password),
						validateEmail(email),
					]).pipe(
						Effect.catch((err) => {
							console.error('Validation error:', err);
							return new AuthAPIError({ error: `Validation failed: ${String(err)}` });
						})
					);

					if (verifyUsernameResponse !== true) {
						return yield* new AuthAPIError({
							error: `Invalid username: ${verifyUsernameResponse}`,
						});
					}

					if (verifyPasswordResponse !== true) {
						return yield* new AuthAPIError({
							error: `Invalid password: ${verifyPasswordResponse}`,
						});
					}

					if (!checkEmail.success) {
						return yield* new AuthAPIError({
							error: checkEmail.error.message,
						});
					}

					const { usernameSearch, emailSearch } = yield* AUTH.user
						.searchUsersForUsernameOrEmail(username, checkEmail.data)
						.pipe(Effect.catch(() => new AuthAPIError({ error: 'Unknown Server Error' })));

					if (usernameSearch.length > 0 || emailSearch.length > 0) {
						return yield* new AuthAPIError({
							error: 'An account with this username or email already exists.',
						});
					}

					return yield* createLocalUser(displayname, username, email, password).pipe(
						Effect.flatMap((newUser) =>
							sendVerificationEmail(newUser.id).pipe(
								Effect.andThen(createUserSession(newUser.id, ctx))
							)
						),
						Effect.andThen(() => Effect.succeed({ ok: true })),
						Effect.catch(
							(err) => new AuthAPIError({ error: `User creation failed: ${String(err)}` })
						)
					);
				},
				Effect.provide(runtimeDepsLive),
				Effect.catchTags(runtimeDepsCatchCases)
			)
		)
);

/**
 * Handlers for the OAuth routes within the StudioCMS Auth API.
 */
const oAuthHandlers = HttpApiBuilder.group(StudioCMSAuthApi, 'oauth', (handlers) =>
	handlers
		.handle('oAuthInit', ({ params: { provider } }) =>
			isOAuthEnabled.pipe(
				Effect.andThen(getOAuthProvider(provider, 'initSession')),
				Effect.flatMap(({ initSession }) =>
					AstroAPIContext.pipe(
						Effect.flatMap((ctx) =>
							Effect.tryPromise({
								try: async () => initSession?.(ctx),
								catch: (error) => {
									console.error('API Error:', error);
									return new AuthAPIError({ error: 'Internal Server Error' });
								},
							})
						),
						Effect.flatMap(isNotUndefined('Failed to initialize OAuth session')),
						Effect.flatMap(ResponseToHttpServerResponse)
					)
				)
			)
		)
		.handle('oAuthCallback', ({ params: { provider } }) =>
			isOAuthEnabled.pipe(
				Effect.andThen(getOAuthProvider(provider, 'initCallback')),
				Effect.flatMap(({ initCallback }) =>
					AstroAPIContext.pipe(
						Effect.flatMap((ctx) =>
							Effect.tryPromise({
								try: async () => initCallback?.(ctx),
								catch: (error) => {
									console.error('API Error:', error);
									return new AuthAPIError({ error: 'Internal Server Error' });
								},
							})
						),
						Effect.flatMap(isNotUndefined('Failed to initialize OAuth callback')),
						Effect.flatMap(ResponseToHttpServerResponse)
					)
				)
			)
		)
);

/**
 * Dependencies for the authentication handlers.
 */
const authHandlersDeps = Layer.merge(authApiHandlers, oAuthHandlers);

/**
 * Handlers for the StudioCMS Auth API.
 */
export const authHandlers = HttpApiBuilder.layer(StudioCMSAuthApi).pipe(
	Layer.provide(authHandlersDeps)
);
