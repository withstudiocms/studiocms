import { AstroError } from 'astro/errors';
import { Data } from 'effect';

/**
 * Represents an error specific to the StudioCMS SDK.
 * This class extends the `AstroError` class to provide additional context
 * and functionality for errors occurring within the StudioCMS SDK.
 *
 * @extends {AstroError}
 */
export class StudioCMSAstroError extends AstroError {
	override name = 'StudioCMS Error';
}

/**
 * Represents a generic error specific to the StudioCMS system.
 * This class extends the `Data.TaggedError` class from the `effect` library
 * to provide a structured error type with a message and an optional cause.
 *
 * @extends {Data.TaggedError}
 */
export class StudioCMSError extends Data.TaggedError('StudioCMSError')<{
	message: string;
	cause?: unknown;
}> {
	/**
	 * Converts this `StudioCMSError` instance to a `StudioCMSAstroError` instance.
	 * @returns A new `StudioCMSAstroError` instance with the same message and cause.
	 */
	toAstroError(): StudioCMSAstroError {
		return StudioCMSError.toAstroError(this);
	}

	/**
	 * Converts a `StudioCMSError` instance to a `StudioCMSAstroError` instance.
	 * @param error The `StudioCMSError` instance to convert.
	 * @returns A new `StudioCMSAstroError` instance with the same message and cause.
	 */
	static toAstroError(error: StudioCMSError): StudioCMSAstroError {
		return new StudioCMSAstroError(error.message, String(error.cause));
	}
}

/**
 * Represents an error specific to the core functionality of StudioCMS.
 * This class extends the `StudioCMSAstroError` class and overrides the `name` property
 * to provide a more specific error name.
 */
export class StudioCMSCoreAstroError extends StudioCMSAstroError {
	override name = 'StudioCMS Core Error';
}

/**
 * Represents an error specific to the core functionality of StudioCMS.
 * This class extends the `Data.TaggedError` class from the `effect` library
 * to provide a structured error type with a message and an optional cause.
 *
 * @extends {Data.TaggedError}
 */
export class StudioCMSCoreError extends Data.TaggedError('StudioCMSCoreError')<{
	message: string;
	cause?: unknown;
}> {
	/**
	 * Converts a `StudioCMSCoreError` instance to a `StudioCMSCoreAstroError` instance.
	 * @param error The `StudioCMSCoreError` instance to convert.
	 * @returns A new `StudioCMSCoreAstroError` instance with the same message and cause.
	 */
	static toAstroError(error: StudioCMSCoreError): StudioCMSCoreAstroError {
		return new StudioCMSCoreAstroError(error.message, String(error.cause));
	}
}

/**
 * Error thrown when the database client fails to initialize
 */
export class DBClientInitializationError extends Data.TaggedError('DBClientInitializationError')<{
	cause: unknown;
}> {}

/**
 * Error thrown when the SDK fails to initialize
 */
export class SDKInitializationError extends Data.TaggedError('SDKInitializationError')<{
	cause: unknown;
}> {}
