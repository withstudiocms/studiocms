import { Context, Data, Effect, Layer } from 'effect';

/**
 * Error class for Node.js version check failures.
 */
export class NodeCheckError extends Data.TaggedError('NodeCheckError')<{ message: string }> {}

/**
 * Represents a Node.js version.
 */
export interface NodeVersion {
	major: number;
	minor: number;
}

/**
 * Input for specifying the Node.js version.
 */
export interface NodeVersionInput {
	major: number;
	minor?: number;
}

/**
 * Service for checking the Node.js version.
 */
export class NodeVersionCheck extends Context.Service<NodeVersionCheck, NodeVersion>()(
	'effectify/src/nodeCheck.NodeVersionCheck'
) {
	/**
	 * Creates a NodeVersionCheck layer with the specified Node.js version.
	 * @param major The major version of Node.js.
	 * @param minor The minor version of Node.js (default is 0).
	 * @returns A Layer that provides the NodeVersionCheck service.
	 */
	static Make = ({ major, minor = 0 }: NodeVersionInput) =>
		Layer.effect(this, Effect.succeed({ major, minor }));
}

/**
 * Sets the minimum required Node.js version.
 * @param minimumMajorVersion The minimum major version of Node.js required.
 * @returns An Effect that checks the Node.js version and fails with NodeCheckError if it is below the minimum.
 */
export const setMinimumNodeVersion: Effect.Effect<void, NodeCheckError, NodeVersionCheck> =
	Effect.gen(function* () {
		const requiredVersion = yield* NodeVersionCheck;
		const currentVersion = process.versions.node;
		const currentMajorVersion = Number.parseInt(currentVersion.split('.')[0], 10);
		const currentMinorVersion = Number.parseInt(currentVersion.split('.')[1], 10);
		if (
			currentMajorVersion < requiredVersion.major ||
			(currentMajorVersion === requiredVersion.major && currentMinorVersion < requiredVersion.minor)
		) {
			return yield* new NodeCheckError({
				message: `Node.js v${currentVersion} is out of date and unsupported! Please use Node.js v${requiredVersion.major}.${requiredVersion.minor} or higher.`,
			});
		}
		return yield* Effect.void;
	});
