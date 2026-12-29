import { Context, Effect, Layer } from 'effect';
import { Project, type PropertySignature, SyntaxKind } from 'ts-morph';
import { ComponentRegistryError, FileParseError } from '../errors';
import type { AstroComponentProp, AstroComponentProps, JSDocTag } from '../types';

/**
 * Service for parsing component props from TypeScript and Astro files.
 */
export interface PropsParserService {
	/**
	 * Parses component props from the given source code.
	 */
	parseComponentProps: (
		sourceCode: string
	) => Effect.Effect<AstroComponentProps[], ComponentRegistryError, never>;
	/**
	 * Extracts component props from the given Astro file content.
	 */
	extractPropsFromAstroFile: (
		astroFileContent: string
	) => Effect.Effect<string, FileParseError, never>;
}

/**
 * Creates an instance of the PropsParserService.
 */
const makePropsParserServiceEffect = Effect.fn(
	'@withstudiocms/component-registry/src/registry/PropsParser.makePropsParserServiceEffect'
)(function* () {
	const parseComponentProps = Effect.fn(
		'@withstudiocms/component-registry/src/registry/PropsParser.makePropsParserServiceEffect.parseComponentProps'
	)((sourceCode: string) =>
		Effect.try({
			try: () => {
				const project = new Project();
				const sourceFile = project.createSourceFile('temp.ts', sourceCode);
				const results: AstroComponentProps[] = [];

				/**
				 * Helper function to extract all JSDoc information from a node
				 */
				const extractJSDocInfo = (node: PropertySignature) => {
					const jsDocComments = node.getJsDocs();
					let description: string | undefined;
					let defaultValue: string | undefined;
					const jsDocTags: JSDocTag[] = [];

					if (jsDocComments.length > 0) {
						// Get description from the first JSDoc comment
						description = jsDocComments[0].getDescription().trim();

						// Extract all tags from all JSDoc comments
						for (const jsDoc of jsDocComments) {
							const tags = jsDoc.getTags();

							for (const tag of tags) {
								const tagName = tag.getTagName();
								const commentText = tag.getCommentText();

								// Handle different tag types
								switch (tagName) {
									/* v8 ignore start */
									case 'param': {
										// @param {type} name description
										const paramInfo = tag.getStructure();
										jsDocTags.push({
											tagName,
											text: commentText,
											name: paramInfo.tagName,
											type: typeof paramInfo.text === 'string' ? paramInfo.text : undefined,
										});
										break;
									}
									/* v8 ignore stop */
									case 'default': {
										defaultValue = commentText;
										jsDocTags.push({
											tagName,
											text: commentText,
										});
										break;
									}
									case 'example':
									case 'since':
									case 'deprecated':
									case 'see':
									case 'author':
									case 'version':
									case 'throws':
									case 'returns':
									case 'readonly':
									case 'internal':
									case 'beta':
									case 'alpha':
									/* v8 ignore start */
									case 'experimental': {
										jsDocTags.push({
											tagName,
											text: commentText,
										});
										break;
									}
									default: {
										// Handle any other custom tags
										jsDocTags.push({
											tagName,
											text: commentText,
										});
									}
									/* v8 ignore stop */
								}
							}
						}
					}

					return { description, defaultValue, jsDocTags };
				};

				// Parse interfaces
				const interfaces = sourceFile.getInterfaces();

				for (const interfaceDecl of interfaces) {
					const interfaceName = interfaceDecl.getName();
					const props: AstroComponentProp[] = [];

					const properties = interfaceDecl.getProperties();

					for (const property of properties) {
						const propName = property.getName();
						const propType = property.getTypeNode()?.getText() || 'unknown';
						const isOptional = property.hasQuestionToken();

						const { description, defaultValue, jsDocTags } = extractJSDocInfo(property);

						props.push({
							name: propName,
							type: propType,
							optional: isOptional,
							description,
							defaultValue,
							jsDocTags: jsDocTags.length > 0 ? jsDocTags : undefined,
						});
					}

					results.push({ name: interfaceName, props });
				}

				// Parse type aliases
				const typeAliases = sourceFile.getTypeAliases();

				for (const typeAlias of typeAliases) {
					const typeName = typeAlias.getName();
					const typeNode = typeAlias.getTypeNode();

					if (typeNode && typeNode.getKind() === SyntaxKind.TypeLiteral) {
						const props: AstroComponentProp[] = [];
						const typeLiteral = typeNode.asKindOrThrow(SyntaxKind.TypeLiteral);

						const members = typeLiteral.getMembers();

						for (const member of members) {
							if (member.getKind() === SyntaxKind.PropertySignature) {
								const propSig = member.asKindOrThrow(SyntaxKind.PropertySignature);

								const propName = propSig.getName();
								const propType = propSig.getTypeNode()?.getText() || 'unknown';
								const isOptional = propSig.hasQuestionToken();

								const { description, defaultValue, jsDocTags } = extractJSDocInfo(propSig);

								props.push({
									name: propName,
									type: propType,
									optional: isOptional,
									description,
									defaultValue,
									jsDocTags: jsDocTags.length > 0 ? jsDocTags : undefined,
								});
							}
						}
						/* v8 ignore start */
						results.push({ name: typeName, props });
					} else {
						console.log(
							`Type alias ${typeName} is not a type literal, kind: ${typeNode?.getKindName()}`
						);
					}
					/* v8 ignore stop */
				}

				return results;
			},
			/* v8 ignore start */
			catch: (error) => {
				console.error('Error parsing component props:', error);
				return new ComponentRegistryError({
					message: 'Failed to parse component props',
					cause: error,
				});
			},
			/* v8 ignore stop */
		})
	);

	const extractPropsFromAstroFile = Effect.fn(
		'@withstudiocms/component-registry/src/registry/PropsParser.makePropsParserServiceEffect.extractPropsFromAstroFile'
	)((astroFileContent: string) =>
		Effect.try({
			try: () => {
				const frontmatterMatch = astroFileContent.match(/^---\s*\n([\s\S]*?)\n---/m);
				if (!frontmatterMatch) {
					return '';
				}

				const frontmatter = frontmatterMatch[1];

				// Look for Props interface with proper brace matching
				const interfaceMatch = frontmatter.match(
					/((?:export\s+)?interface\s+Props\s*\{[\s\S]*?\n\})/m
				);

				if (interfaceMatch) {
					const propsDefinition = interfaceMatch[0].replace(/^export\s+/, '');
					return propsDefinition;
				}

				// Look for Props type alias
				const typeMatch = frontmatter.match(/((?:export\s+)?type\s+Props\s*=\s*\{[\s\S]*?\n\})/m);

				if (typeMatch) {
					const propsDefinition = typeMatch[0].replace(/^export\s+/, '');
					return propsDefinition;
				}

				// Fallback: try to find Props with proper brace counting
				const propsStart = frontmatter.search(/(?:export\s+)?(?:interface|type)\s+Props\s*[={]/);
				if (propsStart === -1) {
					return '';
				}

				/* v8 ignore start */
				// Find the complete Props definition by counting braces
				const propsSubstring = frontmatter.substring(propsStart);
				let braceCount = 0;
				let inString = false;
				let stringChar = '';
				let i = 0;

				for (i = 0; i < propsSubstring.length; i++) {
					const char = propsSubstring[i];
					const prevChar = i > 0 ? propsSubstring[i - 1] : '';

					// Handle string literals
					if ((char === '"' || char === "'" || char === '`') && prevChar !== '\\') {
						if (!inString) {
							inString = true;
							stringChar = char;
						} else if (char === stringChar) {
							inString = false;
							stringChar = '';
						}
					}

					if (!inString) {
						if (char === '{') {
							braceCount++;
						} else if (char === '}') {
							braceCount--;
							if (braceCount === 0) {
								break;
							}
						}
					}
				}

				const propsDefinition = propsSubstring.substring(0, i + 1).replace(/^export\s+/, '');
				return propsDefinition;
				/* v8 ignore stop */
			},
			catch: (error) => {
				console.error('Error extracting props from Astro file:', error);
				return new FileParseError({
					filePath: 'astro-content',
					message:
						error instanceof Error ? error.message : 'Failed to extract props from Astro file',
					cause: error,
				});
			},
		})
	);

	return {
		parseComponentProps,
		extractPropsFromAstroFile,
	};
});

/**
 * PropsParser class that provides access to the PropsParserService.
 */
export class PropsParser extends Context.Service<PropsParser, PropsParserService>()(
	'@withstudiocms/component-registry/src/registry/PropsParser'
) {
	/**
	 * Creates a Layer for the PropsParser service.
	 */
	static Make = (): Layer.Layer<PropsParser, never, never> =>
		Layer.effect(this, makePropsParserServiceEffect());
}
