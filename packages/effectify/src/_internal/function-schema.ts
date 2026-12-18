import { Schema } from 'effect';

/**
 * Schema for functions with validated inputs and outputs.
 */
export type FunctionSchema<A, B> = (args: A) => B;

/**
 * Codec for functions with validated inputs and outputs.
 */
export type FunctionCodec<A, I> = Schema.ConstraintCodec<A, I, never, never>;

/**
 * Creates a decoder for functions with validated inputs and outputs.
 */
export function createFunctionSchemaDecoder<A, I, AA, II>(
	argsSchema: FunctionCodec<A, I>,
	returnSchema: FunctionCodec<AA, II>,
	promise: false
): (input: FunctionSchema<I, II>) => FunctionSchema<A, AA>;
export function createFunctionSchemaDecoder<A, I, AA, II>(
	argsSchema: FunctionCodec<A, I>,
	returnSchema: FunctionCodec<AA, II>,
	promise: true
): (input: FunctionSchema<I, Promise<II>>) => FunctionSchema<A, Promise<AA>>;
export function createFunctionSchemaDecoder<A, I, AA, II>(
	argsSchema: FunctionCodec<A, I>,
	returnSchema: FunctionCodec<AA, II>,
	promise: boolean
) {
	return (input: FunctionSchema<I, II | Promise<II>>) => {
		if (promise) {
			return async (args: A) => {
				const encodedArgs = Schema.encodeSync(argsSchema)(args);
				const result = await input(encodedArgs);
				return Schema.decodeSync(returnSchema)(result as II);
			};
		}
		return (args: A) => {
			const encodedArgs = Schema.encodeSync(argsSchema)(args);
			const result = input(encodedArgs) as II;
			return Schema.decodeSync(returnSchema)(result);
		};
	};
}

/**
 * Creates an encoder for functions with validated inputs and outputs.
 */
export function createFunctionSchemaEncoder<A, I, AA, II>(
	argsSchema: FunctionCodec<A, I>,
	returnSchema: FunctionCodec<AA, II>,
	promise: false
): (input: FunctionSchema<A, AA>) => FunctionSchema<I, II>;
export function createFunctionSchemaEncoder<A, I, AA, II>(
	argsSchema: FunctionCodec<A, I>,
	returnSchema: FunctionCodec<AA, II>,
	promise: true
): (input: FunctionSchema<A, Promise<AA>>) => FunctionSchema<I, Promise<II>>;
export function createFunctionSchemaEncoder<A, I, AA, II>(
	argsSchema: FunctionCodec<A, I>,
	returnSchema: FunctionCodec<AA, II>,
	promise: boolean
) {
	return (input: FunctionSchema<A, AA | Promise<AA>>) => {
		if (promise) {
			return async (args: I) => {
				const decodedArgs = Schema.decodeSync(argsSchema)(args);
				const result = await input(decodedArgs);
				return Schema.encodeSync(returnSchema)(result as AA);
			};
		}
		return (args: I) => {
			const decodedArgs = Schema.decodeSync(argsSchema)(args);
			const result = input(decodedArgs) as AA;
			return Schema.encodeSync(returnSchema)(result);
		};
	};
}
