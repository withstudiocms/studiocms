import { Context, Effect, Layer, Schema } from 'effect';
import { DBClientLive } from '../../context';
import { StudioCMSSDKError } from '../../errors';
import { StudioCMSPageFolderStructure } from '../../tables';
import type { FolderListItem, FolderNode, tsPageFolderSelect } from '../../types';

/**
 * Utility function to wrap operations with FolderTreeError handling.
 *
 * @param _try - A function that performs the operation to be wrapped.
 * @returns An Effect that either yields the result of the operation or a FolderTreeError.
 */
export const useFolderTreeError = <T>(_try: () => T) =>
	Effect.try({
		try: _try,
		catch: (error) => new StudioCMSSDKError({ cause: error }),
	});

/**
 * Folder Tree Module Interface
 */
export interface FolderTreeModule {
	generateFolderTree: (
		folders: readonly tsPageFolderSelect[]
	) => Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
	getFullPath: (
		tree: FolderNode[],
		path: string[]
	) => Effect.Effect<string[], StudioCMSSDKError, never>;
	findNodeByPath: (
		tree: FolderNode[],
		path: string[]
	) => Effect.Effect<FolderNode | null, StudioCMSSDKError, never>;
	findNodesAlongPath: (
		tree: FolderNode[],
		path: string[]
	) => Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
	findNodesAlongPathToId: (
		tree: FolderNode[],
		id: string
	) => Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
	findNodeById: (
		tree: FolderNode[],
		id: string
	) => Effect.Effect<FolderNode | null, StudioCMSSDKError, never>;
	addPageToFolderTree: (
		tree: FolderNode[],
		folderId: string,
		newPage: FolderNode
	) => Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
	buildFolderTree: Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
	getAvailableFolders: Effect.Effect<FolderListItem[], StudioCMSSDKError, never>;
}

/**
 * Makes the SDK Folder Tree Service.
 *
 * @returns The folder tree service layer.
 */
const makeSdkFolderTreeService = Effect.gen(function* () {
	const { withDecoder } = yield* DBClientLive;

	/**
	 * Fetches the current folder structures from the database.
	 *
	 * @returns An array of folder structures.
	 * @internal
	 * @private
	 */
	const _getCurrentFolders = withDecoder({
		decoder: Schema.Array(StudioCMSPageFolderStructure.Select),
		callbackFn: (query) =>
			query((db) => db.selectFrom('StudioCMSPageFolderStructure').selectAll().execute()),
	});

	/**
	 * Generates a folder tree structure from a flat list of folder data.
	 *
	 * @param folders - An array of folder data to build the folder structure from.
	 * @returns An array of folder nodes representing the folder structure.
	 */
	const generateFolderTree = Effect.fn((folders: readonly tsPageFolderSelect[]) =>
		useFolderTreeError(() => {
			const folderMap: Record<string, FolderNode> = {};

			for (const folder of folders) {
				folderMap[folder.id] = {
					id: folder.id,
					name: folder.name,
					pageData: null,
					page: false,
					children: [],
				};
			}

			const rootFolders: FolderNode[] = [];

			for (const folder of folders) {
				const childFolder = folderMap[folder.id];
				if (!childFolder) continue;

				if (folder.parent === null || folder.parent === undefined) {
					rootFolders.push(childFolder);
				} else {
					const parentFolder = folderMap[folder.parent];
					if (parentFolder) {
						parentFolder.children.push(childFolder);
					}
				}
			}

			return rootFolders;
		})
	);

	/**
	 * Retrieves the full path of folder names leading to a specified path.
	 *
	 * @param tree - The folder tree to search within.
	 * @param path - An array of folder names representing the target path.
	 * @returns An array of folder names representing the full path.
	 */
	const getFullPath = Effect.fn((tree: FolderNode[], path: string[]) =>
		useFolderTreeError(() => {
			const result: string[] = [];

			function helper(nodes: FolderNode[], pathParts: string[]): boolean {
				if (pathParts.length === 0) return false;

				const [current, ...rest] = pathParts;

				for (const node of nodes) {
					if (node.name === current) {
						result.push(node.name);
						if (rest.length === 0 || helper(node.children, rest)) {
							return true;
						}
						result.pop(); // Backtrack if not found
					}
				}

				return false;
			}

			helper(tree, path);
			return result;
		})
	);

	/**
	 * Finds a node in the folder tree based on a specified path.
	 *
	 * @param tree - The folder tree to search within.
	 * @param path - An array of folder names representing the target path.
	 * @returns The folder node if found, otherwise null.
	 */
	const findNodeByPath = Effect.fn((tree: FolderNode[], path: string[]) =>
		useFolderTreeError(() => {
			function _findNodeByPath(tree: FolderNode[], path: string[]): FolderNode | null {
				if (path.length === 0) return null;

				const [current, ...rest] = path;

				for (const node of tree) {
					if (node.name === current) {
						if (rest.length === 0) return node;
						return _findNodeByPath(node.children, rest);
					}
				}

				return null;
			}

			return _findNodeByPath(tree, path);
		})
	);

	/**
	 * Finds all nodes along a specified path in the folder tree.
	 *
	 * @param tree - The folder tree to search within.
	 * @param path - An array of folder names representing the target path.
	 * @returns An array of folder nodes along the specified path.
	 */
	const findNodesAlongPath = Effect.fn((tree: FolderNode[], path: string[]) =>
		useFolderTreeError(() => {
			const result: FolderNode[] = [];

			function helper(nodes: FolderNode[], pathParts: string[]): boolean {
				if (pathParts.length === 0) return false;

				const [current, ...rest] = pathParts;

				for (const node of nodes) {
					if (node.name === current) {
						result.push(node);
						if (rest.length === 0 || helper(node.children, rest)) {
							return true;
						}
						result.pop(); // Backtrack if not found
					}
				}

				return false;
			}

			helper(tree, path);
			return result;
		})
	);

	/**
	 * Finds all nodes along the path to a specific node by its ID.
	 *
	 * @param tree - The root of the folder tree.
	 * @param id - The ID of the target node.
	 * @returns An array of nodes along the path or an empty array if the node is not found.
	 */
	const findNodesAlongPathToId = Effect.fn((tree: FolderNode[], id: string) =>
		useFolderTreeError(() => {
			const path: FolderNode[] = [];

			function helper(nodes: FolderNode[], targetId: string): boolean {
				for (const node of nodes) {
					path.push(node); // Add the current node to the path

					if (node.id === targetId) {
						return true; // Target found, stop recursion
					}

					if (helper(node.children, targetId)) {
						return true; // Target found in descendants, propagate success
					}

					path.pop(); // Backtrack if target is not found in this branch
				}

				return false; // Target not found in this branch
			}

			helper(tree, id);
			return path;
		})
	);

	/**
	 * Finds a node in the folder tree by its ID.
	 *
	 * @param tree - The folder tree to search within.
	 * @param id - The ID of the target node.
	 * @returns The folder node if found, otherwise null.
	 */
	const findNodeById = Effect.fn((tree: FolderNode[], id: string) =>
		useFolderTreeError(() => {
			function _findNodeById(tree: FolderNode[], id: string): FolderNode | null {
				for (const node of tree) {
					if (node.id === id) {
						return node;
					}
					const found = _findNodeById(node.children, id);
					if (found) {
						return found;
					}
				}
				return null;
			}

			return _findNodeById(tree, id);
		}).pipe(Effect.catch((cause) => new StudioCMSSDKError({ cause })))
	);

	/**
	 * Adds a new page to the folder tree under the specified folder ID.
	 *
	 * @param tree - The folder tree to add the page to.
	 * @param folderId - The ID of the folder to add the page under.
	 * @param newPage - The new page node to be added.
	 * @returns The updated folder tree.
	 */
	const addPageToFolderTree = Effect.fn(function* (
		tree: FolderNode[],
		folderId: string,
		newPage: FolderNode
	) {
		const parentFolder = yield* findNodeById(tree, folderId);

		if (!parentFolder) {
			tree.push(newPage);
			return tree;
		}

		parentFolder.children.push(newPage);
		return tree;
	});

	/**
	 * Builds the folder tree from the current folders.
	 *
	 * @returns The root of the folder tree.
	 */
	const buildFolderTree = _getCurrentFolders().pipe(
		Effect.flatMap(generateFolderTree),
		Effect.catch((cause) => new StudioCMSSDKError({ cause }))
	);

	/**
	 * Retrieves a list of available folders with their IDs, names, and parent IDs.
	 *
	 * @returns An array of folder list items.
	 */
	const getAvailableFolders = _getCurrentFolders().pipe(
		Effect.map((folders) =>
			folders.map(
				(folder) =>
					({
						id: folder.id,
						name: folder.name,
						parent: folder.parent,
					}) as FolderListItem
			)
		),
		Effect.catch((cause) => new StudioCMSSDKError({ cause }))
	);

	return {
		generateFolderTree,
		getFullPath,
		findNodeByPath,
		findNodesAlongPath,
		findNodesAlongPathToId,
		findNodeById,
		addPageToFolderTree,
		buildFolderTree,
		getAvailableFolders,
	};
});

/**
 * SDK Folder Tree Service
 */
export class SDKFolderTree extends Context.Service<SDKFolderTree, FolderTreeModule>()(
	'@withstudiocms/sdk/src/modules/util/folderTree.SDKFolderTree'
) {
	/**
	 * Makes the SDK Folder Tree Service.
	 *
	 * @returns The folder tree service layer.
	 */
	static Make = (): Layer.Layer<SDKFolderTree, never, DBClientLive> =>
		Layer.effect(this, makeSdkFolderTreeService);
}
