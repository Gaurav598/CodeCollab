"use client";

import { useEffect, useRef, useState } from "react";
import { getRoomFiles, FileEntry, createFile } from "@/services/workspaceService";
import { FileTree } from "./FileTree";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { Settings } from "lucide-react";
import { stompService } from "@/services/stompClient";
import { RoomSettings } from "./RoomSettings";

export function Sidebar({
  roomCode,
  roomId,
  userRole,
  onFilesLoaded,
}: {
  roomCode: string;
  roomId: string;
  userRole: string;
  onFilesLoaded?: (files: FileEntry[]) => void;
}) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  // Track whether initial load is done so STOMP re-fetches don't fight the first load
  const initialLoadDone = useRef(false);

  useEffect(() => {
    initialLoadDone.current = false;
    fetchFiles();
  }, [roomCode]);

  // Subscribe to workspace events so all users get real-time file list updates
  useEffect(() => {
    if (!roomId) return;

    const destination = `/topic/room.${roomId}.workspace`;

    const callback = (msg: any) => {
      try {
        const body = JSON.parse(msg.body);
        if (body.event === "file.changed") {
          // Only refresh after initial load to avoid redundant calls
          if (initialLoadDone.current) {
            fetchFiles();
          }
        }
      } catch (e) {
        console.error("[Sidebar] Failed to parse STOMP message", e);
      }
    };

    stompService.subscribe(destination, callback);

    return () => {
      stompService.unsubscribe(destination, callback);
    };
  }, [roomId]);

  async function fetchFiles() {
    try {
      const data = await getRoomFiles(roomCode);
      setFiles(data);
      const filesById = new Map(data.map(file => [file.id, file]));
      const workspace = useWorkspaceStore.getState();
      workspace.openTabs.forEach(tab => {
        const latest = filesById.get(tab.id);
        if (!latest) {
          workspace.closeTab(tab.id);
        } else {
          if (latest.path !== tab.path) workspace.updateTabPath(tab.id, latest.path);
          if (latest.language !== tab.language) workspace.updateTabLanguage(tab.id, latest.language);
        }
      });
      onFilesLoaded?.(data);
    } catch (err) {
      console.error("[Sidebar] fetchFiles error:", err);
    } finally {
      setLoading(false);
      initialLoadDone.current = true;
    }
  }

  return (
    <>
      <div className="flex h-full w-full min-w-0 flex-col border-r border-border bg-surface">
        <div className="flex h-11 w-full shrink-0 items-center gap-2.5 border-b border-border px-3.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M16 18l6-6-6-6" />
              <path d="M8 6l-6 6 6 6" />
              <path d="M14 4l-4 16" />
            </svg>
          </div>
          <h2 className="truncate text-sm font-semibold tracking-tight text-foreground">
            CodeCollab
          </h2>
        </div>

        <RoomSettings roomCode={roomCode} roomId={roomId} userRole={userRole} />

        <div className="flex-1 overflow-y-auto py-2">
          {loading ? (
            <div className="px-4 py-2 text-sm text-muted-foreground">Loading...</div>
          ) : (
            <FileTree
              roomId={roomId}
              files={files}
              userRole={userRole}
              onFileChange={fetchFiles}
            />
          )}
        </div>
      </div>
    </>
  );
}
