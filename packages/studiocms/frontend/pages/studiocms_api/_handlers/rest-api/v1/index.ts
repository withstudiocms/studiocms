import { StudioCMSRestApiV1Spec } from '@withstudiocms/api-spec';
import { Layer } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { publicHandlers } from './public';
import { secureHandlers } from './secure';

const restApiV1HandlersDeps = Layer.merge(publicHandlers, secureHandlers);

export const restApiV1Handlers = HttpApiBuilder.layer(StudioCMSRestApiV1Spec).pipe(
	Layer.provide(restApiV1HandlersDeps)
);
