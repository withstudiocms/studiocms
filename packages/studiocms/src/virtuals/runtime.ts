import { Mailer } from 'studiocms:mailer';
import { Notifications } from 'studiocms:notifier';
import { SDKCoreLayer } from 'studiocms:sdk';
import { AuthKit } from '@withstudiocms/auth-kit';
import { Layer, ManagedRuntime } from 'effect';
import { VerifyEmail } from './auth';
import { authKitConfig } from './services/auth';

export { SDKCoreLayer };

/**
 * The live layer for the Mailer service.
 */
export const mailerLive = Mailer.Make().pipe(Layer.provide(SDKCoreLayer));

/**
 * The live layer for the Notifier service.
 */
export const notifierLive = Notifications.Make().pipe(Layer.provide(SDKCoreLayer));

/**
 * The live layer for the AuthKit service.
 */
export const authKitLive = AuthKit.Make(authKitConfig);

/**
 * The live layer for the VerifyEmail service.
 */
export const verifyEmailLive = VerifyEmail.Make().pipe(
	Layer.provide(Layer.merge(SDKCoreLayer, mailerLive))
);

/**
 * The merged live layer containing all service layers.
 */
export const runtimeDepsLive = Layer.mergeAll(
	SDKCoreLayer,
	mailerLive,
	notifierLive,
	authKitLive,
	verifyEmailLive
);

/**
 * The managed runtime for the StudioCMS application.
 */
export const runtime = ManagedRuntime.make(runtimeDepsLive);

/**
 * The module type for the runtime virtual, including all service layers and the managed runtime.
 */
export type Mod = {
	/**
	 * The live layer for the SDKCore service.
	 */
	SDKCoreLayer: typeof SDKCoreLayer;

	/**
	 * The live layer for the Mailer service.
	 */
	mailerLive: typeof mailerLive;

	/**
	 * The live layer for the Notifier service.
	 */
	notifierLive: typeof notifierLive;

	/**
	 * The live layer for the AuthKit service.
	 */
	authKitLive: typeof authKitLive;

	/**
	 * The live layer for the VerifyEmail service.
	 */
	verifyEmailLive: typeof verifyEmailLive;

	/**
	 * The merged live layer containing all service layers.
	 */
	runtimeDepsLive: typeof runtimeDepsLive;

	/**
	 * The managed runtime for the StudioCMS application.
	 */
	runtime: typeof runtime;
};
