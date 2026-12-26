"use client";

import { useEffect, useState } from "react";
import { RoomMember, getRoomMembers, approveMember, patchMember, removeMember } from "@/services/workspaceService";
import { Trash2, ChevronRight, Users, Copy, Check, Code2, Link as LinkIcon, ChevronDown } from "lucide-react";
import { useModalStore } from "@/store/modalStore";
import { useToastStore } from "@/store/toastStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { motion, AnimatePresence } from "framer-motion";
import { stompService } from "@/services/stompClient";

function getInitials(username: string): string {
  const clean = (username || "?").trim();
  const digitMatch = clean.match(/(\d+)$/);
  if (digitMatch && clean.length >= 2) {
    return `${clean[0]}${digitMatch[1].slice(-1)}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function RoomSettings({ roomCode, roomId, userRole }: { roomCode: string; roomId?: string; userRole: string }) {
  const [members, setMembers] = useState<RoomMember[]>([]);
  const setWorkspaceMembers = useWorkspaceStore((state) => state.setRoomMembers);
  const [loading, setLoading] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [roomUrl, setRoomUrl] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const { success, error: showError } = useToastStore();

  useEffect(() => {
    if (typeof window !== "undefined") {
      setRoomUrl(`${window.location.origin}/room/${roomCode}`);
    }
    void fetchMembers();
  }, [roomCode]);

  useEffect(() => {
    setWorkspaceMembers(members);
  }, [members, setWorkspaceMembers]);

  useEffect(() => {
    if (!roomId) return;
    const dest = `/topic/room.${roomId}.workspace`;
    const callback = (msg: any) => {
      try {
        const body = JSON.parse(msg.body);
        if (body.event === "MEMBERSHIP_UPDATED" || body.event === "MEMBER_REMOVED") {
          if (body.event === "MEMBERSHIP_UPDATED" && body.membershipStatus !== "REMOVED") {
            let shouldRefetch = false;
            setMembers((prev) => {
              const exists = prev.find((m) => m.userId === body.userId);
              if (exists) {
                return prev.map((m) => (m.userId === body.userId ? { ...m, role: body.role } : m));
              }
              shouldRefetch = true;
              return prev;
            });
            if (shouldRefetch) {
              void fetchMembers();
            }
          } else if (
            body.event === "MEMBER_REMOVED" ||
            (body.event === "MEMBERSHIP_UPDATED" && body.membershipStatus === "REMOVED")
          ) {
            setMembers((prev) => prev.filter((m) => m.userId !== body.userId));
          }
        }
      } catch (e) {
        console.error("Failed to parse STOMP message in RoomSettings", e);
      }
    };

    stompService.subscribe(dest, callback);
    return () => stompService.unsubscribe(dest, callback);
  }, [roomId]);

  async function fetchMembers() {
    try {
      const data = await getRoomMembers(roomCode);
      setMembers(data);
    } catch (error) {
      console.error("Failed to fetch members", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove(targetUserId: string, role: "editor" | "viewer") {
    try {
      await approveMember(roomCode, targetUserId, role);
      await fetchMembers();
    } catch (err: any) {
      useModalStore.getState().showAlert("Error", err.message || "Failed to approve member");
    }
  }

  async function handleUpdateRole(targetUserId: string, role: string) {
    try {
      await patchMember(roomCode, targetUserId, role);
      await fetchMembers();
    } catch (err: any) {
      useModalStore.getState().showAlert("Error", err.message || "Failed to update role");
    }
  }

  async function handleRemove(targetUserId: string, username: string) {
    const confirmed = await useModalStore
      .getState()
      .showConfirm("Remove Member", `Remove ${username} from this room?`);
    if (confirmed) {
      try {
        await removeMember(roomCode, targetUserId);
        await fetchMembers();
      } catch (err: any) {
        useModalStore.getState().showAlert("Error", err.message || "Failed to remove member");
      }
    }
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
      success("Invite code copied");
    } catch {
      showError("Failed to copy invite code");
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(roomUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1500);
      success("Room link copied");
    } catch {
      showError("Failed to copy room link");
    }
  };

  const displayUrl = roomUrl.replace(/^https?:\/\//, "");

  return (
    <div className="flex shrink-0 flex-col border-b border-border bg-surface">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="group flex h-10 min-w-0 cursor-pointer items-center justify-between gap-2 px-3.5 transition-colors hover:bg-muted/50 focus:bg-muted/50 focus:outline-none"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <motion.div
            initial={false}
            animate={{ rotate: isExpanded ? 90 : 0 }}
            transition={{ duration: 0.18 }}
            className="shrink-0 text-muted-foreground group-hover:text-foreground"
          >
            <ChevronRight size={15} />
          </motion.div>
          <span className="truncate whitespace-nowrap text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground transition-colors group-hover:text-foreground">
            Room Settings
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
          <Users size={12} />
          {loading ? "-" : members.length}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="flex max-h-[60vh] flex-col overflow-hidden"
          >
            <div className="flex min-h-0 flex-1 flex-col space-y-4 px-3.5 pb-4 pt-1.5">
              {/* Invite Code */}
              <div className="min-w-0 shrink-0">
                <h3 className="mb-1.5 px-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Invite Code
                </h3>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  title="Copy invite code"
                  className="group flex h-9 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 transition-colors hover:border-primary/50 hover:bg-muted/60 focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Code2 size={14} className="shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                    <span className="truncate font-mono text-[13px] font-semibold tracking-wider text-foreground">
                      {roomCode}
                    </span>
                  </div>
                  {copiedCode ? (
                    <Check size={14} className="shrink-0 text-success" />
                  ) : (
                    <Copy size={14} className="shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                  )}
                </button>
              </div>

              {/* Room Link */}
              <div className="min-w-0 shrink-0">
                <h3 className="mb-1.5 px-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Room Link
                </h3>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  title={roomUrl || "Copy room link"}
                  className="group flex h-9 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 transition-colors hover:border-primary/50 hover:bg-muted/60 focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <LinkIcon size={14} className="shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                    <span className="truncate text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                      {displayUrl || "Loading…"}
                    </span>
                  </div>
                  {copiedLink ? (
                    <Check size={14} className="shrink-0 text-success" />
                  ) : (
                    <Copy size={14} className="shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                  )}
                </button>
              </div>

              {/* Team Members */}
              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <div className="mb-1.5 flex items-center justify-between px-0.5">
                  <h3 className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Team Members
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground/80">
                    {loading ? "" : members.length}
                  </span>
                </div>

                <div className="min-h-0 flex-1 divide-y divide-border/70 overflow-y-auto rounded-lg border border-border bg-card/60 scrollbar-thin">
                  {loading ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">Loading members…</div>
                  ) : (
                    members.map((m) => {
                      const canManage = userRole === "owner" && m.role !== "owner";
                      const isPending = m.role === "pending";
                      const avatarClass =
                        m.role === "owner"
                          ? "bg-primary/15 text-primary border-primary/30"
                          : isPending
                          ? "bg-warning/15 text-warning border-warning/30"
                          : "bg-muted text-foreground border-border";

                      return (
                        <div
                          key={m.userId}
                          className="flex min-w-0 flex-col gap-2 px-3 py-2.5 transition-colors hover:bg-muted/35"
                        >
                          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <span
                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${avatarClass}`}
                              >
                                {getInitials(m.username)}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground" title={m.username}>
                                {m.username}
                              </span>
                            </div>

                            {canManage && !isPending ? (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <div className="relative">
                                  <select
                                    value={m.role}
                                    onChange={(e) => handleUpdateRole(m.userId, e.target.value)}
                                    aria-label={`Change role for ${m.username}`}
                                    className="h-7 cursor-pointer appearance-none rounded-md border border-border bg-surface pl-2.5 pr-6 text-xs font-medium capitalize text-foreground outline-none transition hover:border-primary/50 focus:border-primary"
                                  >
                                    <option value="editor">Editor</option>
                                    <option value="viewer">Viewer</option>
                                  </select>
                                  <ChevronDown
                                    size={12}
                                    className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemove(m.userId, m.username)}
                                  title={`Remove ${m.username}`}
                                  aria-label={`Remove ${m.username}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${
                                  m.role === "owner"
                                    ? "border-primary/30 bg-primary/10 text-primary"
                                    : isPending
                                    ? "border-warning/30 bg-warning/10 text-warning"
                                    : "border-border bg-muted text-muted-foreground"
                                }`}
                              >
                                {m.role}
                              </span>
                            )}
                          </div>

                          {canManage && isPending && (
                            <div className="flex items-center gap-1.5 pl-9">
                              <button
                                type="button"
                                onClick={() => handleApprove(m.userId, "editor")}
                                className="h-7 flex-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground transition hover:opacity-90"
                              >
                                Editor
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApprove(m.userId, "viewer")}
                                className="h-7 flex-1 rounded-md border border-border bg-surface px-2 text-xs font-medium text-foreground transition hover:bg-muted"
                              >
                                Viewer
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemove(m.userId, m.username)}
                                title={`Reject ${m.username}`}
                                aria-label={`Reject ${m.username}`}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/15 hover:text-destructive"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
