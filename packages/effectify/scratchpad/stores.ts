import { Schema } from 'effect';
import { persistentAtom, persistentMap, testRegistry } from '../src/stores';

const Product = Schema.Struct({ id: Schema.String, qty: Schema.Number });
//    ^ Product: Schema.Struct<{ readonly id: Schema.String; readonly qty: Schema.Number; }>

export const cartAtom = persistentAtom({
	key: 'cart',
	schema: Schema.Array(Product),
	defaultValue: () => [],
});
//    ^ cartAtom: Writable<readonly { readonly id: string; readonly qty: number; }[], readonly { readonly id: string; readonly qty: number; }[]>

export const reduceMotionAtom = persistentAtom({
	key: 'reduce-motion',
	schema: Schema.Boolean,
	defaultValue: () => false,
});
//    ^ reduceMotionAtom: Writable<boolean, boolean>

export const settings = persistentMap(
	'settings:',
	{
		sidebar: Schema.Literals(['show', 'hide']),
		theme: Schema.Literals(['dark', 'light', 'auto']),
	},
	{ sidebar: 'show', theme: 'auto' },
	testRegistry
);
//    ^ settings: { atom: Atom<{ sidebar: string; theme: string; }>; key: <K extends "sidebar" | "theme">(arg: K) => Writable<{ sidebar: string; theme: string; }[K], { sidebar: string; theme: string; }[K]>; setKey: <K extends "sidebar" | "theme">(key: K, value: { sidebar: string; theme: string; }[K]) => void; }

settings.setKey('sidebar', 'hide');
//    ^ void

console.log(testRegistry.get(settings.atom));
// { sidebar: 'hide', theme: 'auto' }
