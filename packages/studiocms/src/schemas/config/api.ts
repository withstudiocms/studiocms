import { Schema, Struct } from 'effect';
import { BooleanDefaultTrue } from '../custom.js';

/**
 * Schema for the API configuration, which includes settings for enabling or disabling the API documentation.
 */
export const ApiConfigSchema = Schema.Struct({
	apiDocs: BooleanDefaultTrue.annotate({
		description:
			'API Documentation - Allows enabling or disabling of the API documentation. These docs will be available at the /studiocms_api/docs route and provide an interactive interface for exploring the API specifications and endpoints. Disabling this option will hide the documentation route, which is recommended in production environments for security reasons.',
	}),
})
	.mapFields(Struct.map(Schema.mutableKey))
	.annotate({
		title: 'API Configuration',
		description: 'API Configuration - Configure the API settings for the dashboard',
		identifier: 'ApiConfig',
	});

/**
 * Type for the API configuration.
 */
export type ApiConfig = typeof ApiConfigSchema.Encoded;

/**
 * Resolved type for the API configuration.
 */
export type ApiConfigResolved = typeof ApiConfigSchema.Type;
