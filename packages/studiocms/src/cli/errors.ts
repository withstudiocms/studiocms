import { Data } from 'effect';

/**
 * Error class representing a general CLI error for StudioCMS.
 */
export class StudioCMSCliError extends Data.TaggedError('StudioCMSCliError')<{
	message: string;
	cause?: unknown;
}> {}
