import { SchemaGetter } from 'effect';
import * as Schema from 'effect/Schema';

/**
 * Schema for validating and transforming client-submitted web performance metric ratings. The input must be one of the following strings: 'good', 'needs-improvement', or 'poor'. This schema ensures that only valid rating values are accepted and provides a clear definition of the expected values for the rating field in client-submitted data.
 */
export const RatingSchema = Schema.Literals(['good', 'needs-improvement', 'poor']);

/**
 * Schema for validating and transforming client-submitted web performance metric types. The input must be one of the following strings: 'CLS', 'INP', 'LCP', 'FCP', or 'TTFB'. This schema ensures that only valid metric types are accepted and provides a clear definition of the expected values for the metric type field in client-submitted data.
 */
export const MetricTypeSchema = Schema.Literals(['CLS', 'INP', 'LCP', 'FCP', 'TTFB']);

/**
 * Schema for validating and transforming client-submitted web performance metric IDs. The input must be a string matching the pattern `v5-<13 digits>-<13 digits>`. The schema transforms the ID by removing the last 5 digits of the first numeric segment to reduce data resolution while maintaining uniqueness. This transformation helps to balance the need for unique identifiers with privacy considerations by reducing the granularity of the data.
 */
const MetricIdInputSchema = Schema.String.check(
	Schema.makeFilter((input) =>
		/^v5-\d{13}-\d{13}$/.test(input)
			? undefined
			: 'Metric ID must match the pattern v5-<13 digits>-<13 digits>'
	)
);

/**
 * Schema for the input format of metric IDs before transformation. Ensures the input matches the expected pattern.
 */
export const MetricIdSchema = MetricIdInputSchema.pipe(
	Schema.decodeTo(Schema.String, {
		decode: SchemaGetter.transform((input) => input.replace(/^(v5-\d{8})\d{5}(-\d{13})$/, '$1$2')),
		encode: SchemaGetter.transform((input) => input),
	})
).annotate({
	title: 'Metric ID',
	identifier: 'MetricId',
	description: 'A `web-vitals` generated ID, transformed to reduce data resolution.',
});

/**
 * Schema representing a client-submitted web performance metric, including its type, value, and associated metadata.
 */
export const ClientMetricSchema = Schema.Struct({
	pathname: Schema.String,
	route: Schema.String,
	name: MetricTypeSchema,
	id: MetricIdSchema,
	value: Schema.Number.check(Schema.isGreaterThan(0)).annotate({
		description: 'The value of the metric, must be a non-negative number.',
	}),
	rating: RatingSchema,
}).annotate({
	title: 'Client Metric',
	identifier: 'ClientMetric',
	description:
		'Schema representing a client-submitted web performance metric, including its type, value, and associated metadata.',
});

/**
 * Schema for server-stored metrics, which includes all fields from the client-submitted metric along with a timestamp. The timestamp is generated on the server to indicate when the metric was processed, and the ID is transformed to reduce data resolution while maintaining uniqueness.
 */
export const ServerMetricSchemaBase = Schema.Struct({
	...ClientMetricSchema.fields,
	id: Schema.String,
	timestamp: Schema.Date,
}).annotate({
	title: 'Server Metric',
	identifier: 'ServerMetric',
	description:
		'Schema representing a server-stored web performance metric, including all client-submitted fields and a timestamp indicating when the metric was processed.',
});

/**
 * Schema for server-stored metrics, which includes all fields from the client-submitted metric along with a timestamp. The timestamp is generated on the server to indicate when the metric was processed, and the ID is transformed to reduce data resolution while maintaining uniqueness.
 */
export const ServerMetricSchema = ClientMetricSchema.pipe(
	Schema.decodeTo(ServerMetricSchemaBase, {
		decode: SchemaGetter.transform((input) => {
			const timestamp = new Date();
			timestamp.setMinutes(0, 0, 0);
			return { ...input, timestamp };
		}),
		encode: SchemaGetter.transform(({ timestamp: _timestamp, ...rest }) => rest),
	})
);

/** Type representing the shape of client-submitted metrics. */
export type ClientMetric = typeof ClientMetricSchema.Type;
