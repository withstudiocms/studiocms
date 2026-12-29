import { Effect } from 'effect';
import { Scrypt, ScryptConfigOptions } from '../src/scrypt';

console.log('Scrypt Scratch Pad, Should derive a 32-byte key...\n');

const config = ScryptConfigOptions({
	keylen: 32,
	options: { N: 1024, r: 8, p: 1 },
});

const program = Effect.gen(function* () {
	const scrypt = yield* Scrypt;
	return yield* scrypt('scratch-password', 'scratch-salt');
});

const result = await Effect.runPromise(Effect.provide(program, Scrypt.Make(config)));

console.log(`Key length: ${result.length}`);
console.log(result.toString('hex'));
