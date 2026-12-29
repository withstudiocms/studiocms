import type { APIRoute } from 'astro';
import { Context, type Effect, type FileSystem, Layer, type Path, type Scope } from 'effect';
import {
	type Etag,
	type FindMyWay,
	type HttpPlatform,
	HttpRouter,
	HttpServer,
	type HttpServerError,
	type HttpServerRequest,
	type HttpServerResponse,
} from 'effect/http';
import type { GlobalProvided } from 'effect/http/HttpRouter';
import { AstroAPIContext } from './context';

/**
 * Creates a new Request with decoded URL path components.
 *
 * @param request - The original Request object.
 * @returns A new Request object with decoded URL.
 *
 * @internal
 */
export const decodeRequestUrl = (request: Request): Request => {
	const url = new URL(request.url);
	url.pathname = url.pathname.replace(/%40/g, '@');

	return new Request(url, request);
};

/**
 * Builds an Astro API route handler from a given request handler function.
 *
 * @param handler - The request handler function.
 * @returns An Astro APIRoute handler.
 *
 * @internal
 */
export function buildEndpoint<R>(
	handler: [R] extends [never]
		? (request: Request, context?: Context.Context<never> | undefined) => Promise<Response>
		: (request: Request, context: Context.Context<R>) => Promise<Response>
): APIRoute {
	return async (context) => {
		// Create a Context with the current Astro API context
		const localsContext = Context.make(AstroAPIContext, context);
		try {
			let _request = context.request;

			// Check if the URL contains '%40' and decode it to '@'
			// This is necessary for scoped package names in URLs
			// Effect HttpApi does not automatically decode '%40' to '@'
			if (_request.url.includes('/%40')) {
				_request = decodeRequestUrl(_request);
			}

			// Update the context request with the potentially modified request
			context.request = _request;

			// Handle the request using the generated handler
			const invoke = handler as unknown as (
				request: Request,
				context: Context.Context<R>
			) => Promise<Response>;
			return await invoke(_request, localsContext as unknown as Context.Context<R>);
		} catch (error) {
			// Log and rethrow any errors that occur during request handling
			console.error('Error handling request:', error);
			return new Response('Internal Server Error', { status: 500 });
		}
	};
}

const sigtermDisposers: Array<() => Promise<void>> = [];
let sigtermBound = false;

/**
 * Registers a disposer function to be called on SIGTERM.
 *
 * @param dispose - The disposer function to register.
 *
 * @internal
 */
export const registerSigterm = (dispose: () => Promise<void>): void => {
	sigtermDisposers.push(dispose);
	if (sigtermBound || typeof process === 'undefined' || !process?.on) return;
	sigtermBound = true;
	process.on('SIGTERM', () => {
		Promise.allSettled(sigtermDisposers.map((d) => d())).then((results) => {
			const hasError = results.some((r) => r.status === 'rejected');
			process.exit(hasError ? 1 : 0);
		});
	});
};

type EndpointHandler<R> = [R] extends [never]
	? (request: Request, context?: Context.Context<never> | undefined) => Promise<Response>
	: (request: Request, context: Context.Context<R>) => Promise<Response>;

export const HandlerToAstroRoute = <
	A,
	E,
	R extends
		| HttpRouter.HttpRouter
		// biome-ignore lint/suspicious/noExplicitAny: duplicated from Effect HttpRouter definition
		| HttpRouter.Request<'Requires', any>
		// biome-ignore lint/suspicious/noExplicitAny: duplicated from Effect HttpRouter definition
		| HttpRouter.Request<'GlobalRequires', any>
		// biome-ignore lint/suspicious/noExplicitAny: duplicated from Effect HttpRouter definition
		| HttpRouter.Request<'Error', any>
		// biome-ignore lint/suspicious/noExplicitAny: duplicated from Effect HttpRouter definition
		| HttpRouter.Request<'GlobalError', any>
		| Path.Path
		| HttpPlatform.HttpPlatform
		| FileSystem.FileSystem
		| Etag.Generator,
	HE,
	HR = Exclude<
		HttpRouter.Request.Only<'Requires', R> | HttpRouter.Request.Only<'GlobalRequires', R>,
		A
	>,
	ReqR = Exclude<HR, A | Scope.Scope | HttpServerRequest.HttpServerRequest>,
>(
	appLayer: Layer.Layer<A, E, R>,
	options?: {
		readonly memoMap?: Layer.MemoMap | undefined;
		readonly routerConfig?: Partial<FindMyWay.RouterConfig> | undefined;
		readonly disableLogger?: boolean | undefined;
		/**
		 * Middleware to apply to the HTTP server.
		 *
		 * **Gotchas**
		 *
		 * This middleware is applied to the entire HTTP server chain, including the
		 * sending of the response. Changes to the response are not reflected in the
		 * final response sent to the client. Use `HttpRouter.middleware` when
		 * middleware must modify the response.
		 */
		readonly middleware?: (
			effect: Effect.Effect<
				HttpServerResponse.HttpServerResponse,
				| HttpRouter.Request.Only<'Error', R>
				| HttpRouter.Request.Only<'GlobalError', R>
				| HttpServerError.HttpServerError,
				| Scope.Scope
				| HttpServerRequest.HttpServerRequest
				| HttpRouter.Request.Only<'Requires', R>
				| HttpRouter.Request.Only<'GlobalRequires', R>
			>
		) => Effect.Effect<HttpServerResponse.HttpServerResponse, HE, HR | GlobalProvided>;
	}
): APIRoute => {
	const appLayerWithServices = appLayer.pipe(Layer.provide(HttpServer.layerServices));
	const providedAppLayer = appLayerWithServices as Layer.Layer<
		A,
		E,
		Exclude<R, Path.Path | HttpPlatform.HttpPlatform | FileSystem.FileSystem | Etag.Generator>
	>;
	const { dispose, handler } = HttpRouter.toWebHandler(providedAppLayer, options);
	registerSigterm(dispose);
	return buildEndpoint<ReqR>(handler as unknown as EndpointHandler<ReqR>);
};
