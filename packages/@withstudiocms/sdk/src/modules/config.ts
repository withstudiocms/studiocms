import { StudioCMSDynamicConfigSettings } from '@withstudiocms/api-spec/tables';
import type { DatabaseError, DBCallbackFailure } from '@withstudiocms/kysely/core/errors';
import { Context, Effect, Layer, Schema } from 'effect';
import { CacheMissError, CacheService } from 'effectify/cache';
import { Merge } from 'effectify/merge';
import {
	cacheKeyGetters,
	cacheTags,
	MailerConfigId,
	MailerConfigVersion,
	NotificationSettingsId,
	NotificationSettingsVersion,
	SiteConfigId,
	SiteConfigVersion,
	TemplateConfigId,
	TemplateConfigVersion,
} from '../consts';
import { DBClientLive, StorageManagerResolver } from '../context';
import { StudioCMSSDKError } from '../errors';
import { resolveStorageManagerUrls } from '../lib/storage-manager';
import defaultTemplates from '../templates/mailer';
import {
	type ConfigFinal,
	castData,
	type DbQueryFn,
	type DynamicConfigEntry,
	type StudioCMSDynamicConfigBase,
	type StudioCMSMailerConfig,
	type StudioCMSNotificationSettings,
	type StudioCMSSiteConfig,
	type StudioCMSTemplateConfig,
} from '../types';

/**
 * Generates a cache key for the given configuration ID.
 *
 * @param id - The configuration ID.
 * @returns The generated cache key.
 */
const cacheKey = cacheKeyGetters.dynamicConfig;

/**
 * Cache options for dynamic configuration entries.
 */
const cacheOpts = { tags: cacheTags.dynamicConfig };

interface ConfigDynamicModule<T extends StudioCMSDynamicConfigBase> {
	get: () => Effect.Effect<DynamicConfigEntry<T> | undefined, StudioCMSSDKError, never>;
	update: (data: ConfigFinal<T>) => Effect.Effect<DynamicConfigEntry<T>, StudioCMSSDKError, never>;
	init: (data: ConfigFinal<T>) => Effect.Effect<DynamicConfigEntry<T>, StudioCMSSDKError, never>;
}

export interface ConfigModule {
	siteConfig: ConfigDynamicModule<StudioCMSSiteConfig>;
	mailerConfig: ConfigDynamicModule<StudioCMSMailerConfig>;
	notificationConfig: ConfigDynamicModule<StudioCMSNotificationSettings>;
	templateConfig: ConfigDynamicModule<StudioCMSTemplateConfig>;
}

const makeSdkConfigModule = Effect.gen(function* () {
	const [{ withCodec }, { merge }, cache, smResolver] = yield* Effect.all([
		DBClientLive,
		Merge,
		CacheService,
		StorageManagerResolver,
	]);

	const resolveUrls = resolveStorageManagerUrls(smResolver);

	/**
	 * Resolves storage manager URLs in the given dynamic configuration entry.
	 *
	 * @param attributes - The attribute or attributes to resolve.
	 * @returns A function that takes a dynamic configuration entry and returns an effect that yields the entry with resolved URLs.
	 */
	const resolveStorageManagerUrl =
		<F>(attributes: keyof F | (keyof F)[]) =>
		(obj: DynamicConfigEntry<F> | undefined) =>
			resolveUrls<F>(obj?.data as F, attributes).pipe(
				Effect.map((data) => {
					if (!data) return obj;
					return { ...obj, data } as DynamicConfigEntry<F>;
				})
			);

	// =================================================================
	// Database Operation Utilities
	// =================================================================

	/**
	 * Inserts a new dynamic configuration setting into the database.
	 *
	 * @param data - The dynamic configuration setting data to insert.
	 * @returns An effect that yields the inserted dynamic configuration entry or a database error.
	 */
	const _insert = withCodec({
		decoder: StudioCMSDynamicConfigSettings.Select,
		encoder: StudioCMSDynamicConfigSettings.Insert,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.insertInto('StudioCMSDynamicConfigSettings')
						.values(data)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSDynamicConfigSettings')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Selects a dynamic configuration setting from the database by its ID.
	 *
	 * @param id - The ID of the dynamic configuration setting to select.
	 * @returns An effect that yields the selected dynamic configuration entry or undefined if not found, or a database error.
	 */
	const _select = withCodec({
		decoder: Schema.UndefinedOr(StudioCMSDynamicConfigSettings.Select),
		encoder: Schema.String,
		callbackFn: (db, id) =>
			db((client) =>
				client
					.selectFrom('StudioCMSDynamicConfigSettings')
					.selectAll()
					.where('id', '=', id)
					.executeTakeFirst()
			),
	});

	/**
	 * Updates an existing dynamic configuration setting in the database.
	 *
	 * @param param0 - An object containing the ID of the configuration setting to update and the new data.
	 * @returns An effect that yields the updated dynamic configuration entry or a database error.
	 */
	const _update = withCodec({
		decoder: StudioCMSDynamicConfigSettings.Select,
		encoder: StudioCMSDynamicConfigSettings.Update,
		callbackFn: (db, { id, data }) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSDynamicConfigSettings')
						.set({ data })
						.where('id', '=', id)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSDynamicConfigSettings')
						.selectAll()
						.where('id', '=', id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	// =================================================================
	// Configuration Module Operations
	// =================================================================

	/**
	 * Helper function to create or update a dynamic configuration entry and update the cache.
	 *
	 * @param fn - The function to create or update the configuration entry.
	 * @returns A function that takes an ID and data, performs the create or update operation, and updates the cache.
	 */
	const _tappedCacheUpdate = (fn: DbQueryFn) =>
		Effect.fn(
			<DataType>(id: string, data: DataType) =>
				fn({ id, data: JSON.stringify(data) }).pipe(
					Effect.tap(() => cache.set<DataType>(cacheKey(id), data, cacheOpts))
				) as Effect.Effect<DynamicConfigEntry<DataType>, DBCallbackFailure | DatabaseError>
		);

	/**
	 * Updates the cache with the given configuration entry and returns it.
	 *
	 * @param id - The ID of the configuration entry.
	 * @param data - The configuration data.
	 * @returns An effect that yields the dynamic configuration entry.
	 */
	const setAndReturn = <DataType>(id: string, data: DataType) =>
		Effect.gen(function* () {
			yield* cache.set<DataType>(cacheKey(id), data, cacheOpts);
			return yield* castData<DataType>({ id, data });
		});

	/**
	 * Retrieves a fresh dynamic configuration entry from the database and updates the cache.
	 *
	 * @param id - The ID of the configuration entry to retrieve.
	 * @returns An effect that yields the dynamic configuration entry or undefined if not found, or a database error.
	 */
	const freshGet = Effect.fn(function* <DataType>(id: string) {
		// Fetch from DB
		const uncached = yield* _select(id);

		// If not found in DB, return undefined
		if (!uncached) return undefined;

		// Return result
		return yield* setAndReturn<DataType>(id, uncached.data as DataType);
	});

	// =================================================================
	// Configuration Module Methods
	// =================================================================

	/**
	 * Creates a new dynamic configuration entry in the database and updates the cache.
	 *
	 * @param id - The ID of the configuration entry to create.
	 * @param data - The configuration data to store.
	 * @returns An effect that yields the created dynamic configuration entry or a database error.
	 */
	const create = _tappedCacheUpdate(_insert);

	/**
	 * Updates an existing dynamic configuration entry in the database and updates the cache.
	 *
	 * @param id - The ID of the configuration entry to update.
	 * @param data - The new configuration data to store.
	 * @returns An effect that yields the updated dynamic configuration entry or a database error.
	 */
	const update = _tappedCacheUpdate(_update);

	/**
	 * Retrieves a dynamic configuration entry from the cache or database.
	 *
	 * @param id - The ID of the configuration entry to retrieve.
	 * @returns An effect that yields the dynamic configuration entry or undefined if not found, or a database error.
	 */
	const get = Effect.fn(<DataType>(id: string) =>
		cache.get<DataType>(cacheKey(id)).pipe(
			Effect.flatMap((cached) =>
				cached
					? castData<DataType>({ id, data: cached })
					: Effect.fail(new CacheMissError({ cause: `Cache miss for key: ${cacheKey(id)}` }))
			),
			Effect.catchTag('effectify/cache.CacheMissError', () => freshGet<DataType>(id))
		)
	);

	// =================================================================
	// Configuration Modules
	// =================================================================

	/**
	 * StudioCMS Site Configuration Module
	 */
	const siteConfig = {
		/**
		 * Retrieves the site configuration.
		 *
		 * @returns An effect that yields the site configuration entry or undefined if not found, or a database error.
		 */
		get: <T extends StudioCMSSiteConfig>() =>
			get<T>(SiteConfigId)
				.pipe(
					Effect.flatMap(
						resolveStorageManagerUrl<T>(['siteIcon', 'defaultOgImage', 'loginPageCustomImage'])
					)
				)
				.pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),

		/**
		 * Updates the site configuration.
		 *
		 * @param data - The new site configuration data to store.
		 * @returns An effect that yields the updated site configuration entry or a database error.
		 */
		update: (data: ConfigFinal<StudioCMSSiteConfig>) =>
			update<StudioCMSSiteConfig>(SiteConfigId, {
				...data,
				_config_version: SiteConfigVersion,
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),

		/**
		 * Initializes the site configuration.
		 *
		 * @param data - The site configuration data to store.
		 * @returns An effect that yields the created site configuration entry or a database error.
		 */
		init: (data: ConfigFinal<StudioCMSSiteConfig>) =>
			create<StudioCMSSiteConfig>(SiteConfigId, {
				...data,
				_config_version: SiteConfigVersion,
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),
	};

	/**
	 * StudioCMS Mailer Configuration Module
	 */
	const mailerConfig = {
		/**
		 * Retrieves the mailer configuration.
		 *
		 * @returns An effect that yields the mailer configuration entry or undefined if not found, or a database error.
		 */
		get: () =>
			get<StudioCMSMailerConfig>(MailerConfigId).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),

		/**
		 * Updates the mailer configuration.
		 *
		 * @param data - The new mailer configuration data to store.
		 * @returns An effect that yields the updated mailer configuration entry or a database error.
		 */
		update: (data: ConfigFinal<StudioCMSMailerConfig>) =>
			update<StudioCMSMailerConfig>(MailerConfigId, {
				...data,
				_config_version: MailerConfigVersion,
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),

		/**
		 * Initializes the mailer configuration.
		 *
		 * @param data - The mailer configuration data to store.
		 * @returns An effect that yields the created mailer configuration entry or a database error.
		 */
		init: (data: ConfigFinal<StudioCMSMailerConfig>) =>
			create<StudioCMSMailerConfig>(MailerConfigId, {
				...data,
				_config_version: MailerConfigVersion,
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),
	};

	/**
	 * StudioCMS Notification Settings Configuration Module
	 */
	const notificationConfig = {
		/**
		 * Retrieves the notification settings configuration.
		 *
		 * @returns An effect that yields the notification settings configuration entry or undefined if not found, or a database error.
		 */
		get: () =>
			get<StudioCMSNotificationSettings>(NotificationSettingsId).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),

		/**
		 * Updates the notification settings configuration.
		 *
		 * @param data - The new notification settings configuration data to store.
		 * @returns An effect that yields the updated notification settings configuration entry or a database error.
		 */
		update: (data: ConfigFinal<StudioCMSNotificationSettings>) =>
			update<StudioCMSNotificationSettings>(NotificationSettingsId, {
				...data,
				_config_version: NotificationSettingsVersion,
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),

		/**
		 * Initializes the notification settings configuration.
		 *
		 * @param data - The notification settings configuration data to store.
		 * @returns An effect that yields the created notification settings configuration entry or a database error.
		 */
		init: (data: ConfigFinal<StudioCMSNotificationSettings>) =>
			create<StudioCMSNotificationSettings>(NotificationSettingsId, {
				...data,
				_config_version: NotificationSettingsVersion,
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),
	};

	/**
	 * StudioCMS Template Configuration Module
	 */
	const templateConfig = {
		/**
		 * Retrieves the template configuration.
		 *
		 * @returns An effect that yields the template configuration entry or undefined if not found, or a database error.
		 */
		get: () =>
			get<StudioCMSTemplateConfig>(TemplateConfigId).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),

		/**
		 * Updates the template configuration by merging with existing data.
		 *
		 * @param data - The new template configuration data to merge and store.
		 * @returns An effect that yields the updated template configuration entry or a database error.
		 */
		update: (data: ConfigFinal<StudioCMSTemplateConfig>) =>
			Effect.gen(function* () {
				const currentData = yield* get<StudioCMSTemplateConfig>(TemplateConfigId);
				if (!currentData) {
					// If no current data, create new with defaults merged in (this should not happen often)
					const updatedData = yield* merge((m) => m(defaultTemplates, data));
					return yield* create<StudioCMSTemplateConfig>(TemplateConfigId, {
						...updatedData,
						_config_version: TemplateConfigVersion,
					});
				}
				const updatedData = yield* merge((m) => m(currentData.data, data));
				return yield* update<StudioCMSTemplateConfig>(TemplateConfigId, {
					...updatedData,
					_config_version: TemplateConfigVersion,
				});
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),

		/**
		 * Initializes the template configuration.
		 *
		 * @param data - The template configuration data to store.
		 * @returns An effect that yields the created template configuration entry or a database error.
		 */
		init: (data: ConfigFinal<StudioCMSTemplateConfig>) =>
			create<StudioCMSTemplateConfig>(TemplateConfigId, {
				...data,
				_config_version: TemplateConfigVersion,
			}).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),
	};

	return {
		siteConfig,
		mailerConfig,
		notificationConfig,
		templateConfig,
	};
});

export class SDKConfigModule extends Context.Service<SDKConfigModule, ConfigModule>()(
	'@withstudiocms/sdk/src/modules/config.SDKConfigModule'
) {
	static Make = (): Layer.Layer<
		SDKConfigModule,
		never,
		DBClientLive | StorageManagerResolver | Merge | CacheService
	> => Layer.effect(this, makeSdkConfigModule);
}
