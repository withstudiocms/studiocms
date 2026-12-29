import { Effect, Schema, Struct } from 'effect';
import { BooleanDefaultTrue } from '../custom.js';

/**
 * Schema for the username and password authentication provider configuration.
 */
export const UsernameAndPasswordConfigSchema = Schema.Struct({
	allowUserRegistration: BooleanDefaultTrue.annotate({
		description: 'Allow User Registration - Allows users to register an account',
	}),
})
	.mapFields(Struct.map(Schema.mutableKey))
	.annotate({
		title: 'Username and Password Auth Provider Configuration',
		description: 'Username and Password Auth Provider Configuration',
		identifier: 'UsernameAndPasswordConfig',
	});

/**
 * Schema for the authentication providers configuration.
 */
export const AuthProvidersConfigSchema = Schema.Struct({
	usernameAndPassword: BooleanDefaultTrue.annotate({
		description: 'Username and Password Auth Provider',
	}),
	usernameAndPasswordConfig: UsernameAndPasswordConfigSchema.pipe(
		Schema.withDecodingDefault(Effect.succeed({})),
		Schema.withConstructorDefault(Effect.succeed({}))
	).annotate({
		description:
			'Username and Password Auth Provider Configuration - Allows configuring the username and password authentication provider',
	}),
})
	.mapFields(Struct.map(Schema.mutableKey))
	.annotate({
		title: 'Auth Providers',
		description: 'Auth Providers - Allows enabling or disabling of the Authentication Providers',
		identifier: 'AuthProvidersConfig',
	});

/**
 * Schema for the authentication configuration.
 */
export const AuthConfigSchema = Schema.Struct({
	enabled: BooleanDefaultTrue.annotate({
		description: 'Auth Enabled - Allows enabling or disabling of the Authentication Configuration',
	}),
	providers: AuthProvidersConfigSchema.pipe(
		Schema.withDecodingDefault(Effect.succeed({})),
		Schema.withConstructorDefault(Effect.succeed({}))
	).annotate({
		description: 'Auth Providers Configuration - Allows configuring authentication providers',
	}),
})
	.mapFields(Struct.map(Schema.mutableKey))
	.annotate({
		title: 'Authentication Configuration',
		description: 'Authentication Configuration',
		identifier: 'AuthConfig',
	});

/**
 * Type for the authentication configuration.
 */
export type AuthConfig = typeof AuthConfigSchema.Encoded;

/**
 * Resolved type for the authentication configuration.
 */
export type AuthConfigResolved = typeof AuthConfigSchema.Type;
