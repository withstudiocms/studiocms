import type { APIContext, MiddlewareHandler, MiddlewareNext } from 'astro';
import { defineMiddleware as _defineMiddleware, sequence } from 'astro/middleware';
import { Effect } from 'effect';
import { handlerFilter, sortByPriority } from './_internal/middleware';
import type { EffectMiddlewareHandler, EffectMiddlewareRouterEntry } from './types';

/* v8 ignore next 10 */
/**
 * Defines an effect middleware by wrapping the provided handler function.
 * The middleware handler is executed within the `runEffect` context, allowing
 * for effectful operations to be managed and composed.
 *
 * @param fn - The effect middleware handler function to be wrapped.
 * @returns A middleware handler that executes the effect middleware within `runEffect`.
 */
export const defineMiddleware = (fn: EffectMiddlewareHandler): MiddlewareHandler =>
	_defineMiddleware(async (context, next) => await Effect.runPromise(fn(context, next)));

/**
 * Builds and executes a sequence of middleware handlers based on the current request pathname.
 *
 * Filters the provided router entries by matching the request pathname against their `includePaths` and `excludePaths`
 * using `micromatch`. Only handlers whose paths match the inclusion criteria and do not match the exclusion criteria
 * are included in the sequence. The resulting handlers are wrapped with `defineMiddleware` and executed in order.
 * If no handlers match, the `next` middleware is called directly.
 *
 * @param context - The API context containing the request information, including the URL pathname.
 * @param next - The next middleware function to call if no handlers match or after all handlers have executed.
 * @param router - An array of middleware router entries, each specifying path matching rules and a handler.
 * @returns The result of executing the middleware sequence or the next middleware.
 */
/* v8 ignore next 16 */
export function buildMiddlewareSequence(
	context: APIContext,
	next: MiddlewareNext,
	router: EffectMiddlewareRouterEntry[]
) {
	const pathname = context.url.pathname;

	const handlers = router
		.filter(({ includePaths, excludePaths }) => handlerFilter(includePaths, excludePaths, pathname))
		.sort((a, b) => sortByPriority(a.priority, b.priority))
		.map(({ handler }) => defineMiddleware(handler));

	if (handlers.length === 0) return next();

	return sequence(...handlers)(context, next);
}

/* v8 ignore next 12 */
/**
 * Defines a middleware router that filters and applies middleware handlers based on path matching.
 *
 * The router is an array of route definitions, each specifying `includePaths` and `excludePaths`
 * for matching against the current request's pathname. Handlers whose paths match the criteria
 * are executed in sequence.
 *
 * @param router - An array of middleware route definitions, each containing path matching options and a handler.
 * @returns A composed middleware handler that executes all matching handlers in order, or calls `next` if none match.
 */
export const defineMiddlewareRouter = (router: EffectMiddlewareRouterEntry[]): MiddlewareHandler =>
	_defineMiddleware((context, next) => buildMiddlewareSequence(context, next, router));
