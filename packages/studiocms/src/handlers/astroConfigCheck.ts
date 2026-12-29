import type { HookParameters } from 'astro';
import { Effect } from 'effect';
import { integrationLogger } from 'effectify/astro/integration';
import { StudioCMSCoreError } from '../errors.js';

/**
 * Checks the Users Astro Config for the following:
 *
 * - SSR Adapter is available
 * - Site URL is set (can be "http://localhost:4321" for local development)
 */
export const checkAstroConfig = ({
	config: astroConfig,
	logger,
}: HookParameters<'astro:config:setup'>) =>
	Effect.gen(function* () {
		if (!astroConfig.adapter) {
			return yield* new StudioCMSCoreError({
				message:
					'SSR Adapter not found in Astro Config! StudioCMS requires a Server Adapter to be set in your Astro Config. For instructions on how to setup a Server Adapter, see the Astro Docs: https://docs.astro.build/en/guides/on-demand-rendering/#server-adapters',
			});
		}

		if (!astroConfig.site) {
			return yield* new StudioCMSCoreError({
				message:
					"StudioCMS requires a 'site' configuration in your Astro Config. This can be your domain ( 'https://example.com' ) or localhost ( 'http://localhost:4321' - localhost should only be used during development and should not be used in production).",
			});
		}

		return yield* integrationLogger(
			{ logger, logLevel: 'info', verbose: true },
			'Astro Config `output` & `site` options valid'
		);
	});
