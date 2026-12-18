import { Effect, Layer, Schema } from 'effect';
import { HttpApi, HttpApiBuilder, HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { AstroAPIContext } from '../../src/astro/context';
import { HandlerToAstroRoute } from '../../src/astro/http-api';

const api = HttpApi.make('myApi').add(
	HttpApiGroup.make('group').add(
		HttpApiEndpoint.get('get', '/', {
			success: Schema.String,
		})
	)
);
//    ^ const api: HttpApi.HttpApi<"myApi", HttpApiGroup.HttpApiGroup<"group", HttpApiEndpoint.HttpApiEndpoint<"get", "GET", "/", never, never, never, never, Schema.toCodecJson<Schema.String>, never, never, never>, false>>

const handler = Effect.gen(function* () {
	const { locals } = yield* AstroAPIContext;
	console.log('Astro Locals:', locals); // Log the locals to verify access
	return 'Hello from Effect API!';
});
//    ^ const handler: Effect.Effect<string, never, never>

const apiGroupLayer = HttpApiBuilder.group(api, 'group', (handlers) =>
	handlers.handle('get', () => handler)
);
//    ^ const apiGroupLayer: Layer.Layer<HttpApiGroup.Service<"myApi", "group">, never, never>

const myApiLive = HttpApiBuilder.layer(api).pipe(Layer.provide(apiGroupLayer));
//    ^ const myApiLive: Layer.Layer<never, never, Generator | HttpRouter | FileSystem | HttpPlatform | Path>

const _ALL = HandlerToAstroRoute(myApiLive);
//    ^ const _ALL: (context: APIContext) => Promise<Response> (APIRoute)
