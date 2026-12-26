"use client";

import { useEffect, useState } from "react";
import { RoomMember, getRoomMembers, approveMember, patchMember, removeMember } from "@/services/workspaceService";
import { Trash2, ChevronRight, Users, Copy, Check, Code2, Link as LinkIcon } from "lucide-react";
import { useModalStore } from "@/store/modalStore";
import { useToastStore } from "@/store/toastStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { motion, AnimatePresence } from "framer-motion";
import { stompService } from "@/services/stompClient";

export function RoomSettings({ roomCode, roomId, userRole }: { roomCode: string, roomId?: string, userRole: string }) {
  const [members, setMembers] = useState<RoomMember[]>([]);
  const setWorkspaceMembers = useWorkspaceStore(state => state.setRoomMembers);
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
    fetchMembers();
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
           // We can optimistically update the state or just fetch.
           if (body.event === "MEMBERSHIP_UPDATED" && body.membershipStatus !== "REMOVED") {
               let shouldRefetch = false;
               setMembers(prev => {
                   const exists = prev.find(m => m.userId === body.userId);
                   if (exists) {
                       return prev.map(m => m.userId === body.userId ? { ...m, role: body.role } : m);
                   }
                   shouldRefetch = true;
                   return prev;
               });
               if (shouldRefetch) {
                   void fetchMembers();
               }
           } else if (body.event === "MEMBER_REMOVED" || (body.event === "MEMBERSHIP_UPDATED" && body.membershipStatus === "REMOVED")) {
               setMembers(prev => prev.filter(m => m.userId !== body.userId));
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

  async function handleRemove(targetUserId: string) {
    const confirmed = await useModalStore.getState().showConfirm("Remove Member", "Are you sure you want to remove this member?");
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
    <div className="flex flex-col border-b border-border bg-surface shrink-0">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex h-10 min-w-0 items-center justify-between gap-2 px-3 hover:bg-muted/50 transition-colors group cursor-pointer focus:outline-none focus:bg-muted/50"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <motion.div
            initial={false}
            animate={{ rotate: isExpanded ? 90 : 0 }}
            transition={{ duration: 0.18 }}
            className="shrink-0 text-muted-foreground group-hover:text-foreground"
          >
            <ChevronRight size={14} />
          </motion.div>
          <span className="truncate whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground group-hover:text-foreground transition-colors">
            Room Settings
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
          <Users size={11} />
          {loading ? "-" : members.length}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden flex flex-col max-h-[50vh]"
          >
            <div className="px-3 pb-3 pt-1 space-y-3 flex flex-col flex-1 min-h-0">

              {/* Invite Code */}
              <div className="shrink-0 min-w-0">
                <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.08em] mb-1.5 px-0.5">
                  Invite Code
                </h3>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  title="Copy invite code"
                  className="w-full min-w-0 group flex items-center justify-between gap-2 bg-card border border-border hover:border-primary/50 hover:bg-muted/60 rounded-md px-2.5 py-2 transition-colors focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <Code2 size={13} className="shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                    <span className="truncate font-mono text-xs font-semibold tracking-wider text-foreground">
                      {roomCode}
                    </span>
                  </div>
                  {copiedCode ? (
                    <Check size={13} className="shrink-0 text-success" />
                  ) : (
                    <Copy size={13} className="shrink-0 text-muted-foreground/75 group-hover:text-primary transition-colors" />
                  )}
                </button>
              </div>

              {/* Room Link */}
              <div className="shrink-0 min-w-0">
                <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.08em] mb-1.5 px-0.5">
                  Room Link
                </h3>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  title={roomUrl || "Copy room link"}
                  className="w-full min-w-0 group flex items-center justify-between gap-2 bg-card border border-border hover:border-primary/50 hover:bg-muted/60 rounded-md px-2.5 py-2 transition-colors focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <LinkIcon size={13} className="shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                    <span className="truncate text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                      {displayUrl || "Loading..."}
                    </span>
                  </div>
                  {copiedLink ? (
                    <Check size={13} className="shrink-0 text-success" />
                  ) : (
                    <Copy size={13} className="shrink-0 text-muted-foreground/75 group-hover:text-primary transition-colors" />
                  )}
                </button>
              </div>

              {/* Team Members */}
              <div className="flex flex-col flex-1 min-h-0 min-w-0 border border-border rounded-md bg-background/50 overflow-hidden">
                <div className="px-2.5 py-1.5 border-b border-border bg-muted/30 shrink-0">
                  <h3 className="truncate text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">
                    Team Members
                  </h3>
                </div>

                <div className="flex-1 overflow-y-auto p-1.5 space-y-1 scrollbar-thin">
                  {loading ? (
                    <div className="p-2 text-xs text-muted-foreground text-center">Loading...</div>
                  ) : (
                    members.map(m => (
                      <div key={m.userId} className="flex flex-col p-2 bg-card/60 hover:bg-muted/40 rounded border border-transparent hover:border-border transition-colors min-w-0">
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <span className="min-w-0 flex-1 font-medium text-xs text-foreground truncate">{m.username}</span>

                          {/* Role Badge or Dropdown */}
                          {userRole === "owner" && m.role !== "owner" && m.role !== "pending" ? (
                            <select
                              value={m.role}
                              onChange={(e) => handleUpdateRole(m.userId, e.target.value)}
                              className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 bg-muted text-foreground rounded capitalize outline-none cursor-pointer border border-border hover:border-primary/40 transition-colors"
                            >
                              <option value="editor">Editor</option>
                              <option value="viewer">Viewer</option>
                            </select>
                          ) : (
                            <span className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded capitalize ${
                              m.role === 'owner' ? 'bg-primary/15 text-primary' :
                              m.role === 'pending' ? 'bg-warning/15 text-warning' :
                              m.role === 'editor' ? 'bg-accent/15 text-accent' :
                              'bg-muted text-muted-foreground'
                            }`}>
                              {m.role}
                            </span>
                          )}
                        </div>
                        
                        {/* Pending Actions */}
                        {userRole === "owner" && m.role === "pending" && (
                          <div className="flex items-center gap-1 mt-1">
                            <button 
                              onClick={() => handleApprove(m.userId, "editor")}
                              className="flex-1 text-[9px] font-bold px-1 py-1 bg-primary text-primary-foreground rounded hover:opacity-90 transition-opacity"
                            >
                              Approve Editor
                            </button>
                            <button 
                              onClick={() => handleApprove(m.userId, "viewer")}
                              className="flex-1 text-[9px] font-bold px-1 py-1 bg-secondary text-secondary-foreground border border-border rounded hover:bg-muted transition-colors"
                            >
                              Approve Viewer
                            </button>
                          </div>
                        )}
                        
                        {/* Remove Member */}
                        {userRole === "owner" && m.role !== "owner" && (
                          <button 
                            onClick={() => handleRemove(m.userId)}
                            className="flex items-center justify-center gap-1 mt-1.5 text-[9px] font-bold text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded py-1 transition-colors"
                          >
                            <Trash2 size={10} />
                            {m.role === 'pending' ? 'Reject' : 'Remove Member'}
                          </button>
                        )}
                      </div>
                    ))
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
