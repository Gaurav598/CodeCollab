import { FileEntry } from "@/services/workspaceService";

export interface FolderTreeNode {
  type: "folder";
  name: string;
  path: string;
  children: FileTreeNode[];
}

export interface FileTreeLeafNode {
  type: "file";
  name: string;
  path: string;
  file: FileEntry;
}

export type FileTreeNode = FolderTreeNode | FileTreeLeafNode;

const EXT_LANG_MAP: Record<string, string> = {
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  java: "java",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  c: "c",
  h: "c",
  go: "go",
  rs: "rust",
  rb: "ruby",
  php: "php",
  html: "html",
  css: "css",
  scss: "scss",
  json: "json",
  md: "markdown",
  sh: "shell",
  sql: "sql",
  yml: "yaml",
  yaml: "yaml",
};

export function detectLanguageFromPath(path: string): string {
  const filename = path.split("/").pop() ?? path;
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) return "plaintext";
  const ext = filename.slice(dot + 1).toLowerCase();
  return EXT_LANG_MAP[ext] ?? "plaintext";
}

/**
 * Converts a flat list of slash-delimited FileEntry items into a sorted nested
 * folder/file tree. `.gitkeep` placeholder files create their parent folder nodes
 * while staying hidden from the leaf list.
 */
export function buildFileTree(files: FileEntry[]): FileTreeNode[] {
  const rootChildren: FileTreeNode[] = [];
  const folderMap = new Map<string, FolderTreeNode>();

  const ensureFolder = (folderPath: string): FolderTreeNode => {
    const existing = folderMap.get(folderPath);
    if (existing) return existing;

    const parts = folderPath.split("/");
    const name = parts[parts.length - 1];
    const node: FolderTreeNode = {
      type: "folder",
      name,
      path: folderPath,
      children: [],
    };
    folderMap.set(folderPath, node);

    if (parts.length === 1) {
      rootChildren.push(node);
    } else {
      const parent = ensureFolder(parts.slice(0, -1).join("/"));
      parent.children.push(node);
    }
    return node;
  };

  for (const file of files) {
    const cleanPath = file.path
      .replace(/\\/g, "/")
      .replace(/\/+/g, "/")
      .replace(/^\/+|\/+$/g, "");
    if (!cleanPath) continue;
    const parts = cleanPath.split("/").filter(Boolean);
    if (parts.length === 0) continue;

    const fileName = parts[parts.length - 1];
    const parentPath = parts.slice(0, -1).join("/");
    const parentNode = parentPath ? ensureFolder(parentPath) : null;

    if (fileName === ".gitkeep") {
      // Keep empty folders visible without rendering `.gitkeep` leaf rows.
      continue;
    }

    const leaf: FileTreeLeafNode = {
      type: "file",
      name: fileName,
      path: cleanPath,
      file,
    };

    if (parentNode) {
      parentNode.children.push(leaf);
    } else {
      rootChildren.push(leaf);
    }
  }

  const sortNodes = (nodes: FileTreeNode[]): FileTreeNode[] => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
    for (const node of nodes) {
      if (node.type === "folder") sortNodes(node.children);
    }
    return nodes;
  };

  return sortNodes(rootChildren);
}
