import { Layer } from 'effect';
import { type AuthModule, SDKAuthModule } from './auth';
import { type ClearModule, SDKClearModule } from './clear';
import { type ConfigModule, SDKConfigModule } from './config';
import { type DeleteModule, SDKDeleteModule } from './delete';
import { type DiffTrackingModule, SDKDiffTracking } from './diffTracking';
import { type GetModule, SDKGetModule } from './get';
import { type InitModule, SDKInitModule } from './init';
import { type MiddlewareModule, SDKMiddlewareModule } from './middleware';
import {
	type NotificationSettingsModule,
	SDKNotificationSettingsModule,
} from './notificationSettings';
import { type PluginsModule, SDKPluginsModule } from './plugins';
import { type PostModule, SDKPostModule } from './post';
import { type ResetTokenBucketModule, SDKResetTokenBucketModule } from './resetTokenBucket';
import { type RestApiModule, SDKRestApiModule } from './restApi';
import { SDKUpdateModule, type UpdateModule } from './update';
import { SDKUtilModule, type UtilModule } from './util';

/**
 * SDK Modules Interface
 *
 * Defines the structure of the SDK modules available.
 */
export interface SDKModules {
	AUTH: AuthModule;
	CLEAR: ClearModule;
	CONFIG: ConfigModule;
	DELETE: DeleteModule;
	diffTracking: DiffTrackingModule;
	GET: GetModule;
	INIT: InitModule;
	MIDDLEWARES: MiddlewareModule;
	notificationSettings: NotificationSettingsModule;
	PLUGINS: PluginsModule;
	POST: PostModule;
	resetTokenBucket: ResetTokenBucketModule;
	REST_API: RestApiModule;
	UPDATE: UpdateModule;
	UTIL: UtilModule;
}

const sdkClearModuleLive = SDKClearModule.Make();
const sdkUtilModuleLive = SDKUtilModule.Make();
const sdkConfigModuleLive = SDKConfigModule.Make();
const sdkPluginsModuleLive = SDKPluginsModule.Make();
const sdkAuthModuleLive = SDKAuthModule.Make(sdkUtilModuleLive);
const sdkGetModuleLive = SDKGetModule.Make(Layer.merge(sdkUtilModuleLive, sdkConfigModuleLive));
const sdkUpdateModuleLive = SDKUpdateModule.Make(
	Layer.mergeAll(sdkClearModuleLive, sdkConfigModuleLive, sdkGetModuleLive)
);
const sdkDeleteModuleLive = SDKDeleteModule.Make(
	Layer.mergeAll(sdkClearModuleLive, sdkUtilModuleLive, sdkUpdateModuleLive)
);
const sdkDiffTrackingModuleLive = SDKDiffTracking.Make(sdkUtilModuleLive);
const sdkInitModuleLive = SDKInitModule.Make(Layer.merge(sdkAuthModuleLive, sdkConfigModuleLive));
const sdkMiddlewareModuleLive = SDKMiddlewareModule.Make(
	Layer.merge(sdkGetModuleLive, sdkPluginsModuleLive)
);
const sdkNotificationSettingsModuleLive = SDKNotificationSettingsModule.Make(sdkConfigModuleLive);
const sdkResetTokenBucketModuleLive = SDKResetTokenBucketModule.Make(sdkUtilModuleLive);
const sdkRestApiModuleLive = SDKRestApiModule.Make(sdkUtilModuleLive);
const sdkPostModuleLive = SDKPostModule.Make(
	Layer.mergeAll(sdkClearModuleLive, sdkUtilModuleLive, sdkUpdateModuleLive, sdkGetModuleLive)
);

/**
 * Module Dependencies
 *
 * Combines all the necessary layers for the SDK modules.
 */
export const moduleDeps = Layer.mergeAll(
	sdkClearModuleLive,
	sdkUtilModuleLive,
	sdkConfigModuleLive,
	sdkGetModuleLive,
	sdkAuthModuleLive,
	sdkUpdateModuleLive,
	sdkDeleteModuleLive,
	sdkDiffTrackingModuleLive,
	sdkInitModuleLive,
	sdkPluginsModuleLive,
	sdkMiddlewareModuleLive,
	sdkNotificationSettingsModuleLive,
	sdkResetTokenBucketModuleLive,
	sdkRestApiModuleLive,
	sdkPostModuleLive
);

/**
 * SDK Modules
 *
 * Provides access to the various SDK modules.
 */
export const Modules = {
	AUTH: SDKAuthModule,
	CLEAR: SDKClearModule,
	CONFIG: SDKConfigModule,
	DELETE: SDKDeleteModule,
	diffTracking: SDKDiffTracking,
	GET: SDKGetModule,
	INIT: SDKInitModule,
	MIDDLEWARES: SDKMiddlewareModule,
	notificationSettings: SDKNotificationSettingsModule,
	PLUGINS: SDKPluginsModule,
	POST: SDKPostModule,
	resetTokenBucket: SDKResetTokenBucketModule,
	REST_API: SDKRestApiModule,
	UPDATE: SDKUpdateModule,
	UTIL: SDKUtilModule,
};
