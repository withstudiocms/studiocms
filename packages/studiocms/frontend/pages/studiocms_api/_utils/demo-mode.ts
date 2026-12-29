import { developerConfig } from 'studiocms:config';
import { Effect } from 'effect';
import { Unauthorized } from 'effect/http-api/HttpApiError';

/**
 * Check if the application is in demo mode.
 * Fails with Unauthorized if demo mode is enabled.
 */
export const demoModeCheck: Effect.Effect<void, Unauthorized, never> =
	developerConfig.demoMode !== false ? Effect.fail(new Unauthorized()) : Effect.void;
