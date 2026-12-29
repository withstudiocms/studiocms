import { Context, Effect, Layer } from 'effect';
import { AuthKitOptions, PasswordModOptions, type RawAuthKitConfig } from './config';
import type { EncryptionError, SessionError, UserError } from './errors';
import {
	type EncryptionModule,
	EncryptionService,
	type PasswordModule,
	PasswordService,
	type SessionModule,
	SessionService,
	type UserModule,
	UserService,
} from './modules';
import { Scrypt } from './utils/scrypt';

/**
 * AuthKit interface providing access to various authentication modules.
 */
export interface AuthKitService {
	/**
	 * Encryption utilities
	 */
	Encryption: EncryptionModule;
	/**
	 * Password management utilities
	 */
	Password: PasswordModule;
	/**
	 * Session management utilities
	 */
	Session: SessionModule;
	/**
	 * User management utilities
	 */
	User: UserModule;
}

/**
 * Creates an AuthKit effect using the provided AuthKit options.
 */
const makeAuthKitEffect = Effect.fn('@withstudiocms/auth-kit/src/index.makeAuthKitEffect')(() =>
	AuthKitOptions.pipe(
		Effect.flatMap(({ CMS_ENCRYPTION_KEY, scrypt, session, userTools }) => {
			const livePasswordService = PasswordService.Make().pipe(Layer.provide(Scrypt.Make(scrypt)));
			const liveSessionService = SessionService.Make(session);
			return Effect.all({
				Encryption: EncryptionService,
				Password: PasswordService,
				Session: SessionService,
				User: UserService,
			}).pipe(
				Effect.provide(
					Layer.mergeAll(
						EncryptionService.Make().pipe(
							Layer.provide(PasswordModOptions.Live({ CMS_ENCRYPTION_KEY }))
						),
						livePasswordService,
						liveSessionService,
						UserService.Make({ session, userTools }).pipe(
							Layer.provide(Layer.merge(livePasswordService, liveSessionService))
						)
					)
				)
			);
		})
	)
);

/**
 * AuthKit service class providing access to authentication modules.
 */
export class AuthKit extends Context.Service<AuthKit, AuthKitService>()(
	'@withstudiocms/auth-kit/src/index.AuthKit'
) {
	/**
	 * Creates an AuthKit service layer using the provided raw configuration.
	 *
	 * @param config - The raw AuthKit configuration object.
	 * @returns A Layer that provides the AuthKit service.
	 */
	static Make = (
		config: RawAuthKitConfig
	): Layer.Layer<AuthKit, EncryptionError | SessionError | UserError, never> =>
		Layer.effect(this, makeAuthKitEffect().pipe(Effect.provide(AuthKitOptions.Live(config))));
}
