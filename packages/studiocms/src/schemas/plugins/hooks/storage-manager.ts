import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Schema for setting the storage manager.
 */
export const SetStorageManagerSchema = Schema.Struct({
	managerPath: Schema.String,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for setting the storage manager.
 */
export type SetStorageManager = typeof SetStorageManagerSchema.Type;

/**
 * Schema for the storage manager hook arguments.
 */
export const StorageManagerHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	setStorageManager: FunctionSchema(SetStorageManagerSchema, Schema.Void),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the storage manager hook arguments.
 */
export interface StorageManagerHookArgs extends BaseHook {
	setStorageManager: (args: SetStorageManager) => Promise<void>;
}

/**
 * Schema for the storage manager hook.
 */
export const StorageManagerHookSchema = makeHookSchema(StorageManagerHookArgsSchema);

/**
 * Type for the storage manager hook.
 */
export type StorageManagerHook = (args: StorageManagerHookArgs) => Promise<void>;
