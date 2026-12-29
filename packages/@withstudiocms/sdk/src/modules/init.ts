import { Context, Effect, Layer } from 'effect';
import type { CacheService } from 'effectify/cache';
import type { Merge } from 'effectify/merge';
import type { DBClientLive, SDKDefaults, StorageManagerResolver } from '../context';
import type { StudioCMSSDKError } from '../errors';
import type { ConfigFinal, DynamicConfigEntry, StudioCMSSiteConfig, tsUsersSelect } from '../types';
import { SDKAuthModule } from './auth';
import { SDKConfigModule } from './config';

/**
 * SDK Init Module Interface
 *
 * Defines the structure of the initialization functions for the StudioCMS SDK.
 */
export interface InitModule {
	/**
	 * Initializes the StudioCMS SiteConfig table with the provided configuration.
	 *
	 * @param config - The configuration to insert into the SiteConfig table.
	 * @returns A promise that resolves to the inserted site configuration.
	 */
	siteConfig: (
		data: ConfigFinal<StudioCMSSiteConfig>
	) => Effect.Effect<DynamicConfigEntry<StudioCMSSiteConfig>, StudioCMSSDKError, never>;
	/**
	 * Initializes the StudioCMS Ghost User.
	 *
	 * The ghost user is a default user that is used to perform actions on behalf of the system as well as to replace deleted users.
	 *
	 * @returns A promise that resolves to the ghost user record.
	 */
	ghostUser: () => Effect.Effect<tsUsersSelect, StudioCMSSDKError, never>;
}

/**
 * Creates the SDK Init Module with the necessary dependencies.
 */
const makeSdkInitModule: Effect.Effect<InitModule, never, SDKConfigModule | SDKAuthModule> =
	Effect.all({ config: SDKConfigModule, auth: SDKAuthModule }).pipe(
		Effect.map(({ config, auth }) => ({
			siteConfig: config.siteConfig.init,
			ghostUser: auth.user.ghost.get,
		}))
	);

/**
 * SDK Init Module
 *
 * Provides access to the initialization functions for the StudioCMS SDK.
 */
export class SDKInitModule extends Context.Service<SDKInitModule, InitModule>()('SDKInitModule') {
	/**
	 * Creates an instance of the SDK Init Module with the provided dependencies.
	 *
	 * @param deps - The layer containing the necessary dependencies for the SDK Init Module.
	 * @returns A layer that provides the SDK Init Module.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKConfigModule | SDKAuthModule,
			StudioCMSSDKError,
			CacheService | SDKDefaults | DBClientLive | StorageManagerResolver | Merge
		>
	) => Layer.effect(this, makeSdkInitModule).pipe(Layer.provide(deps));
}
