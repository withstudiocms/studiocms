import { Context, Effect, Layer } from 'effect';
import type { CacheService } from 'effectify/cache';
import type { Merge } from 'effectify/merge';
import { type DBClientLive, SDKDefaults, type StorageManagerResolver } from '../context';
import type { StudioCMSSDKError } from '../errors';
import type { DynamicConfigEntry, StudioCMSNotificationSettings } from '../types';
import { SDKConfigModule } from './config';

/**
 * Notification Settings Module
 *
 * Defines the interface for site-specific notification settings operations.
 */
export interface NotificationSettingsModule {
	/**
	 * Site-specific notification settings.
	 */
	site: {
		/**
		 * Retrieves the site-wide notification settings.
		 */
		get: () => Effect.Effect<
			DynamicConfigEntry<StudioCMSNotificationSettings>,
			StudioCMSSDKError,
			never
		>;
		/**
		 * Updates the site-wide notification settings.
		 */
		update: (
			settings: Omit<StudioCMSNotificationSettings, '_config_version'>
		) => Effect.Effect<DynamicConfigEntry<StudioCMSNotificationSettings>, StudioCMSSDKError, never>;
	};
}

/**
 * Creates the SDK notification settings module effect.
 *
 * This effect constructs the notification settings module with its dependencies and provides
 * the implementation for retrieving and updating site-specific notification settings.
 */
const makeSdkNotificationSettingsModule: Effect.Effect<
	NotificationSettingsModule,
	never,
	SDKConfigModule | SDKDefaults
> = Effect.all({
	config: SDKConfigModule,
	defaults: SDKDefaults,
}).pipe(
	Effect.map(({ config, defaults }) => ({
		site: {
			get: Effect.fn(() =>
				config.notificationConfig
					.get()
					.pipe(
						Effect.flatMap((data) =>
							data
								? Effect.succeed(data)
								: config.notificationConfig.init(defaults.NotificationSettingsDefaults)
						)
					)
			),
			update: (settings: Omit<StudioCMSNotificationSettings, '_config_version'>) =>
				config.notificationConfig.update(settings),
		},
	}))
);

/**
 * SDK Notification Settings Module
 *
 * Provides the implementation for the notification settings module within the SDK.
 */
export class SDKNotificationSettingsModule extends Context.Service<
	SDKNotificationSettingsModule,
	NotificationSettingsModule
>()('SDKNotificationSettings') {
	/**
	 * Creates the SDK notification settings module layer with the provided dependencies.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKConfigModule,
			never,
			CacheService | Merge | DBClientLive | StorageManagerResolver
		>
	) => Layer.effect(this, makeSdkNotificationSettingsModule).pipe(Layer.provide(deps));
}
