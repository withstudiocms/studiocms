import { loadChangelog, semverCategories } from '@withstudiocms/internal_helpers/utils';
import { Data, Effect, pipe } from 'effect';
import { FetchHttpClient, HttpClient } from 'effect/http';
import type { List, Root } from 'mdast';
import { toMarkdown } from 'mdast-util-to-markdown';
import { sdkClient } from '../../../scripts/apiClient';

/**
 * Custom error class used for quick escaping from deep error handling in the Effect chain.
 */
export class ChangelogError extends Data.TaggedError('ChangelogError')<{ message: string }> {}

/**
 * Processes the changelog by fetching, generating, and rendering it.
 */
export const processChangelog = Effect.gen(function* () {
	const httpClient = yield* HttpClient.HttpClient;

	/**
	 * Fetches the raw changelog markdown from the GitHub repository. If the fetch fails, it returns a ChangelogError with details about the failure.
	 */
	const getRawChangelog = () =>
		Effect.gen(function* () {
			const data = yield* httpClient.get(
				'https://raw.githubusercontent.com/withstudiocms/studiocms/refs/heads/main/packages/studiocms/CHANGELOG.md'
			);

			if (data.status !== 200) {
				return yield* new ChangelogError({
					message: `Failed to fetch CHANGELOG.md: ${data.status} ${data.toString()}`,
				});
			}

			return yield* data.text;
		});

	/**
	 * Processes the raw changelog markdown to extract version information and changes, and then converts it back to markdown format. If any step in the processing fails, it returns a ChangelogError with details about the failure.
	 * @param raw The raw changelog markdown content.
	 * @returns The processed changelog in markdown format.
	 * @throws ChangelogError if processing fails at any step.
	 *
	 */
	const generateChangelog = (raw: string) =>
		Effect.gen(function* () {
			const ToProcess = yield* Effect.try({
				try: () => loadChangelog({ raw }),
				catch: (error) => new ChangelogError({ message: `Failed to load changelog: ${error}` }),
			});

			const output: string[] = [];

			const astEnd: Root = {
				type: 'root',
				children: [],
			};

			for (const version of ToProcess.versions) {
				const versionChanges: List = { type: 'list', children: [] };

				for (const semverCategory of semverCategories) {
					for (const listItem of version.changes[semverCategory].children) {
						versionChanges.children.push(listItem);
					}
				}

				if (version.includes.size) {
					versionChanges.children.push({
						type: 'listItem',
						children: [
							{
								type: 'paragraph',
								children: [
									{ type: 'text', value: `Includes: ${[...version.includes].join(', ')} ` },
								],
							},
						],
					});
				}

				if (!versionChanges.children.length) continue;

				astEnd.children.push({
					type: 'heading',
					depth: 2,
					children: [{ type: 'text', value: version.version }],
				});

				astEnd.children.push(versionChanges);
			}

			const outputData = yield* Effect.try({
				try: () => toMarkdown(astEnd, { bullet: '-' }),
				catch: (error) =>
					new ChangelogError({ message: `Failed to convert changelog to markdown: ${error}` }),
			});

			output.push(outputData);

			const markdownString = output.join('\n');

			return markdownString;
		});

	/**
	 * Renders the processed changelog markdown by sending it to a partial endpoint. If the rendering fails, it returns a ChangelogError with details about the failure.
	 *
	 * @param content The processed changelog markdown content to be rendered.
	 * @returns The rendered changelog content as returned by the partial endpoint.
	 */
	const renderChangelog = (content: string) =>
		Effect.gen(function* () {
			const client = yield* sdkClient;

			return yield* client.utils
				.renderMarkdown({
					payload: {
						content,
					},
					params: {},
				})
				.pipe(Effect.map((response) => response.html));
		});

	/**
	 * Runs the entire changelog processing pipeline, which includes fetching the raw changelog, generating the processed markdown, and rendering it. If any step in the pipeline fails, it returns a ChangelogError with details about the failure.
	 */
	const runPipeline = () =>
		pipe(
			getRawChangelog(),
			Effect.flatMap(generateChangelog),
			Effect.flatMap(renderChangelog),
			Effect.catch(
				(error) =>
					new ChangelogError({
						message: `Failed to process changelog: ${error instanceof Error ? error.message : String(error)}`,
					})
			)
		);

	return {
		getRawChangelog,
		generateChangelog,
		renderChangelog,
		runPipeline,
	};
}).pipe(Effect.provide(FetchHttpClient.layer));
