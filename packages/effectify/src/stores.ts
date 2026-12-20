import type { Schema } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import { Atom, AtomRegistry } from 'effect/reactivity';

/**
 * Storage layer for persistent atoms.
 * Uses localStorage in the browser and an in-memory store for SSR.
 */
export const StorageLayer =
	typeof window !== 'undefined'
		? KeyValueStore.layerStorage(() => localStorage) // Browser localStorage implementation
		: KeyValueStore.layerMemory; // Safe SSR fallback

/**
 * Storage layer for persistent atoms.
 * Uses localStorage in the browser and an in-memory store for SSR.
 */
export const storageRuntime = Atom.runtime(StorageLayer);

/**
 * Atom registry for managing reactive atoms.
 */
export const registry = AtomRegistry.make();

/**
 * Test atom registry for managing reactive atoms in a test environment.
 */
export const testRegistry = AtomRegistry.make({
	initialValues: [Atom.initialValue(storageRuntime.layer, KeyValueStore.layerMemory)],
});

/**
 * Creates a persistent atom that syncs with localStorage and supports cross-tab updates.
 */
export function persistentAtom<A, I>(options: {
	key: string;
	schema: Schema.Codec<A, I>;
	defaultValue: () => A;
	listen?: boolean;
}) {
	const baseAtom = Atom.kvs({
		runtime: storageRuntime,
		key: options.key,
		schema: options.schema,
		defaultValue: options.defaultValue,
	}).pipe(Atom.keepAlive); // Keep state alive across Astro page navigations

	if (options.listen === false || typeof window === 'undefined') {
		return baseAtom;
	}

	// Wrap with cross-tab `storage` event synchronization
	return Atom.writable(
		(get) => {
			const value = get(baseAtom);

			// Attach window storage listener while this atom has active subscribers
			const onStorage = (e: StorageEvent) => {
				if (e.key === options.key) {
					get.refresh(baseAtom);
				}
			};
			window.addEventListener('storage', onStorage);
			get.addFinalizer(() => window.removeEventListener('storage', onStorage));

			return value;
		},
		(ctx, nextValue: A) => {
			ctx.set(baseAtom, nextValue);
		}
	).pipe(Atom.keepAlive);
}

/**
 * Creates a persistent map of atoms, each syncing with localStorage.
 * Supports cross-tab updates and provides a convenient API for reading and updating individual keys.
 */
export function persistentMap<
	T extends Record<string, unknown>,
	Encoded extends { [K in keyof T]: unknown },
>(
	prefix: string,
	schemas: { [K in keyof T]: Schema.Codec<T[K], Encoded[K]> },
	defaults: T,
	reg = registry
) {
	// Creates a cached, independent persistentAtom per key (e.g., "settings:theme")
	const keyAtom = Atom.family(<K extends keyof T & string>(key: K) =>
		persistentAtom<T[K], Encoded[K]>({
			key: `${prefix}${key}`,
			schema: schemas[key],
			defaultValue: () => defaults[key],
		})
	);

	// Derived read-only atom combining all keys (like $settings.get())
	const allAtom = Atom.make((get) => {
		const result = {} as T;
		for (const key of Object.keys(defaults) as Array<keyof T & string>) {
			result[key] = get(keyAtom(key));
		}
		return result;
	});

	return {
		atom: allAtom,
		key: keyAtom,
		setKey: <K extends keyof T & string>(key: K, value: T[K]) => {
			reg.set(keyAtom(key), value);
		},
	};
}
