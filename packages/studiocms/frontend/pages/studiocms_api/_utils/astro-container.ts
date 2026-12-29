import { SDKAPIError } from '@withstudiocms/api-spec/sdk';
import {
	experimental_AstroContainer as AstroContainer,
	type AstroContainerOptions,
	type ContainerRenderOptions,
} from 'astro/container';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { Effect } from 'effect';

/**
 * Utility function to get an Astro container factory.
 */
export const getAstroContainerFactory = (containerOptions?: AstroContainerOptions | undefined) =>
	Effect.tryPromise({
		try: () => AstroContainer.create(containerOptions),
		catch: () => new SDKAPIError({ error: 'Failed to get Astro container factory' }),
	});

/**
 * Utility function to render an Astro component.
 */
export const renderAstroComponent = (
	component: AstroComponentFactory,
	options?: ContainerRenderOptions
) =>
	getAstroContainerFactory().pipe(
		Effect.flatMap((container) =>
			Effect.tryPromise({
				try: () => container.renderToString(component, options),
				catch: () => new SDKAPIError({ error: 'Failed to render Astro component' }),
			})
		)
	);
