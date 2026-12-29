import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Schema for setting the image service configuration, allowing plugins to specify an image service with its identifier and service path. This schema ensures that the image service configuration adheres to the expected structure, enabling plugins to integrate their custom image services into the StudioCMS system while providing necessary information about the service for proper functionality.
 */
export const SetImageServiceSchema = Schema.Struct({
	imageService: Schema.optional(
		Schema.Struct({
			identifier: Schema.String,
			servicePath: Schema.Union([Schema.String, Schema.URL]),
		}).mapFields(Struct.map(Schema.mutableKey))
	),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type definition for the image service configuration, representing the expected structure of the configuration object that plugins can provide to specify an image service with its identifier and service path. This type definition ensures that any implementation of the image service configuration adheres to the expected structure and provides necessary information for proper functionality within the StudioCMS system.
 */
export type SetImageService = typeof SetImageServiceSchema.Type;

/**
 * Schema for the image service hook arguments, extending the base hook schema to include the setImageService function. This schema ensures that the hook arguments adhere to the expected structure, allowing plugins to specify custom image service configurations within the StudioCMS system.
 */
export const ImageServiceHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	setImageService: FunctionSchema(SetImageServiceSchema, Schema.Void),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Interface for the image service hook arguments, extending the base hook interface to include the setImageService function. This interface ensures that the hook arguments provided to the image service hook adhere to the expected structure, allowing plugins to specify custom image service configurations within the StudioCMS system.
 */
export interface ImageServiceHookArgs extends BaseHook {
	setImageService: (args: SetImageService) => Promise<void>;
}

/**
 * Schema for the image service hook, allowing plugins to implement the hook to specify custom image service configurations within the StudioCMS system. This schema ensures that the hook adheres to the expected structure and provides necessary functionality for integrating image services into the StudioCMS system.
 */
export const ImageServiceHook = makeHookSchema(ImageServiceHookArgsSchema);

/**
 * Type definition for the image service hook, representing the expected structure of the hook function that plugins can implement to specify custom image service configurations within the StudioCMS system. This type definition ensures that any implementation of the image service hook adheres to the expected structure and provides necessary functionality for integrating image services into the StudioCMS system.
 */
export type ImageServiceHook = (args: ImageServiceHookArgs) => Promise<void>;
