import { Data } from 'effect';

/**
 * Base error class for the StudioCMS SDK.
 */
export class StudioCMSSDKError extends Data.TaggedError('StudioCMSSDKError')<{
	message?: string;
	cause?: unknown;
}> {}

/**
 * KillSwitch used to short-circuit Effect chains.
 */
export class KillSwitch {
	readonly _tag = 'KillSwitch';
}
