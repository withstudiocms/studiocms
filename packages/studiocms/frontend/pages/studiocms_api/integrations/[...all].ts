import type { APIRoute } from 'astro';
import { HandlerToAstroRoute } from 'effectify/astro';
import { integrationsHandlersLive } from '../_handlers/integrations';

/**
 * Handler for all integrations API routes.
 */
export const ALL: APIRoute = HandlerToAstroRoute(integrationsHandlersLive);
