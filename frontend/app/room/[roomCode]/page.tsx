"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Sidebar } from "@/components/workspace/Sidebar";
import { Tabs } from "@/components/workspace/Tabs";
import { LayoutDashboard, Code2, LogOut, Trash2, PanelLeftClose, PanelLeftOpen, Search, Lock, AlertTriangle, ArrowLeft } from "lucide-react";
import { NotificationBell } from "@/components/communication/NotificationBell";
import { Group, Panel, Separator, usePanelRef } from "react-resizable-panels";
import dynamic from "next/dynamic";

const CollabEditor = dynamic(
  () => import("@/components/editor/CollabEditor").then((m) => m.CollabEditor),
  { ssr: false }
);
import { CommandPalette } from "@/components/workspace/CommandPalette";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { getRoom, joinRoom, FileEntry, Room, deleteRoom } from "@/services/workspaceService";
import { useAuthStore } from "@/store/authStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { useModalStore } from "@/store/modalStore";
import { useChatStore } from "@/store/chatStore";
import { stompService } from "@/services/stompClient";
import { useWebRTCStore } from "@/store/webrtcStore";
import { logout } from "@/services/authService";

const CS_QUOTES = [
  "Talk is cheap. Show me the code. — Linus Torvalds",
  "Programs must be written for people to read, and only incidentally for machines to execute. — Harold Abelson",
  "Any fool can write code that a computer can understand. Good programmers write code that humans can understand. — Martin Fowler",
  "First, solve the problem. Then, write the code. — John Johnson",
  "Experience is the name everyone gives to their mistakes. — Oscar Wilde",
  "Java is to JavaScript what car is to Carpet. — Chris Heilmann",
  "Sometimes it pays to stay in bed on Monday, rather than spending the rest of the week debugging Monday's code. — Dan Salomon",
  "Perfection is achieved not when there is nothing more to add, but rather when there is nothing more to take away. — Antoine de Saint-Exupery",
  "Code is like humor. When you have to explain it, it’s bad. — Cory House",
  "Fix the cause, not the symptom. — Steve Maguire",
  "Optimism is an occupational hazard of programming: feedback is the treatment. — Kent Beck",
  "When to use iterative development? You should use iterative development only on projects that you want to succeed. — Martin Fowler",
  "Simplicity is the soul of efficiency. — Austin Freeman",
  "Before software can be reusable it first has to be usable. — Ralph Johnson",
  "Make it work, make it right, make it fast. — Kent Beck",
  "The best error message is the one that never shows up. — Thomas Fuchs",
  "If at first you don’t succeed; call it version 1.0 — Unknown",
  "Programming isn't about what you know; it's about what you can figure out. — Chris Pine",
  "Testing leads to failure, and failure leads to understanding. — Burt Rutan",
  "The most disastrous thing that you can ever learn is your first programming language. — Alan Kay"
];

function PendingScreen({ roomId, userId, onApproved }: { roomId: string; userId: string; onApproved: (role: string) => void }) {
  const [quote, setQuote] = useState("");

  useEffect(() => {
    setQuote(CS_QUOTES[Math.floor(Math.random() * CS_QUOTES.length)]);
  }, []);

  useEffect(() => {
    const dest = `/user/queue/room.approval`;
    const callback = (msg: import('@stomp/stompjs').IMessage) => {
      try {
        const body = JSON.parse(msg.body);
        if (body.event === "user.approved" && body.roomId === roomId && body.userId === userId) {
          onApproved(body.role);
        }
      } catch (e) {}
    };
    stompService.subscribe(dest, callback);
    return () => stompService.unsubscribe(dest, callback);
  }, [roomId, userId]);

  return (
    <div className="relative flex h-screen w-full items-center justify-center overflow-hidden bg-background p-6">
      <div className="pointer-events-none fixed inset-0 cc-dot-surface opacity-45" />

      <div className="relative z-10 mx-auto flex w-full max-w-md flex-col items-center rounded-2xl border border-border bg-card p-8 text-center shadow-elevated">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
          <Lock className="h-5 w-5" />
        </div>

        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Awaiting approval
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The room owner has been notified and will approve your request to join shortly.
        </p>

        <div className="my-6 flex w-full items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            While you wait
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <div className="flex min-h-[72px] items-center justify-center">
          {quote ? (
            <p className="text-sm leading-relaxed text-muted-foreground italic">
              &ldquo;{quote.split(' — ')[0]}&rdquo;
              <span className="mt-2 block text-xs font-medium not-italic text-primary">
                — {quote.split(' — ')[1]}
              </span>
            </p>
          ) : (
            <div className="flex items-center justify-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:300ms]" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RoomPage() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const router = useRouter();
  const { user, isLoading, clearAuth } = useAuthStore();
  const closeAllTabs = useWorkspaceStore(state => state.closeAllTabs);
  const [room, setRoom] = useState<Room | null>(null);
  const [membership, setMembership] = useState({
    role: "editor",
    status: "ACTIVE",
    version: 0
  });
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const sidebarPanelRef = usePanelRef();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Clear stale tabs only if switching to a completely different room
  useEffect(() => {
    const state = useWorkspaceStore.getState();
    if (state.activeRoomCode && state.activeRoomCode !== roomCode) {
      closeAllTabs();
    }
    state.setActiveRoomCode(roomCode);
  }, [roomCode, closeAllTabs]);

  // STOMP Presence and Chat subscription bound to active membership lifecycle
  useEffect(() => {
    if (room?.id && membership.status === "ACTIVE" && membership.role !== "pending") {
      const { subscribeToRoom, unsubscribeFromRoom } = useChatStore.getState();
      subscribeToRoom(room.id);
      return () => {
        unsubscribeFromRoom(room.id);
      };
    }
  }, [room?.id, membership.status, membership.role]);

  // STOMP Membership updates subscription (private queue always; room topic only when ACTIVE)
  useEffect(() => {
    if (!room?.id || !user?.id) return;
    const callback = (msg: any) => {
      try {
        const body = JSON.parse(msg.body);
        if (body.event === "MEMBERSHIP_UPDATED") {
          const incomingVersion = body.version || 0;
          
          if (body.userId === user.id) {
            setMembership(prev => {
              if (incomingVersion < prev.version) return prev;
              return {
                role: body.role || "viewer",
                status: body.membershipStatus,
                version: incomingVersion
              };
            });
          } else if (body.membershipStatus === "REMOVED") {
            const { removePeerConnection, removeRemoteStream, setRemoteScreenShare } = useWebRTCStore.getState();
            removePeerConnection(body.userId);
            removeRemoteStream(body.userId);
            setRemoteScreenShare(body.userId, false);
          }
        }
      } catch (e) {
        console.error("Failed to parse workspace STOMP message", e);
      }
    };
    
    const privateDest = "/user/queue/membership";
    const roomDest = `/topic/room.${room.id}.workspace`;
    const isActiveMember = membership.status === "ACTIVE" && membership.role !== "pending";
    stompService.subscribe(privateDest, callback);
    if (isActiveMember) {
      stompService.subscribe(roomDest, callback);
    }
    return () => {
      stompService.unsubscribe(privateDest, callback);
      if (isActiveMember) {
        stompService.unsubscribe(roomDest, callback);
      }
    };
  }, [room?.id, user?.id, membership.status, membership.role]);

  useEffect(() => {
    if (membership.status === "REMOVED") {
      // Deterministic cleanup
      const webrtc = useWebRTCStore.getState();
      webrtc.stopScreenShare();
      if (!webrtc.isAudioMuted) webrtc.toggleAudio();
      if (!webrtc.isVideoMuted) webrtc.toggleVideo();
      
      const { peerConnections, removePeerConnection, removeRemoteStream } = webrtc;
      Object.keys(peerConnections).forEach(userId => {
        removePeerConnection(userId);
        removeRemoteStream(userId);
      });
      
      if (room?.id) {
        stompService.unsubscribe(`/user/queue/webrtc.signal`);
        stompService.unsubscribe(`/topic/room.${room.id}.video.presence`);
      }
      
      closeAllTabs();
      router.push("/dashboard");
    }
  }, [membership.status, router, room?.id, closeAllTabs]);

  const hasFetched = useRef(false);

  useEffect(() => {
    if (!isLoading) {
      if (user && roomCode && !hasFetched.current) {
        hasFetched.current = true;
        fetchRoom();
      } else if (!user) {
        router.push("/login");
      }
    }
  }, [user, isLoading, roomCode, router]);

  async function fetchRoom() {
    try {
      let joinedRoomId: string | null = null;
      try {
        const joinRes = await joinRoom(roomCode) as any;
        if (joinRes?.roomId) joinedRoomId = joinRes.roomId;
      } catch (joinErr: any) {
        console.warn("Auto-join failed or already a member:", joinErr.message || joinErr);
      }
      try {
        const data = await getRoom(roomCode);
        setRoom(data);
        const isOwner = user?.id === data.ownerId;
        const initialRole = isOwner ? "owner" : (data.role ?? "editor");
        setMembership(prev => ({ ...prev, role: initialRole }));
      } catch (err: any) {
        if ((err?.code === "PENDING_APPROVAL" || err?.message === "Waiting for room owner approval") && joinedRoomId) {
          setRoom({ id: joinedRoomId, roomCode, ownerId: "", name: "Pending Room", createdAt: "", role: "pending" });
          setMembership(prev => ({ ...prev, role: "pending", status: "PENDING" }));
        } else {
          setError(err.message || "Failed to load room");
        }
      }
    } finally {
      setLoading(false);
    }
  }

  if (isLoading || loading) {
    return (
      <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
          <div className="h-6 w-32 animate-pulse rounded-md bg-muted" />
          <div className="hidden h-8 w-72 animate-pulse rounded-lg bg-muted lg:block" />
          <div className="h-8 w-40 animate-pulse rounded-md bg-muted" />
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="flex w-[260px] flex-col border-r border-border bg-surface p-4 space-y-3">
            <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-10 items-center gap-2 border-b border-border bg-background px-4">
              <div className="h-6 w-28 animate-pulse rounded bg-muted" />
              <div className="h-6 w-24 animate-pulse rounded bg-muted" />
            </div>
            <div className="flex flex-1">
              <div className="flex-1 space-y-3 bg-background p-6">
                <div className="h-3.5 w-1/3 animate-pulse rounded bg-muted/70" />
                <div className="ml-6 h-3.5 w-1/2 animate-pulse rounded bg-muted/70" />
                <div className="ml-12 h-3.5 w-1/4 animate-pulse rounded bg-muted/70" />
                <div className="ml-6 h-3.5 w-2/5 animate-pulse rounded bg-muted/70" />
              </div>
              <div className="hidden w-[300px] border-l border-border bg-surface p-4 lg:block space-y-3">
                <div className="h-8 animate-pulse rounded-lg bg-muted" />
                <div className="h-24 animate-pulse rounded-xl bg-muted/60" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="relative flex h-screen w-full items-center justify-center bg-background p-6 text-foreground">
        <div className="pointer-events-none fixed inset-0 cc-dot-surface opacity-40" />
        <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-elevated">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-destructive/25 bg-destructive/10 text-destructive">
            <AlertTriangle size={22} />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Unable to open workspace
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {error || "Room not found or you don't have access."}
          </p>
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            <ArrowLeft size={15} />
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const userRole = membership.role;
  const isOwner = user?.id === room.ownerId;

  if (userRole === "pending") {
    return <PendingScreen roomId={room.id} userId={user!.id} onApproved={(newRole) => {
      setRoom({ ...room, role: newRole });
      setMembership(prev => ({ ...prev, role: newRole, status: "ACTIVE" }));
    }} />;
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      {/* Unified full-width IDE header bar */}
      <header className="grid h-12 shrink-0 grid-cols-[1fr_auto] items-center gap-3 border-b border-border bg-surface px-3 lg:grid-cols-[1fr_auto_1fr]">
        {/* Left: Brand anchor + active room pill */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            title="Back to Dashboard"
            className="inline-flex shrink-0 items-center rounded-lg px-1 py-0.5 transition hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo size="sm" />
          </button>

          <span className="hidden h-4 w-px shrink-0 bg-border sm:inline-block" aria-hidden="true" />

          <div className="hidden min-w-0 items-center gap-2 rounded-lg border border-border/80 bg-background/70 px-2.5 py-1 sm:inline-flex">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
            <span className="truncate font-mono text-[11.5px] font-medium text-foreground">
              {room.roomCode}
            </span>
            <span className="rounded bg-primary/15 px-1.5 py-px font-mono text-[9.5px] font-semibold uppercase tracking-wide text-primary">
              {userRole}
            </span>
          </div>
        </div>

        {/* Center: Balanced Command Palette search bar */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("collabcode:open-command-palette"))}
          title="Search files or run a command (Ctrl+K)"
          className="hidden h-8 w-[280px] items-center justify-between gap-3 rounded-lg border border-border bg-background/80 px-3 text-xs text-muted-foreground transition hover:border-primary/40 hover:bg-background hover:text-foreground lg:inline-flex xl:w-[360px]"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Search size={13} className="shrink-0 text-muted-foreground" />
            <span className="truncate">Search files or commands…</span>
          </span>
          <kbd className="shrink-0 rounded border border-border bg-card px-1.5 py-px font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>

        {/* Right: Quick workspace actions */}
        <div className="flex shrink-0 items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("collabcode:open-command-palette"))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground lg:hidden"
            title="Search files or commands (Ctrl+K)"
            aria-label="Search files or commands"
          >
            <Search size={15} />
          </button>
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="hidden h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground md:inline-flex"
            title="Dashboard"
          >
            <LayoutDashboard size={14} />
            <span className="hidden xl:inline">Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("collabcode:open-saved-codes"))}
            className="hidden h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground md:inline-flex"
            title="Saved codes"
          >
            <Code2 size={14} />
            <span className="hidden xl:inline">Saved</span>
          </button>
          <div className="mx-1 hidden h-4 w-px bg-border md:block" />
          <NotificationBell subtle />
          <ThemeToggle subtle />
          <button
            type="button"
            onClick={async () => {
              await logout().catch(() => undefined);
              clearAuth();
              router.push("/login");
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
            title="Log out"
            aria-label="Log out"
          >
            <LogOut size={16} />
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={async () => {
                const confirmed = await useModalStore.getState().showConfirm("Delete Room", "Permanently delete this room? This action cannot be undone.");
                if (confirmed) {
                  try {
                    await deleteRoom(room.roomCode);
                    router.push("/dashboard");
                  } catch {
                    useModalStore.getState().showAlert("Error", "Failed to delete room.");
                  }
                }
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
              title="Delete room"
              aria-label="Delete room"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </header>

      {/* Main split workspace below header */}
      <div className="min-h-0 flex-1">
        <Group orientation="horizontal" className="h-full w-full" id="workspace-layout">
          <Panel
            id="workspace-sidebar"
            panelRef={sidebarPanelRef}
            defaultSize="260px"
            minSize="220px"
            maxSize="420px"
            collapsedSize="0px"
            collapsible
            groupResizeBehavior="preserve-pixel-size"
            onResize={({ inPixels }) => setSidebarCollapsed(inPixels < 1)}
          >
            <Sidebar roomCode={room.roomCode} roomId={room.id} userRole={userRole} onFilesLoaded={setFiles} />
          </Panel>
          <Separator className="group relative w-px bg-border hover:bg-primary focus-visible:bg-primary focus-visible:outline-none transition-colors cursor-col-resize">
            <span className="absolute inset-y-0 -left-1.5 -right-1.5" />
          </Separator>
          <Panel id="workspace-main" minSize="400px">
            <div className="flex h-full min-w-0 flex-col">
              <div className="flex h-10 shrink-0 items-center border-b border-border bg-surface">
                <button
                  type="button"
                  onClick={() => sidebarCollapsed ? sidebarPanelRef.current?.expand() : sidebarPanelRef.current?.collapse()}
                  className={`mx-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-all duration-200 active:scale-95 ${
                    !sidebarCollapsed
                      ? "border-primary/35 bg-primary/15 text-primary shadow-[0_0_12px_-4px_hsl(var(--primary)/0.65)] hover:bg-primary/20"
                      : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                  title={sidebarCollapsed ? "Show Explorer & Members" : "Hide Explorer & Members"}
                  aria-label={sidebarCollapsed ? "Show Explorer & Members" : "Hide Explorer & Members"}
                  aria-pressed={!sidebarCollapsed}
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen size={15} className="transition-transform duration-200" />
                  ) : (
                    <PanelLeftClose size={15} className="transition-transform duration-200" />
                  )}
                </button>
                <div className="mx-0.5 h-4 w-px shrink-0 bg-border" />
                <Tabs />
              </div>
              <CollabEditor roomId={room.id} roomCode={room.roomCode} userRole={userRole} />
            </div>
            <CommandPalette
              files={files}
              roomCode={room.roomCode}
              onRunCode={() => window.dispatchEvent(new Event("collabcode:run-active-file"))}
              onToggleSidebar={() => sidebarCollapsed ? sidebarPanelRef.current?.expand() : sidebarPanelRef.current?.collapse()}
            />
          </Panel>
        </Group>
      </div>
    </div>
  );
}
