import { Brand, Context, Data, Effect, Layer } from 'effect';
import _nodemailer, {
	type MailDefaults,
	type SendMailOptions,
	type SMTPSentMessageInfo,
	type SMTPTransportOptions,
} from 'nodemailer';
import type Mail from 'nodemailer/lib/mailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import socks from 'socks';

export type { Mail, SMTPTransport, SMTPTransportOptions };

/**
 * Custom error class for SMTP-related errors.
 */
export class SMTPError extends Data.TaggedError('effectify/smtp.SMTPError')<{
	message: string;
	cause?: unknown;
}> {}

/**
 * Custom Transport interface for nodemailer that extends the SMTPTransport.Options to
 * include an optional proxy configuration.
 */
export interface Transport extends SMTPTransport.Options {
	proxy?: string;
}

/**
 * Configuration interface for the mail transporter.
 *
 * This interface defines the structure for configuring the mail transporter,
 * including options for the SMTP server, authentication, and TLS settings.
 * @interface TransportConfig
 * @property {Transport} [transport] - The transport options for the mail transporter.
 * @property {MailDefaults} [defaults] - Default options for the mail transporter.
 * Note: Proxy configuration is specified on `transport.proxy`.
 */
export type TransportConfig = {
	transport?: Transport;
	defaults?: MailDefaults;
} & Brand.Brand<'effectify/smtp.TransportConfig'>;

/**
 * Nominal type for TransportConfig to ensure type safety and prevent accidental misuse.
 * @remarks
 * The `Brand.nominal` utility is used to create a unique type that cannot be
 * accidentally substituted with other types, even if they have the same structure.
 * @example
 * ```typescript
 * const config: TransportConfig = {
 *   transport: {
 *     host: 'smtp.example.com',
 *     port: 587,
 *     secure: false,
 *     auth: {
 *       user: 'user',
 *       pass: 'pass'
 *     }
 *   }
 * };
 *
 * // This ensures that the config variable is treated as a TransportConfig type,
 * // preventing accidental assignment of incompatible types.
 * const transportConfig: TransportConfig = TransportConfig(config);
 * ```
 */
export const TransportConfig = Brand.nominal<TransportConfig>();

/**
 * Converts a TransportConfig object into a format suitable for nodemailer.
 *
 * This function extracts the transport options and proxy configuration from the provided
 * TransportConfig and returns an object that can be used to create a nodemailer transport.
 *
 * @param config - The TransportConfig object containing transport and defaults.
 * @returns An object with transport options, defaults, and proxy configuration.
 */
const convertTransporterConfig = Effect.fn((config: TransportConfig) =>
	Effect.try({
		try: () => {
			const { transport, defaults } = config;

			let transportOptions: SMTPTransport.Options | undefined;
			let proxyConfig: string | undefined;

			if (transport) {
				const { proxy, ...rest } = transport;
				transportOptions = rest as SMTPTransport.Options;
				proxyConfig = proxy;
			}
			return {
				proxy: proxyConfig,
				transport: transportOptions,
				defaults: defaults || undefined,
			};
		},
		catch: (cause) =>
			new SMTPError({
				message: `Failed to convert TransportConfig: ${cause instanceof Error ? cause.message : String(cause)}`,
				cause,
			}),
	})
);

/**
 * A context tag for SMTP transport configuration, extending the base Context.Tag
 * with the specific identifier 'SMTPTransportConfig'. This class is used to
 * provide and manage SMTP transport configuration within the application's context.
 *
 * @template SMTPTransportConfig - The type representing the SMTP transport config context.
 * @template TransportConfig - The type representing the SMTP transport configuration.
 *
 * @example
 * ```typescript
 * const smtpLayer = SMTPTransportConfig.makeLive({
 *   host: 'smtp.example.com',
 *   port: 587,
 *   secure: false,
 *   auth: { user: 'user', pass: 'pass' }
 * });
 * ```
 */
export class SMTPTransportConfig extends Context.Service<SMTPTransportConfig, TransportConfig>()(
	'effectify/smtp.SMTPTransportConfig'
) {
	/**
	 * Creates a live layer for the SMTP transport configuration using the provided config.
	 *
	 * @param config - The TransportConfig object containing SMTP transport settings.
	 * @returns A Layer that provides the SMTPTransportConfig service.
	 */
	static Make = (config: TransportConfig) =>
		Layer.succeed(SMTPTransportConfig, TransportConfig(config));
}

/**
 * Defines the interface for the SMTP service, specifying the available methods
 * and their corresponding effect types.
 */
export interface SMTPServiceDef {
	Mailer: <T>(
		fn: (mailer: Mail<SMTPSentMessageInfo, SMTPTransportOptions>) => Promise<T> | T
	) => Effect.Effect<T, SMTPError, never>;
	verifyTransport: () => Effect.Effect<true, SMTPError, never>;
	sendMail: (mailOptions: SendMailOptions) => Effect.Effect<SMTPSentMessageInfo, SMTPError, never>;
	isIdle: () => Effect.Effect<boolean, SMTPError, never>;
	getVersionString: () => Effect.Effect<string, SMTPError, never>;
	close: () => Effect.Effect<void, SMTPError, never>;
}

/**
 * The effect that sets up the SMTP service, providing the necessary transport configuration.
 */
const smtpServiceEffect: Effect.Effect<SMTPServiceDef, SMTPError, SMTPTransportConfig> = Effect.gen(
	function* () {
		//// Internal functions to handle nodemailer and SMTP transport creation

		/**
		 * Creates a nodemailer transport instance with the provided configuration.
		 */
		const nodemailer = Effect.fn(<T>(fn: (mailer: typeof _nodemailer) => T) =>
			Effect.try({
				try: () => fn(_nodemailer),
				// If an error occurs, we throw a new Error with a custom message.
				// This is useful for debugging and understanding where the error originated.
				// The cause is checked to see if it's an instance of Error, and if so,
				// we use its message; otherwise, we convert it to a string.
				catch: (cause) =>
					new SMTPError({
						message: `Failed to run nodemailer function: ${cause instanceof Error ? cause.message : String(cause)}`,
						cause,
					}),
			})
		);

		/**
		 * Creates a nodemailer transport instance with the provided options.
		 *
		 * @param transport - The transport options or instance to use.
		 * @param defaults - Default options for the transport.
		 * @param proxy - Optional proxy URL to use for the connection.
		 * @returns A promise that resolves with the created transport instance.
		 */
		const createTransport = Effect.fn(function* (rawMailerConfig: TransportConfig) {
			// Convert the raw configuration into a format suitable for nodemailer
			const { transport, defaults, proxy } = yield* convertTransporterConfig(rawMailerConfig);

			const transportInstance = yield* nodemailer((mailer) =>
				mailer.createTransport(transport, defaults)
			);

			if (proxy?.startsWith('socks')) {
				// If a proxy is provided, we need to set it up for the transport.
				transportInstance.set('proxy_socks_module', socks);
				transportInstance.setupProxy(proxy);
			}

			return transportInstance;
		});

		//// Main service setup

		// Load the SMTPTransportConfig from the context
		const rawMailerConfig = yield* SMTPTransportConfig;

		// Create the nodemailer transport instance with the provided configuration
		const _mailer = yield* createTransport(rawMailerConfig);

		//// Public methods exposed by the SMTPService

		/**
		 * Runs a function with the nodemailer transport instance within an Effect context.
		 */
		const Mailer = Effect.fn(function* <T>(fn: (mailer: typeof _mailer) => Promise<T> | T) {
			return yield* Effect.tryPromise({
				try: () => Promise.resolve().then(() => fn(_mailer)),
				catch: (cause) =>
					new SMTPError({
						message: `Failed to run Mailer function: ${
							cause instanceof Error ? cause.message : String(cause)
						}`,
						cause,
					}),
			});
		});

		/**
		 * Verifies the SMTP transport configuration.
		 *
		 * This function checks if the SMTP transport is correctly configured and can connect to the server.
		 * It returns a promise that resolves with a boolean indicating success or failure.
		 *
		 * @returns A promise that resolves with true if the transport is verified, or throws an error if verification fails.
		 */
		const verifyTransport = Effect.fn(function* () {
			return yield* Effect.tryPromise({
				try: () => _mailer.verify(),
				// If an error occurs during verification, we throw a new Error with a custom message.
				// This helps in debugging SMTP configuration issues.
				catch: (cause) =>
					new SMTPError({
						message: `Failed to verify SMTP transport: ${cause instanceof Error ? cause.message : String(cause)}`,
						cause,
					}),
			});
		});

		/**
		 * Sends an email using the configured SMTP transport.
		 *
		 * This function takes mail options and sends an email, returning a promise that resolves with the sent message info.
		 *
		 * @param mailOptions - The options for the email to be sent.
		 * @returns A promise that resolves with the sent message info or throws an error if sending fails.
		 */
		const sendMail = (mailOptions: Mail.Options) =>
			Effect.tryPromise({
				try: () => _mailer.sendMail(mailOptions),
				catch: (cause) =>
					new SMTPError({
						message: `Failed to send mail: ${cause instanceof Error ? cause.message : String(cause)}`,
						cause,
					}),
			});

		/**
		 * Checks if the SMTP transport is idle.
		 *
		 * This function returns a promise that resolves with a boolean indicating whether the transport is idle or not.
		 *
		 * @returns A promise that resolves with true if the transport is idle, or throws an error if checking fails.
		 */
		const isIdle = Effect.fn(function* () {
			return yield* Effect.try({
				try: () => _mailer.isIdle(),
				catch: (cause) =>
					new SMTPError({
						message: `Failed to check if SMTP transport is idle: ${cause instanceof Error ? cause.message : String(cause)}`,
						cause,
					}),
			});
		});

		/**
		 * Gets the version string of the SMTP transport.
		 *
		 * This function returns a promise that resolves with the version string of the transport.
		 *
		 * @returns A promise that resolves with the version string or throws an error if fetching fails.
		 */
		const getVersionString = Effect.fn(function* () {
			return yield* Effect.try({
				try: () => _mailer.getVersionString(),
				catch: (cause) =>
					new SMTPError({
						message: `Failed to get SMTP transport version string: ${cause instanceof Error ? cause.message : String(cause)}`,
						cause,
					}),
			});
		});

		/**
		 * Closes the SMTP transport connection.
		 *
		 * This function returns a promise that resolves when the transport is closed or throws an error if closing fails.
		 *
		 * @returns A promise that resolves when the transport is closed or throws an error if closing fails.
		 */
		const close = () =>
			Effect.try({
				try: () => _mailer.close(),
				catch: (cause) =>
					new SMTPError({
						message: `Failed to close SMTP transport: ${
							cause instanceof Error ? cause.message : String(cause)
						}`,
						cause,
					}),
			});

		return {
			Mailer,
			verifyTransport,
			sendMail,
			isIdle,
			getVersionString,
			close,
		};
	}
);

/**
 * The SMTPService class provides access to the SMTP service defined by SMTPServiceDef.
 * It extends the base Context.Service class with the specific identifier 'SMTPService'.
 */
export class SMTPService extends Context.Service<SMTPService, SMTPServiceDef>()(
	'effectify/smtp.SMTPService'
) {
	/**
	 * Creates a layer that provides the SMTP service using the given transport configuration options.
	 *
	 * @param options - The transport configuration options.
	 * @returns An effect that provides the SMTP service.
	 */
	static Make = (options: TransportConfig): Layer.Layer<SMTPService, SMTPError, never> =>
		Layer.effect(SMTPService, smtpServiceEffect).pipe(
			Layer.provide(SMTPTransportConfig.Make(options))
		);
}
