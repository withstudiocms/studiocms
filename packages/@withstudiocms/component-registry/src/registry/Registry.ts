import { NodeFileSystem } from '@effect/platform-node';
import { Context, Effect, FileSystem, Layer, Path } from 'effect';
import type { PlatformError } from 'effect/PlatformError';
import {
	ComponentNotFoundError,
	type ComponentRegistryError,
	type FileParseError,
} from '../errors';
import type { AstroComponentProps } from '../types';
import { PropsParser } from './PropsParser';

/**
 * Service interface for managing Astro component registration and validation.
 */
export interface ComponentRegistryService {
	/**
	 * Register a component and its props from an Astro file.
	 *
	 * @param filePath - The path to the Astro file containing the component.
	 * @param componentName - Optional name of the component. If not provided, the name will be inferred from the file name.
	 * @returns An Effect that completes when the component is registered or fails with an error.
	 */
	registerComponentFromFile: (
		filePath: string,
		componentName?: string | undefined
	) => Effect.Effect<void, PlatformError | FileParseError | ComponentRegistryError, never>;
	/**
	 * Retrieve all registered components and their props.
	 *
	 * @returns An Effect that resolves to a map of component names to their props.
	 */
	getAllComponents: () => Effect.Effect<Map<string, AstroComponentProps>, never, never>;
	/**
	 * Retrieve the props definition for a specific component by name.
	 *
	 * @param componentName - The name of the component to retrieve.
	 * @returns An Effect that resolves to the component's props definition or fails if not found.
	 */
	getComponentProps: (
		componentName: string
	) => Effect.Effect<AstroComponentProps, ComponentNotFoundError, never>;
	/**
	 * Validate the props for a specific component.
	 *
	 * @param componentName - The name of the component to validate.
	 * @param props - The props to validate against the component's definition.
	 * @returns An Effect that resolves to an object containing validation results or fails if the component is not found.
	 */
	validateProps: (
		componentName: string,
		props: Record<string, unknown>
	) => Effect.Effect<
		{
			valid: boolean;
			errors: string[];
		},
		ComponentNotFoundError,
		never
	>;
}

/**
 * Merge all required layers for the component registry service.
 */
const componentRegistryDeps = Layer.mergeAll(PropsParser.Make(), NodeFileSystem.layer, Path.layer);

/**
 * Create the component registry service effect.
 */
const makeComponentRegistryServiceEffect = Effect.fn(
	'@withstudiocms/component-registry/src/registry/Registry.makeComponentRegistryServiceEffect'
)(function* () {
	// Get dependencies
	const [parser, fs, path] = yield* Effect.all([PropsParser, FileSystem.FileSystem, Path.Path]);

	// Internal storage for registered components
	const components = new Map<string, AstroComponentProps>();

	const registerComponentFromFile = Effect.fn(
		'@withstudiocms/component-registry/src/registry/Registry.makeComponentRegistryServiceEffect.registerComponentFromFile'
	)((filePath: string, componentName?: string) =>
		fs.readFileString(filePath).pipe(
			Effect.flatMap(parser.extractPropsFromAstroFile),
			Effect.flatMap(parser.parseComponentProps),
			Effect.map((parsed) => {
				const name = componentName || path.basename(filePath, path.extname(filePath));
				const component = parsed[0] ?? {
					name,
					props: [] as AstroComponentProps['props'],
				};
				components.set(name, component);
			})
		)
	);

	const getAllComponents = Effect.fn(
		'@withstudiocms/component-registry/src/registry/Registry.makeComponentRegistryServiceEffect.getAllComponents'
	)(() => Effect.succeed(new Map(components)));

	const getComponentProps = Effect.fn(
		'@withstudiocms/component-registry/src/registry/Registry.makeComponentRegistryServiceEffect.getComponentProps'
	)(function* (componentName: string) {
		const component = components.get(componentName);
		if (!component) {
			return yield* new ComponentNotFoundError({ componentName });
		}
		return component;
	});

	const validateProps = Effect.fn(
		'@withstudiocms/component-registry/src/registry/Registry.makeComponentRegistryServiceEffect.validateProps'
	)(function* (componentName: string, props: Record<string, unknown>) {
		const component = yield* getComponentProps(componentName);

		const errors: string[] = [];
		const providedProps = new Set(Object.keys(props));

		// Check required props
		for (const prop of component.props) {
			if (!prop.optional && !providedProps.has(prop.name)) {
				errors.push(`Required prop "${prop.name}" is missing`);
			}
		}

		// Check for unknown props
		const validPropNames = new Set(component.props.map((p) => p.name));
		for (const propName of providedProps) {
			if (!validPropNames.has(propName)) {
				errors.push(`Unknown prop "${propName}"`);
			}
		}

		return { valid: errors.length === 0, errors };
	});

	return {
		registerComponentFromFile,
		getAllComponents,
		getComponentProps,
		validateProps,
	};
}, Effect.provide(componentRegistryDeps));

/**
 * Component registry service context.
 */
export class ComponentRegistry extends Context.Service<
	ComponentRegistry,
	ComponentRegistryService
>()('@withstudiocms/component-registry/src/registry/Registry') {
	/**
	 * Create the component registry service layer.
	 */
	static Make = (): Layer.Layer<ComponentRegistry, never, never> =>
		Layer.effect(this, makeComponentRegistryServiceEffect());
}
