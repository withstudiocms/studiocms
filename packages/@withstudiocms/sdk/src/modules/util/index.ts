import { Context, Effect, Layer } from 'effect';
import type { CacheService } from 'effectify/cache';
import type { DBClientLive, SDKDefaults, StorageManagerResolver } from '../../context';
import type { StudioCMSSDKError } from '../../errors';
import { SDKCollectors as Collectors, type CollectorsModules } from './collectors';
import { SDKFolderTree as FolderTree, type FolderTreeModule } from './folderTree';
import { type GeneratorModule, SDKGenerators as Generators } from './generators';
import { GetFromNPM, type GetFromNPMModule } from './getFromNPM';
import { SDKParsers as Parsers, type ParsersModule } from './parsers';
import { SDKUsers as Users, type UsersModule } from './users';

export interface UtilModule {
	Collectors: CollectorsModules;
	FolderTree: FolderTreeModule;
	Generators: GeneratorModule;
	GetFromNPM: GetFromNPMModule;
	Parsers: ParsersModule;
	Users: UsersModule;
}

/**
 * SDK Folder Tree Layer
 */
const folderTreeLayer = FolderTree.Make();

/**
 * SDK Parsers Layer
 */
const parsersLayer = Parsers.Make();

/**
 * Collectors Dependencies Layer
 */
const collectorsDeps = Layer.mergeAll(folderTreeLayer, parsersLayer);

/**
 * SDK Util Module Dependencies
 */
const sdkUtilModuleDeps = Layer.mergeAll(
	Collectors.Make().pipe(Layer.provide(collectorsDeps)),
	folderTreeLayer,
	Generators.Make(),
	GetFromNPM.Make(),
	parsersLayer,
	Users.Make()
);

/**
 * SDK Util Module
 *
 * This module aggregates various utility functionalities of the SDK.
 */
export class SDKUtilModule extends Context.Service<SDKUtilModule, UtilModule>()(
	'@withstudiocms/sdk/src/modules/util/index.SDKUtilModule'
) {
	/**
	 * Make Layer for SDK Util Module
	 */
	static Make = (): Layer.Layer<
		SDKUtilModule,
		StudioCMSSDKError,
		SDKDefaults | DBClientLive | StorageManagerResolver | CacheService
	> =>
		Layer.effect(
			this,
			Effect.all({
				Collectors,
				FolderTree,
				Generators,
				GetFromNPM,
				Parsers,
				Users,
			}).pipe(Effect.provide(sdkUtilModuleDeps))
		);
}
