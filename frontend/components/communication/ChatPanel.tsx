"use client";

import React, { useState, useEffect, useRef } from "react";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { Send, X, MessageSquare, Trash2 } from "lucide-react";

interface ChatPanelProps {
  roomId: string;
  userRole?: string;
  onClose?: () => void;
}

export function ChatPanel({ roomId, userRole, onClose }: ChatPanelProps) {
  const { messagesByRoom, sendMessage, deleteMessage } = useChatStore();
  const currentUser = useAuthStore((state) => state.user);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const messages = messagesByRoom[roomId] || [];

  useEffect(() => {
    void useChatStore.getState().fetchHistory(roomId);
  }, [roomId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    sendMessage(roomId, trimmed);
    setInputValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-background text-foreground">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border/70 bg-surface px-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <MessageSquare size={13} className="text-primary" />
          Room Chat
        </span>
        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
          {messages.length}
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3 scrollbar-thin">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center text-muted-foreground">
            <MessageSquare className="mb-2 opacity-25" size={26} />
            <p className="text-xs font-semibold text-foreground">No messages yet</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Use <span className="font-mono text-primary">@username</span> to notify teammates.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === currentUser?.id;
            const hasMention = currentUser?.username ? msg.message.includes(`@${currentUser.username}`) : false;

            return (
              <div key={msg.id} className={`group flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                <div className="mb-1 flex items-center gap-1.5 px-0.5">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {isMe ? "You" : msg.senderName}
                  </span>
                  <span className="text-[10px] tabular-nums text-muted-foreground/60">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  {userRole === "owner" && !msg.deleted && (
                    <button
                      type="button"
                      onClick={() => deleteMessage(roomId, msg.id)}
                      className="text-muted-foreground opacity-0 transition hover:text-destructive group-hover:opacity-100"
                      title="Delete message"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
                <div
                  className={`max-w-[92%] break-words whitespace-pre-wrap rounded-xl px-3 py-2 text-[12.5px] leading-relaxed ${
                    msg.deleted
                      ? "border border-border/60 bg-muted/50 italic text-muted-foreground"
                      : isMe
                      ? "bg-primary text-primary-foreground"
                      : hasMention
                      ? "border border-warning/40 bg-warning/15 text-foreground"
                      : "border border-border bg-card text-foreground"
                  }`}
                >
                  {msg.deleted
                    ? msg.message
                    : msg.message.split(/(```[\s\S]*?```)/g).map((part, index) => {
                        if (part.startsWith("```") && part.endsWith("```")) {
                          const match = part.match(/```(\w*)\n?([\s\S]*?)```/);
                          if (match) {
                            const [, lang, code] = match;
                            return (
                              <div
                                key={index}
                                className="my-1.5 overflow-hidden rounded-lg border border-white/10 bg-[#0d0e12] text-left"
                              >
                                {lang && (
                                  <div className="border-b border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                                    {lang}
                                  </div>
                                )}
                                <pre className="overflow-x-auto p-2.5 font-mono text-[11px] text-zinc-200">
                                  <code>{code}</code>
                                </pre>
                              </div>
                            );
                          }
                        }
                        return <span key={index}>{part}</span>;
                      })}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className="flex items-end gap-2 border-t border-border bg-surface p-2.5">
        <textarea
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message room… (Enter to send)"
          rows={1}
          className="min-h-[34px] max-h-[110px] flex-1 resize-none rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-ring/20 scrollbar-thin"
        />
        <button
          type="submit"
          disabled={!inputValue.trim()}
          aria-label="Send message"
          className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
}
