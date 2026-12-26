import React, { useEffect } from 'react';
import * as monaco from 'monaco-editor';
import { UserAwareness } from '../../hooks/useAwareness';

interface RemoteCursorsProps {
  editor: monaco.editor.IStandaloneCodeEditor | null;
  users: UserAwareness[];
}

function sanitizeClassId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeColor(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#007AFF';
}

function escapeCssString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n\u0000]/g, ' ').slice(0, 48);
}

export function RemoteCursors({ editor, users }: RemoteCursorsProps) {
  const collectionRef = React.useRef<monaco.editor.IEditorDecorationsCollection | null>(null);
  const injectedStyleIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (collectionRef.current) {
        collectionRef.current.clear();
        collectionRef.current = null;
      }
      injectedStyleIdsRef.current.forEach((styleId) => {
        document.getElementById(styleId)?.remove();
      });
      injectedStyleIdsRef.current.clear();
    };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;

    if (!collectionRef.current) {
      collectionRef.current = editor.createDecorationsCollection([]);
    }

    let timeoutId: ReturnType<typeof setTimeout>;
    const remoteUsers = users.filter((u) => !u.isLocal);

    const updateDecorations = () => {
      const newDecorations: monaco.editor.IModelDeltaDecoration[] = [];

      remoteUsers.forEach((user) => {
        if (!user.cursor) return;
        const safeId = sanitizeClassId(user.id);
        if (!safeId) return;

        newDecorations.push({
          range: new monaco.Range(user.cursor.line, user.cursor.ch, user.cursor.line, user.cursor.ch),
          options: {
            className: `remote-cursor remote-cursor-${safeId}`,
            hoverMessage: { value: user.name },
            stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        });

        if (
          user.selection &&
          (user.selection.startLineNumber !== user.selection.endLineNumber ||
            user.selection.startColumn !== user.selection.endColumn)
        ) {
          newDecorations.push({
            range: new monaco.Range(
              user.selection.startLineNumber,
              user.selection.startColumn,
              user.selection.endLineNumber,
              user.selection.endColumn
            ),
            options: {
              className: `remote-selection remote-selection-${safeId}`,
              stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
            },
          });
        }
      });

      timeoutId = setTimeout(() => {
        if (collectionRef.current) {
          collectionRef.current.set(newDecorations);
        }
      }, 10);
    };

    updateDecorations();

    // Dynamically inject sanitized CSS rules for remote user colors
    remoteUsers.forEach((user) => {
      const safeId = sanitizeClassId(user.id);
      if (!safeId) return;
      const safeColor = sanitizeColor(user.color);
      const safeName = escapeCssString(user.name || 'Collaborator');
      const styleId = `remote-cursor-style-${safeId}`;
      let style = document.getElementById(styleId) as HTMLStyleElement | null;
      if (!style) {
        style = document.createElement('style');
        style.id = styleId;
        document.head.appendChild(style);
        injectedStyleIdsRef.current.add(styleId);
      }
      style.textContent = `
        .remote-cursor-${safeId} {
          border-left: 2px solid ${safeColor};
          position: relative;
          z-index: 10;
        }
        .remote-cursor-${safeId}::after {
          content: "${safeName}";
          position: absolute;
          top: -1.2em;
          left: 0;
          background-color: ${safeColor};
          color: #fff;
          font-size: 10px;
          padding: 2px 4px;
          border-radius: 2px;
          white-space: nowrap;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.2s;
        }
        .remote-cursor-${safeId}:hover::after {
          opacity: 1;
        }
        .remote-selection-${safeId} {
          background-color: ${safeColor}40;
        }
      `;
    });

    return () => {
      clearTimeout(timeoutId);
    };
  }, [editor, users]);

  return null;
}
