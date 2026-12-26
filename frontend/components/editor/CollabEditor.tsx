'use client';

import React, { useRef, useEffect, useCallback, useState } from 'react';
import Editor, { useMonaco } from '@monaco-editor/react';
import type * as monaco from 'monaco-editor';
import { MonacoBinding } from 'y-monaco';
import { renameFile } from '@/services/workspaceService';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { useYjsDoc } from '../../hooks/useYjsDoc';
import { useAwareness } from '../../hooks/useAwareness';
import { RemoteCursors } from './RemoteCursors';
import { PresencePanel } from './PresencePanel';
import { ExecutionPanel } from '../workspace/ExecutionPanel';
import { requestAutocomplete } from '@/services/aiService';
import { useThemeStore } from '@/store/themeStore';
import { useModalStore } from '@/store/modalStore';
import { useWebRTCStore } from '@/store/webrtcStore';
import { WorkspaceRightPanel } from '@/components/workspace/WorkspaceRightPanel';
import { SavedCodesModal } from '../workspace/SavedCodesModal';
import { CodeHistoryModal } from '../workspace/CodeHistoryModal';
import { AiDiffModal, AiDiffProposal } from '../workspace/AiDiffModal';
import { WebRTCConnectionHandler } from '../communication/WebRTCConnectionHandler';
import { useAuthStore } from '@/store/authStore';
import { useSpotlightStore } from '@/store/spotlightStore';
import { stompService } from '@/services/stompClient';
import { Radio, Eye, X } from 'lucide-react';
import { Group, Panel, Separator, usePanelRef } from 'react-resizable-panels';

interface CollabEditorProps {
  roomId: string;
  roomCode?: string;
  userRole?: string;
}

function normalizeMonacoLanguage(lang?: string): string {
  const lower = (lang || 'javascript').toLowerCase();
  return lower === 'c++' ? 'cpp' : lower;
}

export function CollabEditor({ roomId, roomCode, userRole = "editor" }: CollabEditorProps) {
  const monacoApi = useMonaco();
  const activeFileId = useWorkspaceStore(state => state.activeTabId);
  const openFiles = useWorkspaceStore(state => state.openTabs);

  const activeFile = openFiles.find(f => f.id === activeFileId);
  const theme = useThemeStore(state => state.theme);
  const updateTabLanguage = useWorkspaceStore(state => state.updateTabLanguage);

  const openFileIds = React.useMemo(() => openFiles.map(f => f.id), [openFiles]);
  const { doc, provider, connected, syncStatus } = useYjsDoc(roomId, activeFileId, openFileIds);
  const users = useAwareness(provider);
  const isRemoteScreenSharing = useWebRTCStore(state => state.isRemoteScreenSharing);
  const isLocalScreenSharing = useWebRTCStore(state => state.isScreenSharing);
  const remoteScreenStreams = useWebRTCStore(state => state.remoteScreenStreams);
  const remoteScreenShareIntents = useWebRTCStore(state => state.remoteScreenShareIntents);
  const localScreenStream = useWebRTCStore(state => state.localScreenStream);
  const isScreenSplit = isRemoteScreenSharing || isLocalScreenSharing;

  const activeSharingUserId = Object.keys(remoteScreenShareIntents).find(id => remoteScreenShareIntents[id]);
  const activeRemoteScreenStream = activeSharingUserId ? remoteScreenStreams[activeSharingUserId] : null;

  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const editorDisposablesRef = useRef<monaco.IDisposable[]>([]);
  const bindingRef = useRef<MonacoBinding | null>(null);
  const providerRef = useRef(provider);
  const autocompleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autocompleteResolveRef = useRef<(() => void) | null>(null);
  const autocompleteAbortControllerRef = useRef<AbortController | null>(null);
  const autocompleteCacheRef = useRef<Map<string, string[]>>(new Map());
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [currentModelUri, setCurrentModelUri] = useState("");
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const rightPanelRef = usePanelRef();
  const consolePanelRef = usePanelRef();
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [aiDiffProposal, setAiDiffProposal] = useState<AiDiffProposal | null>(null);
  const currentUser = useAuthStore(state => state.user);
  const openTab = useWorkspaceStore(state => state.openTab);
  const { isPresenting, presenter, followingUserId, setPresenting, setPresenter, setFollowingUserId, reset: resetSpotlight } = useSpotlightStore();
  const isPresentingRef = useRef(isPresenting);
  const activeFileRef = useRef(activeFile);
  const lastSpotlightSentRef = useRef(0);

  useEffect(() => {
    isPresentingRef.current = isPresenting;
  }, [isPresenting]);

  useEffect(() => {
    activeFileRef.current = activeFile;
  }, [activeFile]);

  const publishSpotlight = useCallback((active: boolean, lineNumber?: number, column?: number) => {
    const file = activeFileRef.current;
    const pos = editorRef.current?.getPosition();
    stompService.publish("/app/room.spotlight", {
      roomId,
      active,
      fileId: file?.id,
      filePath: file?.path,
      language: file?.language,
      lineNumber: lineNumber ?? pos?.lineNumber ?? 1,
      column: column ?? pos?.column ?? 1,
    });
  }, [roomId]);

  // Subscribe to room Spotlight events
  useEffect(() => {
    if (!roomId) return;
    const topic = `/topic/room.${roomId}.spotlight`;
    const onMessage = (msg: { body: string }) => {
      try {
        const data = JSON.parse(msg.body);
        if (!data || data.presenterId === currentUser?.id) return;
        if (!data.active) {
          const currentPresenter = useSpotlightStore.getState().presenter;
          if (currentPresenter?.presenterId === data.presenterId) {
            setPresenter(null);
          }
          return;
        }
        setPresenter({
          presenterId: data.presenterId,
          presenterName: data.presenterName || "Teammate",
          fileId: data.fileId,
          filePath: data.filePath,
          language: data.language,
          lineNumber: Number(data.lineNumber) || 1,
          column: Number(data.column) || 1,
        });
      } catch {
        // Ignore malformed spotlight payload
      }
    };
    stompService.subscribe(topic, onMessage);
    return () => {
      stompService.unsubscribe(topic, onMessage);
      if (isPresentingRef.current) {
        stompService.publish("/app/room.spotlight", { roomId, active: false });
      }
      resetSpotlight();
    };
  }, [roomId, currentUser?.id, setPresenter, resetSpotlight]);

  // Broadcast active file change immediately while presenting
  useEffect(() => {
    if (isPresenting && activeFile) {
      publishSpotlight(true);
    }
  }, [isPresenting, activeFile?.id, publishSpotlight]);

  // Follow presenter: switch tabs & reveal presenter's cursor line smoothly
  useEffect(() => {
    if (!presenter || followingUserId !== presenter.presenterId) return;
    if (presenter.fileId && presenter.filePath && activeFileId !== presenter.fileId) {
      openTab({
        id: presenter.fileId,
        path: presenter.filePath,
        language: presenter.language || "plaintext",
      });
      return;
    }
    const editor = editorRef.current;
    if (editor && presenter.lineNumber >= 1) {
      editor.revealLineInCenterIfOutsideViewport(presenter.lineNumber);
    }
  }, [presenter, followingUserId, activeFileId, openTab, currentModelUri]);

  const handleTogglePresenting = useCallback(() => {
    if (userRole === "viewer") return;
    const next = !isPresenting;
    setPresenting(next);
    publishSpotlight(next);
    setToastMessage(next ? "Spotlight started — teammates can now follow you" : "Spotlight stopped");
    setTimeout(() => setToastMessage(""), 2800);
  }, [isPresenting, publishSpotlight, setPresenting, userRole]);

  const handleToggleFollow = useCallback((targetUserId: string) => {
    setFollowingUserId(followingUserId === targetUserId ? null : targetUserId);
  }, [followingUserId, setFollowingUserId]);

  useEffect(() => {
    providerRef.current = provider;
  }, [provider]);

  const handleLanguageChange = useCallback(async (language: string) => {
    if (!activeFile) return;
    try {
      await renameFile(activeFile.id, activeFile.path, language);
      updateTabLanguage(activeFile.id, language);
    } catch (error) {
      console.warn('Failed to change language:', error);
    }
  }, [activeFile, updateTabLanguage]);

  const getCode = useCallback(() => {
    return editorRef.current?.getModel()?.getValue() || '';
  }, []);

  const getSelection = useCallback(() => {
    const editor = editorRef.current;
    const selection = editor?.getSelection();
    const model = editor?.getModel();
    if (!selection || !model) return '';
    return model.getValueInRange(selection);
  }, []);

  const applyPreview = useCallback((code: string) => {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!editor || !model || !code) return;
    const selection = editor.getSelection();
    editor.executeEdits('ai-refactor-preview', [
      {
        range: selection && !selection.isEmpty() ? selection : model.getFullModelRange(),
        text: code,
        forceMoveMarkers: true,
      },
    ]);
    editor.focus();
  }, []);

  const handleEditorBeforeMount = useCallback((m: typeof monaco) => {
    m.editor.defineTheme('collabcode-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6a737d', fontStyle: 'italic' },
        { token: 'keyword', foreground: '79b8ff' },
        { token: 'string', foreground: '85e89d' },
        { token: 'number', foreground: 'f0c674' },
        { token: 'type', foreground: '9ecbff' },
        { token: 'identifier', foreground: 'e6edf3' },
      ],
      colors: {
        'editor.background': '#0d0e10',
        'editor.foreground': '#e6edf3',
        'editorLineNumber.foreground': '#4b505a',
        'editorLineNumber.activeForeground': '#a0a6b2',
        'editor.lineHighlightBackground': '#14161a',
        'editor.selectionBackground': '#3b82f638',
        'editorCursor.foreground': '#3b82f6',
        'editorWidget.background': '#1b1c20',
        'editorWidget.border': '#27292f',
      },
    });
    m.editor.defineTheme('collabcode-light', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6e7781', fontStyle: 'italic' },
        { token: 'keyword', foreground: '0550ae' },
        { token: 'string', foreground: '116329' },
        { token: 'number', foreground: '953800' },
        { token: 'type', foreground: '2563eb' },
      ],
      colors: {
        'editor.background': '#ffffff',
        'editor.foreground': '#14181f',
        'editorLineNumber.foreground': '#9ca3af',
        'editorLineNumber.activeForeground': '#374151',
        'editor.lineHighlightBackground': '#f6f7f9',
        'editor.selectionBackground': '#2563eb24',
        'editorCursor.foreground': '#2563eb',
      },
    });
  }, []);

  const handleEditorDidMount = (editor: monaco.editor.IStandaloneCodeEditor) => {
    editorDisposablesRef.current.forEach(disposable => disposable.dispose());
    editorDisposablesRef.current = [];
    editorRef.current = editor;

    setCurrentModelUri(editor.getModel()?.uri.toString() || "");
    const modelDisposable = editor.onDidChangeModel(() => {
      setCurrentModelUri(editor.getModel()?.uri.toString() || "");
    });

    const cursorDisposable = editor.onDidChangeCursorPosition((e) => {
      if (providerRef.current) {
        providerRef.current.awareness.setLocalStateField('cursor', {
          line: e.position.lineNumber,
          ch: e.position.column
        });
      }
      if (isPresentingRef.current) {
        const now = Date.now();
        if (now - lastSpotlightSentRef.current >= 160) {
          lastSpotlightSentRef.current = now;
          publishSpotlight(true, e.position.lineNumber, e.position.column);
        }
      }
    });

    const selectionDisposable = editor.onDidChangeCursorSelection((e) => {
      if (providerRef.current) {
        providerRef.current.awareness.setLocalStateField('selection', {
          startLineNumber: e.selection.startLineNumber,
          startColumn: e.selection.startColumn,
          endLineNumber: e.selection.endLineNumber,
          endColumn: e.selection.endColumn
        });
      }
    });

    editorDisposablesRef.current = [modelDisposable, cursorDisposable, selectionDisposable];
  };

  useEffect(() => {
    return () => {
      editorDisposablesRef.current.forEach(disposable => disposable.dispose());
      editorDisposablesRef.current = [];
    };
  }, []);

  const activeFilePath = activeFile?.path;
  const activeFileLang = activeFile?.language;

  useEffect(() => {
    if (!editorRef.current || !doc || !provider || !activeFileId || !activeFilePath) return;

    // Wait until the editor has mounted the correct model for this file
    const currentModel = editorRef.current.getModel();
    if (!currentModel || (!currentModel.uri.path.endsWith(activeFileId) && !currentModel.uri.path.endsWith(activeFilePath))) {
      return;
    }

    const type = doc.getText('monaco');

    const binding = new MonacoBinding(
      type,
      currentModel,
      new Set([editorRef.current])
    );

    const originalDestroy = binding.destroy.bind(binding);
    let isDestroyed = false;
    binding.destroy = () => {
      if (isDestroyed) return;
      isDestroyed = true;
      try {
        originalDestroy();
      } catch {
        // ignore yjs internal unobserve errors
      }
    };

    bindingRef.current = binding;

    return () => {
      if (bindingRef.current) {
        try {
          bindingRef.current.destroy();
        } catch {
          // Ignore yjs 'Tried to remove event handler that doesn't exist' error
        }
        bindingRef.current = null;
      }
    };
  }, [doc, provider, activeFileId, activeFilePath, monacoApi, currentModelUri]);

  useEffect(() => {
    if (!monacoApi || !activeFileId || !activeFilePath || userRole === "viewer") return;

    const normalizedLang = normalizeMonacoLanguage(activeFileLang);
    const supported = new Set(['java', 'c', 'cpp', 'python', 'javascript', 'typescript', 'go']);
    if (!supported.has(normalizedLang)) return;

    const cancelPendingDebounce = () => {
      if (autocompleteTimerRef.current) {
        clearTimeout(autocompleteTimerRef.current);
        autocompleteTimerRef.current = null;
      }
      if (autocompleteResolveRef.current) {
        autocompleteResolveRef.current();
        autocompleteResolveRef.current = null;
      }
    };

    const disposable = monacoApi.languages.registerInlineCompletionsProvider(normalizedLang, {
      provideInlineCompletions: async (model: monaco.editor.ITextModel, position: monaco.Position) => {
        cancelPendingDebounce();
        if (autocompleteAbortControllerRef.current) {
          autocompleteAbortControllerRef.current.abort();
        }

        const textUntilCursor = model.getValueInRange({
          startLineNumber: Math.max(1, position.lineNumber - 80),
          startColumn: 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column,
        });

        const cacheKey = `${activeFileId}:${normalizedLang}:${textUntilCursor}`;
        if (autocompleteCacheRef.current.has(cacheKey)) {
          const cachedSuggestions = autocompleteCacheRef.current.get(cacheKey)!;
          return {
            items: cachedSuggestions.map((suggestion) => ({
              insertText: suggestion,
              range: new monacoApi.Range(position.lineNumber, position.column, position.lineNumber, position.column),
            })),
            dispose: () => undefined,
          };
        }

        const abortController = new AbortController();
        autocompleteAbortControllerRef.current = abortController;

        await new Promise<void>((resolve) => {
          autocompleteResolveRef.current = resolve;
          autocompleteTimerRef.current = setTimeout(() => {
            autocompleteTimerRef.current = null;
            autocompleteResolveRef.current = null;
            resolve();
          }, 350);
        });

        if (abortController.signal.aborted) {
          return { items: [], dispose: () => undefined };
        }

        try {
          const response = await requestAutocomplete({
            fileId: activeFileId,
            roomId: roomId,
            language: normalizedLang,
            path: activeFilePath,
            code: model.getValue(),
            selection: textUntilCursor,
            contextFileIds: openFiles.filter(file => file.id !== activeFileId).map(file => file.id).slice(0, 4),
          }, abortController.signal);

          if (response.suggestions.length > 0) {
            autocompleteCacheRef.current.set(cacheKey, response.suggestions);
            if (autocompleteCacheRef.current.size > 100) {
              const firstKey = autocompleteCacheRef.current.keys().next().value;
              if (firstKey) autocompleteCacheRef.current.delete(firstKey);
            }
          }

          return {
            items: response.suggestions.map((suggestion) => ({
              insertText: suggestion,
              range: new monacoApi.Range(position.lineNumber, position.column, position.lineNumber, position.column),
            })),
            dispose: () => undefined,
          };
        } catch {
          return { items: [], dispose: () => undefined };
        }
      },
      disposeInlineCompletions: () => undefined,
    });

    return () => {
      disposable.dispose();
      cancelPendingDebounce();
      if (autocompleteAbortControllerRef.current) {
        autocompleteAbortControllerRef.current.abort();
        autocompleteAbortControllerRef.current = null;
      }
    };
  }, [monacoApi, activeFileId, activeFilePath, activeFileLang, openFiles, roomId, userRole]);

  const handleDownload = useCallback(() => {
    const code = getCode();
    if (!activeFile) return;

    let filename = activeFile.path.split('/').pop() || 'code';

    const extMap: Record<string, string> = {
      cpp: '.cpp',
      c: '.c',
      java: '.java',
      javascript: '.js',
      typescript: '.ts',
      python: '.py',
      go: '.go'
    };

    const ext = activeFile.language ? extMap[activeFile.language] : '';
    if (ext && !filename.toLowerCase().endsWith(ext)) {
      filename += ext;
    }

    const blob = new Blob([code], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [getCode, activeFile]);

  const [showSavedCodes, setShowSavedCodes] = useState(false);

  const handleExplicitSave = useCallback(async (isViewSavedCodes: boolean = false) => {
    if (isViewSavedCodes) {
      setShowSavedCodes(true);
      return;
    }

    if (!activeFile) return;
    const code = getCode();
    try {
      setIsSaving(true);
      // Collaborative durability is handled centrally by the sync service. This
      // action creates an explicit personal checkpoint without racing CRDT state.
      const { saveExplicitCode } = await import('@/services/workspaceService');
      await saveExplicitCode(roomCode || roomId, activeFile.path, activeFile.language, code);

      setToastMessage("Checkpoint saved");
      setTimeout(() => setToastMessage(""), 3000);
    } catch {
      setToastMessage("Failed to save code");
      setTimeout(() => setToastMessage(""), 3000);
    } finally {
      setIsSaving(false);
    }
  }, [activeFile, getCode, roomCode, roomId]);

  const replaceDocumentViaCrdt = useCallback((nextCode: string, successMessage: string) => {
    if (userRole === "viewer") {
      setToastMessage("Failed: Viewers cannot modify a shared file");
      setTimeout(() => setToastMessage(""), 3000);
      return;
    }
    if (doc && provider) {
      const type = doc.getText('monaco');
      doc.transact(() => {
        type.delete(0, type.length);
        type.insert(0, nextCode);
      });
      setToastMessage(successMessage);
      setTimeout(() => setToastMessage(""), 3000);
    } else if (editorRef.current?.getModel()) {
      editorRef.current.getModel()!.setValue(nextCode);
      setToastMessage(successMessage);
      setTimeout(() => setToastMessage(""), 3000);
    }
  }, [doc, provider, userRole]);

  const handleRestoreSavedCode = useCallback((savedCode: any) => {
    setShowSavedCodes(false);
    replaceDocumentViaCrdt(savedCode.code, "Code restored successfully!");
  }, [replaceDocumentViaCrdt]);

  const handleRestoreHistorySnapshot = useCallback((code: string, label: string) => {
    setShowHistory(false);
    replaceDocumentViaCrdt(code, `Restored snapshot: ${label}`);
  }, [replaceDocumentViaCrdt]);

  const handleAcceptAiDiff = useCallback((proposedCode: string) => {
    setAiDiffProposal(null);
    replaceDocumentViaCrdt(proposedCode, "AI diff applied & synced!");
  }, [replaceDocumentViaCrdt]);

  useEffect(() => {
    const handleOpenSavedCodes = () => setShowSavedCodes(true);
    const handleOpenHistory = () => setShowHistory(true);
    const handleToggleSpotlightEvent = () => handleTogglePresenting();
    const handleRightPanelTab = () => {
      rightPanelRef.current?.expand();
    };
    window.addEventListener("collabcode:download-active-file", handleDownload);
    window.addEventListener("collabcode:open-saved-codes", handleOpenSavedCodes);
    window.addEventListener("collabcode:open-history", handleOpenHistory);
    window.addEventListener("collabcode:toggle-spotlight", handleToggleSpotlightEvent);
    window.addEventListener("collabcode:right-panel-tab", handleRightPanelTab);
    return () => {
      window.removeEventListener("collabcode:download-active-file", handleDownload);
      window.removeEventListener("collabcode:open-saved-codes", handleOpenSavedCodes);
      window.removeEventListener("collabcode:open-history", handleOpenHistory);
      window.removeEventListener("collabcode:toggle-spotlight", handleToggleSpotlightEvent);
      window.removeEventListener("collabcode:right-panel-tab", handleRightPanelTab);
    };
  }, [handleDownload, handleTogglePresenting, rightPanelRef]);

  return (
    <div className="flex min-h-0 flex-1 bg-background relative">
      {toastMessage && (
        <div className={`absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg shadow-elevated backdrop-blur-sm transition-all duration-200 text-xs font-medium ${toastMessage.includes("Failed") ? "bg-destructive/15 text-destructive border border-destructive/25" : "bg-success/15 text-success border border-success/25"}`}>
          {toastMessage}
        </div>
      )}

      <WebRTCConnectionHandler roomId={roomId} userRole={userRole} />

      <SavedCodesModal
        isOpen={showSavedCodes}
        onClose={() => setShowSavedCodes(false)}
        onRestore={handleRestoreSavedCode}
      />

      {activeFile && (
        <CodeHistoryModal
          isOpen={showHistory}
          fileId={activeFile.id}
          filePath={activeFile.path}
          language={activeFile.language}
          currentCode={getCode()}
          readOnly={userRole === "viewer"}
          onClose={() => setShowHistory(false)}
          onRestore={handleRestoreHistorySnapshot}
        />
      )}

      <AiDiffModal
        proposal={aiDiffProposal}
        readOnly={userRole === "viewer"}
        onAccept={handleAcceptAiDiff}
        onReject={() => setAiDiffProposal(null)}
      />

      <Group orientation="horizontal" className="h-full min-h-0 flex-1" id="editor-right-layout">
      <Panel id="editor-center-panel" minSize="320px">
      <div className="flex h-full min-w-0 flex-col">
        {!activeFile ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-background p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground font-mono text-sm">
              {"</>"}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Select a file to start editing</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Pick a file from the explorer or press{" "}
                <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-foreground">⌘K</kbd>{" "}
                to jump quickly.
              </p>
            </div>
          </div>
        ) : (
          <>
            <PresencePanel 
              users={users} 
              activeFile={activeFile}
              userRole={userRole}
              onLanguageChange={handleLanguageChange} 
              onSave={handleExplicitSave}
              onOpenHistory={() => setShowHistory(true)}
              isSaving={isSaving}
              syncStatus={syncStatus}
              isRightPanelOpen={isRightPanelOpen}
              onToggleRightPanel={() => {
                if (isRightPanelOpen) {
                  rightPanelRef.current?.collapse();
                } else {
                  rightPanelRef.current?.expand();
                }
              }}
              isPresenting={isPresenting}
              onTogglePresenting={handleTogglePresenting}
              presenterId={presenter?.presenterId ?? null}
              followingUserId={followingUserId}
              onToggleFollowUser={handleToggleFollow}
            />

            {presenter && presenter.presenterId !== currentUser?.id && (
              <div className="flex h-8 shrink-0 items-center justify-between border-b border-primary/20 bg-primary/8 px-3 text-xs">
                <div className="flex min-w-0 items-center gap-2 text-foreground">
                  <Radio size={12} className="shrink-0 animate-pulse text-primary" />
                  <span className="truncate">
                    <span className="font-semibold">{presenter.presenterName}</span> is presenting
                    {presenter.filePath ? (
                      <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                        {presenter.filePath}:{presenter.lineNumber}
                      </span>
                    ) : null}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleFollow(presenter.presenterId)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-medium transition ${
                    followingUserId === presenter.presenterId
                      ? "bg-primary text-primary-foreground hover:opacity-90"
                      : "border border-primary/40 bg-background/80 text-primary hover:bg-primary hover:text-primary-foreground"
                  }`}
                >
                  {followingUserId === presenter.presenterId ? (
                    <>
                      <X size={11} />
                      Following · Stop
                    </>
                  ) : (
                    <>
                      <Eye size={11} />
                      Follow
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Vertically resizable Editor + Console split */}
            <Group orientation="vertical" className="min-h-0 flex-1" id="editor-console-layout">
              <Panel id="editor-pane" minSize="120px">
              <div className={`flex h-full min-h-0 ${isScreenSplit ? 'flex-row' : 'flex-col'}`}>
                {/* Code Editor */}
                <div className={`relative flex flex-col ${isScreenSplit ? 'w-[60%] border-r border-border' : 'flex-1'} min-h-0 transition-all duration-300`}>
                  <div className="relative flex-1 min-h-0">
                    <Editor
                      beforeMount={handleEditorBeforeMount}
                      theme={theme === 'dark' ? 'collabcode-dark' : 'collabcode-light'}
                      language={normalizeMonacoLanguage(activeFile.language)}
                      path={activeFile.path}
                      onMount={handleEditorDidMount}
                      options={{
                        minimap: { enabled: !isScreenSplit },
                        fontSize: 14,
                        lineHeight: 22,
                        fontFamily: "'JetBrains Mono', 'Fira Code', 'Menlo', 'Monaco', 'Courier New', monospace",
                        cursorBlinking: "smooth",
                        cursorStyle: "line",
                        renderLineHighlight: "all",
                        bracketPairColorization: { enabled: true },
                        wordWrap: 'on',
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        inlineSuggest: { enabled: userRole !== "viewer" },
                        padding: { top: 16, bottom: 16 },
                        readOnly: userRole === "viewer",
                        readOnlyMessage: {
                          value: "View-only access — ask the room owner to make you an Editor."
                        }
                      }}
                    />
                    <RemoteCursors editor={editorRef.current} users={users} />
                  </div>
                </div>

                {/* Shared Screen Panel */}
                {isScreenSplit && (
                  <div className="relative flex w-[40%] flex-col bg-background min-h-0 transition-all duration-300">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted shrink-0">
                      <span className="text-xs font-medium text-foreground truncate">
                        {isLocalScreenSharing ? '🖥️ You are sharing' : '🖥️ Screen Share'}
                      </span>
                      {isRemoteScreenSharing && (
                        <span className="text-xs text-muted-foreground truncate">Participant is sharing</span>
                      )}
                    </div>
                    <div className="flex-1 flex min-h-0 min-w-0 items-center justify-center p-3 bg-muted/20 overflow-hidden relative">
                      {isLocalScreenSharing && localScreenStream ? (
                        <div className="w-full h-full relative flex flex-col items-center justify-center min-h-0">
                          <video 
                            ref={(el) => { if (el && el.srcObject !== localScreenStream) el.srcObject = localScreenStream; }}
                            autoPlay
                            playsInline
                            muted
                            className="max-w-full max-h-full object-contain rounded-md shadow-xl border border-border bg-black"
                          />
                          <div className="absolute bottom-4 bg-background/80 backdrop-blur-md px-4 py-2 rounded-full shadow-lg border border-border flex items-center gap-2">
                             <span className="w-2 h-2 rounded-full bg-destructive animate-pulse shrink-0"></span>
                             <span className="text-xs font-medium whitespace-nowrap">Your screen is visible</span>
                          </div>
                        </div>
                      ) : activeRemoteScreenStream ? (
                        <div className="w-full h-full relative flex flex-col items-center justify-center min-h-0">
                          <video
                            autoPlay
                            playsInline
                            ref={el => { if (el && el.srcObject !== activeRemoteScreenStream) el.srcObject = activeRemoteScreenStream; }}
                            className="max-w-full max-h-full rounded-lg shadow-xl object-contain bg-black border border-border"
                          />
                        </div>
                      ) : (
                        <div className="text-muted-foreground text-sm text-center">
                          <p className="font-semibold text-foreground">Your screen is visible to others.</p>
                          <p className="text-xs mt-1">Stop sharing to return to full editor.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              </Panel>

              <Separator className="group relative h-px bg-border hover:bg-primary focus-visible:bg-primary focus-visible:outline-none transition-colors cursor-row-resize">
                <span className="absolute inset-x-0 -top-1.5 -bottom-1.5" />
              </Separator>

              <Panel
                id="console-pane"
                panelRef={consolePanelRef}
                defaultSize="240px"
                minSize="36px"
                maxSize="70%"
                collapsedSize="36px"
                collapsible
                groupResizeBehavior="preserve-pixel-size"
                onResize={({ inPixels }) => setConsoleCollapsed(inPixels <= 44)}
              >
                <ExecutionPanel
                  fileId={activeFile.id}
                  language={activeFile.language}
                  getCode={getCode}
                  disabled={!connected}
                  readOnly={userRole === "viewer"}
                  collapsed={consoleCollapsed}
                  onToggleCollapse={() => {
                    if (consoleCollapsed) {
                      consolePanelRef.current?.expand();
                    } else {
                      consolePanelRef.current?.collapse();
                    }
                  }}
                  onEnsureExpanded={() => {
                    if (consoleCollapsed) {
                      consolePanelRef.current?.expand();
                    }
                  }}
                />
              </Panel>
            </Group>
          </>
        )}
      </div>
      </Panel>

      <Separator className="group relative w-px bg-border hover:bg-primary focus-visible:bg-primary focus-visible:outline-none transition-colors cursor-col-resize">
        <span className="absolute inset-y-0 -left-1.5 -right-1.5" />
      </Separator>

      <Panel
        id="workspace-right-panel"
        panelRef={rightPanelRef}
        defaultSize="320px"
        minSize="260px"
        maxSize="540px"
        collapsedSize="0px"
        collapsible
        groupResizeBehavior="preserve-pixel-size"
        onResize={({ inPixels }) => setIsRightPanelOpen(inPixels >= 1)}
      >
        <WorkspaceRightPanel
          roomId={roomId}
          userRole={userRole}
          users={users}
          activeFile={activeFile}
          openFiles={openFiles}
          getCode={getCode}
          getSelection={getSelection}
          applyPreview={applyPreview}
          onOpenDiffPreview={setAiDiffProposal}
        />
      </Panel>
      </Group>
    </div>
  );
}
