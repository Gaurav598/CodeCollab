"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { FileEntry, createFile, renameFile, deleteFile } from "@/services/workspaceService";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { useModalStore } from "@/store/modalStore";
import { buildFileTree, detectLanguageFromPath, FileTreeNode } from "@/lib/fileTree";
import {
  MoreVertical,
  Edit,
  Trash2,
  FilePlus,
  FolderPlus,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  GitBranch,
} from "lucide-react";
import { FileIcon } from "./FileIcon";
import { GitHubModal } from "./GitHubModal";

interface ContextMenuState {
  x: number;
  y: number;
  file: FileEntry | null;
  folderPath: string | null;
}

function normalizeRelativePath(raw: string): string {
  return raw
    .trim()
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/")
    .replace(/^\/+|\/+$/g, "");
}

function joinFolderPath(folderPath: string, input: string): string {
  const cleanFolder = normalizeRelativePath(folderPath);
  const cleanInput = normalizeRelativePath(input);
  if (!cleanFolder) return cleanInput;
  if (!cleanInput) return "";
  // Avoid double-prefixing if user manually typed `folder/file.cpp` inside `folder`
  if (cleanInput.startsWith(`${cleanFolder}/`)) return cleanInput;
  return normalizeRelativePath(`${cleanFolder}/${cleanInput}`);
}

function ContextMenuPortal({
  menu,
  onClose,
  onCreateFile,
  onCreateFolder,
  onRename,
  onDelete,
  onDeleteFolder,
}: {
  menu: ContextMenuState;
  onClose: () => void;
  onCreateFile: (folderPath?: string) => void;
  onCreateFolder: (folderPath?: string) => void;
  onRename: (file: FileEntry) => void;
  onDelete: (file: FileEntry) => void;
  onDeleteFolder: (folderPath: string) => void;
}) {
  const [adjusted, setAdjusted] = useState({ x: menu.x, y: menu.y });

  useEffect(() => {
    const menuWidth = 180;
    const menuHeight = menu.file ? 84 : menu.folderPath ? 124 : 84;
    const x = Math.min(menu.x, window.innerWidth - menuWidth - 8);
    const y = Math.min(menu.y, window.innerHeight - menuHeight - 8);
    setAdjusted({ x, y });
  }, [menu.x, menu.y, menu.file, menu.folderPath]);

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[9998] bg-transparent"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        className="fixed z-[9999] min-w-[180px] rounded-xl border border-border bg-popover p-1 text-xs shadow-[0_16px_40px_-10px_rgba(0,0,0,0.65)]"
        style={{ top: adjusted.y, left: adjusted.x }}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {menu.file ? (
          <div className="flex flex-col gap-0.5">
            <button
              className="group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-foreground transition-colors hover:bg-muted"
              onClick={() => {
                onRename(menu.file!);
                onClose();
              }}
            >
              <Edit size={14} className="text-muted-foreground transition-colors group-hover:text-primary" />
              <span className="font-medium">Rename</span>
            </button>
            <div className="my-0.5 h-px w-full bg-border/50" />
            <button
              className="group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-destructive transition-colors hover:bg-destructive/10"
              onClick={() => {
                onDelete(menu.file!);
                onClose();
              }}
            >
              <Trash2 size={14} className="text-destructive/70 group-hover:text-destructive" />
              <span className="font-medium">Delete</span>
            </button>
          </div>
        ) : menu.folderPath ? (
          <div className="flex flex-col gap-0.5">
            <button
              className="group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-foreground transition-colors hover:bg-muted"
              onClick={() => {
                onCreateFile(menu.folderPath!);
                onClose();
              }}
            >
              <FilePlus size={14} className="text-muted-foreground transition-colors group-hover:text-primary" />
              <span className="font-medium">New File Here</span>
            </button>
            <button
              className="group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-foreground transition-colors hover:bg-muted"
              onClick={() => {
                onCreateFolder(menu.folderPath!);
                onClose();
              }}
            >
              <FolderPlus size={14} className="text-muted-foreground transition-colors group-hover:text-primary" />
              <span className="font-medium">New Subfolder</span>
            </button>
            <div className="my-0.5 h-px w-full bg-border/50" />
            <button
              className="group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-destructive transition-colors hover:bg-destructive/10"
              onClick={() => {
                onDeleteFolder(menu.folderPath!);
                onClose();
              }}
            >
              <Trash2 size={14} className="text-destructive/70 group-hover:text-destructive" />
              <span className="font-medium">Delete Folder</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            <button
              className="group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-foreground transition-colors hover:bg-muted"
              onClick={() => {
                onCreateFile("");
                onClose();
              }}
            >
              <FilePlus size={14} className="text-muted-foreground transition-colors group-hover:text-primary" />
              <span className="font-medium">New File</span>
            </button>
            <button
              className="group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-foreground transition-colors hover:bg-muted"
              onClick={() => {
                onCreateFolder("");
                onClose();
              }}
            >
              <FolderPlus size={14} className="text-muted-foreground transition-colors group-hover:text-primary" />
              <span className="font-medium">New Folder</span>
            </button>
          </div>
        )}
      </div>
    </>,
    document.body
  );
}

function TreeRow({
  node,
  depth,
  canEdit,
  expandedFolders,
  selectedFolder,
  onSelectFolder,
  toggleFolder,
  activeTabId,
  openTab,
  onCreateFile,
  onCreateFolder,
  onContextMenu,
}: {
  node: FileTreeNode;
  depth: number;
  canEdit: boolean;
  expandedFolders: string[];
  selectedFolder: string | null;
  onSelectFolder: (path: string | null) => void;
  toggleFolder: (path: string) => void;
  activeTabId: string | null;
  openTab: (tab: { id: string; path: string; language: string }) => void;
  onCreateFile: (folderPath?: string) => void;
  onCreateFolder: (folderPath?: string) => void;
  onContextMenu: (e: React.MouseEvent, file: FileEntry | null, folderPath: string | null) => void;
}) {
  const indentPx = 10 + depth * 14;

  if (node.type === "folder") {
    const isExpanded = expandedFolders.includes(node.path);
    const isSelected = selectedFolder === node.path;
    return (
      <div>
        <div
          className={`group mx-2 flex cursor-pointer items-center rounded-lg py-1.5 pr-1.5 text-[13px] transition-colors ${
            isSelected
              ? "bg-primary/12 text-foreground ring-1 ring-inset ring-primary/30"
              : "text-muted-foreground hover:bg-muted/45 hover:text-foreground"
          }`}
          style={{ paddingLeft: indentPx }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectFolder(node.path);
            toggleFolder(node.path);
          }}
          onContextMenu={(e) => {
            onSelectFolder(node.path);
            onContextMenu(e, null, node.path);
          }}
        >
          <span className="mr-1 shrink-0 text-muted-foreground/70">
            {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </span>
          <span className="mr-2 shrink-0 text-primary/85">
            {isExpanded ? <FolderOpen size={14} /> : <Folder size={14} />}
          </span>
          <span className="flex-1 truncate font-mono text-[12.5px] font-medium" title={node.path}>
            {node.name}
          </span>
          {canEdit && (
            <div className="ml-1 flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
              <button
                type="button"
                title={`New file in ${node.name}/`}
                className="rounded p-0.5 text-muted-foreground transition hover:bg-muted-foreground/20 hover:text-foreground"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFolder(node.path);
                  onCreateFile(node.path);
                }}
              >
                <FilePlus size={12.5} />
              </button>
              <button
                type="button"
                title={`New subfolder in ${node.name}/`}
                className="rounded p-0.5 text-muted-foreground transition hover:bg-muted-foreground/20 hover:text-foreground"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFolder(node.path);
                  onCreateFolder(node.path);
                }}
              >
                <FolderPlus size={12.5} />
              </button>
              <button
                type="button"
                title={`Folder options for ${node.name}`}
                className="rounded p-0.5 text-muted-foreground transition hover:bg-muted-foreground/20 hover:text-foreground"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFolder(node.path);
                  onContextMenu(e, null, node.path);
                }}
              >
                <MoreVertical size={12.5} />
              </button>
            </div>
          )}
        </div>
        {isExpanded && (
          <div>
            {node.children.length === 0 ? (
              <div
                className="mx-2 py-1 text-[11px] italic text-muted-foreground/60"
                style={{ paddingLeft: indentPx + 24 }}
              >
                Empty folder
              </div>
            ) : (
              node.children.map((child) => (
                <TreeRow
                  key={child.path}
                  node={child}
                  depth={depth + 1}
                  canEdit={canEdit}
                  expandedFolders={expandedFolders}
                  selectedFolder={selectedFolder}
                  onSelectFolder={onSelectFolder}
                  toggleFolder={toggleFolder}
                  activeTabId={activeTabId}
                  openTab={openTab}
                  onCreateFile={onCreateFile}
                  onCreateFolder={onCreateFolder}
                  onContextMenu={onContextMenu}
                />
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  const isActive = activeTabId === node.file.id;
  return (
    <div
      className={`group mx-2 flex cursor-pointer items-center rounded-lg py-1.5 pr-2 text-[13px] transition-colors ${
        isActive
          ? "bg-muted font-medium text-foreground"
          : "text-muted-foreground hover:bg-muted/45 hover:text-foreground"
      }`}
      style={{ paddingLeft: indentPx }}
      onClick={(e) => {
        e.stopPropagation();
        const lastSlash = node.path.lastIndexOf("/");
        onSelectFolder(lastSlash > 0 ? node.path.slice(0, lastSlash) : null);
        openTab({
          id: node.file.id,
          path: node.file.path,
          language: node.file.language,
        });
      }}
      onContextMenu={(e) => onContextMenu(e, node.file, null)}
    >
      <span className="mr-2 shrink-0 opacity-90">
        <FileIcon name={node.name} size={14} />
      </span>
      <span className="flex-1 truncate font-mono text-[12.5px]" title={node.path}>
        {node.name}
      </span>

      {canEdit && (
        <button
          type="button"
          title={`File options for ${node.name}`}
          className="ml-1 rounded-sm p-0.5 opacity-0 transition hover:bg-muted-foreground/20 group-hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            onContextMenu(e, node.file, null);
          }}
        >
          <MoreVertical size={13} />
        </button>
      )}
    </div>
  );
}

export function FileTree({
  roomId,
  roomCode,
  files,
  userRole,
  onFileChange,
}: {
  roomId: string;
  roomCode?: string;
  files: FileEntry[];
  userRole: string;
  onFileChange: () => void;
}) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [mounted, setMounted] = useState(false);
  const [showGitHub, setShowGitHub] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const { openTab, closeTab, activeTabId, expandedFolders, toggleFolder } = useWorkspaceStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    const onOpenGitHub = () => setShowGitHub(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("collabcode:open-github-modal", onOpenGitHub);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("collabcode:open-github-modal", onOpenGitHub);
    };
  }, []);

  const canEdit = userRole === "owner" || userRole === "editor";

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, file: FileEntry | null, folderPath: string | null) => {
      e.preventDefault();
      e.stopPropagation();
      if (!canEdit) return;
      setContextMenu({ x: e.clientX, y: e.clientY, file, folderPath });
    },
    [canEdit]
  );

  const ensureFolderExpanded = useCallback((path: string) => {
    const clean = normalizeRelativePath(path);
    const parts = clean.split("/").filter(Boolean);
    for (let i = 1; i < parts.length; i++) {
      const prefix = parts.slice(0, i).join("/");
      if (!useWorkspaceStore.getState().expandedFolders.includes(prefix)) {
        useWorkspaceStore.getState().toggleFolder(prefix);
      }
    }
  }, []);

  const handleCreateFile = useCallback(
    async (explicitFolder?: string) => {
      const targetFolder = explicitFolder !== undefined ? explicitFolder : (selectedFolder ?? "");
      const cleanFolder = normalizeRelativePath(targetFolder);
      const name = await useModalStore
        .getState()
        .showPrompt(
          cleanFolder ? `New File in ${cleanFolder}/` : "New File",
          "",
          cleanFolder
            ? `Type the file name (e.g. main.cpp or sub/helper.ts) inside "${cleanFolder}/".`
            : "Enter a file name or nested path (e.g. src/main.cpp)."
        );
      if (!name?.trim()) return;

      const fullPath = joinFolderPath(cleanFolder, name);
      if (!fullPath) return;
      const language = detectLanguageFromPath(fullPath);

      try {
        const created = await createFile(roomId, fullPath, language);
        ensureFolderExpanded(fullPath);
        if (cleanFolder) setSelectedFolder(cleanFolder);
        onFileChange();
        openTab({ id: created.id, path: created.path, language: created.language });
      } catch (err: any) {
        useModalStore.getState().showAlert("Error", err.message);
      }
    },
    [roomId, selectedFolder, onFileChange, ensureFolderExpanded, openTab]
  );

  const handleCreateFolder = useCallback(
    async (explicitFolder?: string) => {
      const targetFolder = explicitFolder !== undefined ? explicitFolder : (selectedFolder ?? "");
      const cleanParent = normalizeRelativePath(targetFolder);
      const folder = await useModalStore
        .getState()
        .showPrompt(
          cleanParent ? `New Subfolder in ${cleanParent}/` : "New Folder",
          "",
          cleanParent
            ? `Type the subfolder name (e.g. utils or a/b) inside "${cleanParent}/".`
            : "Enter a folder name or nested path (e.g. src/utils)."
        );
      if (!folder?.trim()) return;

      const fullFolder = joinFolderPath(cleanParent, folder);
      if (!fullFolder) return;

      try {
        await createFile(roomId, `${fullFolder}/.gitkeep`, "plaintext");
        ensureFolderExpanded(`${fullFolder}/.gitkeep`);
        setSelectedFolder(fullFolder);
        onFileChange();
      } catch (err: any) {
        useModalStore.getState().showAlert("Error", err.message);
      }
    },
    [roomId, selectedFolder, onFileChange, ensureFolderExpanded]
  );

  const handleRename = useCallback(
    async (file: FileEntry) => {
      const newName = await useModalStore
        .getState()
        .showPrompt("New path:", file.path, "Enter the new file path.");
      if (!newName || normalizeRelativePath(newName) === file.path) return;

      const cleaned = normalizeRelativePath(newName);
      if (!cleaned) return;
      try {
        await renameFile(file.id, cleaned, detectLanguageFromPath(cleaned));
        useWorkspaceStore.getState().updateTabPath(file.id, cleaned);
        ensureFolderExpanded(cleaned);
        onFileChange();
      } catch (err: any) {
        useModalStore.getState().showAlert("Error", err.message);
      }
    },
    [onFileChange, ensureFolderExpanded]
  );

  const handleDelete = useCallback(
    async (file: FileEntry) => {
      const confirmed = await useModalStore
        .getState()
        .showConfirm("Delete File", `Are you sure you want to delete "${file.path}"?`);
      if (!confirmed) return;

      try {
        await deleteFile(file.id);
        closeTab(file.id);
        onFileChange();
      } catch (err: any) {
        useModalStore.getState().showAlert("Error", err.message);
      }
    },
    [onFileChange, closeTab]
  );

  const handleDeleteFolder = useCallback(
    async (folderPath: string) => {
      const matching = files.filter((f) => f.path.startsWith(`${folderPath}/`));
      const confirmed = await useModalStore
        .getState()
        .showConfirm(
          "Delete Folder",
          `Delete "${folderPath}" and its ${matching.filter((f) => !f.path.endsWith(".gitkeep")).length} file(s)?`
        );
      if (!confirmed) return;

      try {
        for (const f of matching) {
          await deleteFile(f.id);
          closeTab(f.id);
        }
        if (selectedFolder === folderPath || selectedFolder?.startsWith(`${folderPath}/`)) {
          setSelectedFolder(null);
        }
        onFileChange();
      } catch (err: any) {
        useModalStore.getState().showAlert("Error", err.message);
      }
    },
    [files, closeTab, onFileChange, selectedFolder]
  );

  const treeNodes = useMemo(() => buildFileTree(files), [files]);

  // Clear stale selectedFolder if that folder was removed by another user
  useEffect(() => {
    if (!selectedFolder) return;
    const stillExists = files.some((f) => f.path.startsWith(`${selectedFolder}/`));
    if (!stillExists) setSelectedFolder(null);
  }, [files, selectedFolder]);

  return (
    <div
      className="relative h-full"
      onClick={() => setSelectedFolder(null)}
      onContextMenu={(e) => handleContextMenu(e, null, null)}
    >
      <div className="flex h-10 items-center justify-between px-3.5" onClick={(e) => e.stopPropagation()}>
        <span className="truncate text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          Files
        </span>
        {canEdit && (
          <div className="flex items-center gap-0.5">
            {roomCode && (
              <button
                type="button"
                onClick={() => setShowGitHub(true)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                title="GitHub Import / Push"
              >
                <GitBranch size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCreateFolder()}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title={selectedFolder ? `New Folder in ${selectedFolder}/` : "New Folder"}
            >
              <FolderPlus size={14} />
            </button>
            <button
              type="button"
              onClick={() => handleCreateFile()}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title={selectedFolder ? `New File in ${selectedFolder}/` : "New File"}
            >
              <FilePlus size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="mt-0.5 pb-20">
        {treeNodes.map((node) => (
          <TreeRow
            key={node.path}
            node={node}
            depth={0}
            canEdit={canEdit}
            expandedFolders={expandedFolders}
            selectedFolder={selectedFolder}
            onSelectFolder={setSelectedFolder}
            toggleFolder={toggleFolder}
            activeTabId={activeTabId}
            openTab={openTab}
            onCreateFile={handleCreateFile}
            onCreateFolder={handleCreateFolder}
            onContextMenu={handleContextMenu}
          />
        ))}
        {treeNodes.length === 0 && (
          <div className="flex flex-col items-center justify-center px-4 py-6 text-center">
            <span className="mb-1 text-[13px] font-semibold text-foreground">No Files Created</span>
            <p className="mb-3 text-xs text-muted-foreground">Create a file or import a GitHub repo.</p>
            {canEdit && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCreateFile("")}
                  className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition hover:opacity-90"
                >
                  New File
                </button>
                {roomCode && (
                  <button
                    type="button"
                    onClick={() => setShowGitHub(true)}
                    className="rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-muted"
                  >
                    Import GitHub
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {roomCode && (
        <GitHubModal
          isOpen={showGitHub}
          roomCode={roomCode}
          onClose={() => setShowGitHub(false)}
          onImported={onFileChange}
        />
      )}

      {mounted && contextMenu && (
        <ContextMenuPortal
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onCreateFile={handleCreateFile}
          onCreateFolder={handleCreateFolder}
          onRename={handleRename}
          onDelete={handleDelete}
          onDeleteFolder={handleDeleteFolder}
        />
      )}
    </div>
  );
}
