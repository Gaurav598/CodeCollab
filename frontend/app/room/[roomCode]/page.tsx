"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Sidebar } from "@/components/workspace/Sidebar";
import { Tabs } from "@/components/workspace/Tabs";
import { Save, Lock, LayoutDashboard, Code2, LogOut, Trash2, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Group, Panel, Separator, usePanelRef } from "react-resizable-panels";
import dynamic from "next/dynamic";

const CollabEditor = dynamic(
  () => import("@/components/editor/CollabEditor").then((m) => m.CollabEditor),
  { ssr: false }
);
import { CommandPalette } from "@/components/workspace/CommandPalette";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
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
    <div className="flex h-screen w-full items-center justify-center bg-background/95 backdrop-blur-sm relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[100px] opacity-50 pointer-events-none" />
      
      <div className="z-10 flex flex-col items-center max-w-lg mx-auto text-center p-8 bg-card/50 border border-border/50 rounded-2xl shadow-2xl backdrop-blur-md">
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full" />
          <div className="relative bg-background border border-border p-4 rounded-full shadow-inner">
            <Lock className="w-8 h-8 text-primary animate-pulse" />
          </div>
        </div>
        
        <h2 className="text-3xl font-bold tracking-tight mb-3 bg-gradient-to-br from-foreground to-foreground/70 bg-clip-text text-transparent">
          Awaiting Approval
        </h2>
        <p className="text-muted-foreground text-lg mb-8">
          The room owner has been notified and needs to approve your request to join.
        </p>

        <div className="w-full h-[1px] bg-border/50 mb-8 relative">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 bg-transparent text-xs text-muted-foreground/50 uppercase tracking-widest">
            While you wait
          </div>
        </div>

        <div className="min-h-[80px] flex items-center justify-center">
          {quote ? (
            <p className="text-sm font-medium text-muted-foreground/80 italic animate-in fade-in zoom-in duration-500">
              "{quote.split(' — ')[0]}"
              <br />
              <span className="text-xs text-primary/70 not-italic mt-2 block">— {quote.split(' — ')[1]}</span>
            </p>
          ) : (
            <div className="flex space-x-2 justify-center items-center h-full">
              <div className="animate-bounce w-2 h-2 bg-primary/50 rounded-full" style={{ animationDelay: '0ms' }}></div>
              <div className="animate-bounce w-2 h-2 bg-primary/50 rounded-full" style={{ animationDelay: '150ms' }}></div>
              <div className="animate-bounce w-2 h-2 bg-primary/50 rounded-full" style={{ animationDelay: '300ms' }}></div>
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
      <div className="flex h-screen w-full bg-background overflow-hidden">
        {/* Sidebar Skeleton */}
        <div className="w-[200px] border-r border-border bg-muted/10 flex flex-col">
          <div className="h-[45px] border-b border-border bg-muted/20 animate-pulse" />
          <div className="flex-1 p-4 space-y-4 mt-2">
            <div className="h-3 bg-muted/20 rounded w-3/4 animate-pulse" />
            <div className="h-3 bg-muted/20 rounded w-5/6 animate-pulse" />
            <div className="h-3 bg-muted/20 rounded w-1/2 animate-pulse" />
            <div className="h-3 bg-muted/20 rounded w-2/3 animate-pulse" />
          </div>
        </div>
        
        {/* Main Content Skeleton */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Tabs Skeleton */}
          <div className="h-11 border-b border-border bg-muted/5 flex items-center px-4 space-x-2">
            <div className="h-7 bg-muted/20 rounded w-32 animate-pulse" />
            <div className="h-7 bg-muted/20 rounded w-24 animate-pulse" />
          </div>
          
          <div className="flex-1 flex">
            {/* Code Editor Skeleton */}
            <div className="flex-1 p-6 space-y-4 bg-[#1e1e1e]">
              <div className="h-4 bg-muted/20 rounded w-1/3 animate-pulse" />
              <div className="h-4 bg-muted/20 rounded w-1/2 animate-pulse ml-8" />
              <div className="h-4 bg-muted/20 rounded w-1/4 animate-pulse ml-16" />
              <div className="h-4 bg-muted/20 rounded w-2/3 animate-pulse ml-8" />
              <div className="h-4 bg-muted/20 rounded w-1/5 animate-pulse" />
            </div>
            
            {/* Right Panel Skeleton */}
            <div className="w-[300px] md:w-[350px] border-l border-border bg-muted/5 flex flex-col">
              <div className="h-11 border-b border-border bg-muted/20 animate-pulse" />
              <div className="flex-1 p-4 space-y-4">
                <div className="h-32 bg-muted/20 rounded-xl animate-pulse" />
                <div className="h-32 bg-muted/20 rounded-xl animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#0f111a] relative overflow-hidden text-center group">
        {/* Animated Background Blobs */}
        <div className="absolute top-1/2 left-1/4 w-[400px] h-[400px] bg-red-600/20 rounded-full blur-[80px] -translate-y-1/2 animate-[pulse_6s_cubic-bezier(0.4,0,0.6,1)_infinite]"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[350px] h-[350px] bg-rose-600/20 rounded-full blur-[70px] animate-[pulse_5s_cubic-bezier(0.4,0,0.6,1)_infinite]" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/3 right-1/3 w-[300px] h-[300px] bg-orange-600/10 rounded-full blur-[60px] animate-[ping_8s_cubic-bezier(0,0,0.2,1)_infinite]"></div>

        <div className="z-10 flex flex-col items-center max-w-md mx-auto p-10 bg-background/40 backdrop-blur-xl border border-white/10 rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.5)] transform transition-transform duration-700 hover:scale-[1.02]">
          {/* Floating 3D Icon */}
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-red-500/30 via-red-500/10 to-transparent flex items-center justify-center mb-6 shadow-[0_10px_40px_rgba(239,68,68,0.3)] border border-red-500/30 backdrop-blur-md animate-[bounce_3s_ease-in-out_infinite] transform-gpu preserve-3d group-hover:rotate-y-12 transition-transform">
             <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent rounded-2xl"></div>
             <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 text-red-500 drop-shadow-[0_2px_15px_rgba(239,68,68,0.8)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
               <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
             </svg>
          </div>
          
          <h2 className="text-3xl font-black tracking-tight mb-3 text-white drop-shadow-md">
            Something went wrong
          </h2>
          <div className="bg-background/40 backdrop-blur-md px-5 py-3 rounded-xl border border-white/5 shadow-inner mb-8">
            <p className="text-gray-300 text-sm font-medium leading-relaxed">
              {error || "Room not found or you don't have access."}
            </p>
          </div>

          <button
            onClick={() => router.push("/dashboard")}
            className="group/btn relative px-8 py-3 bg-primary text-primary-foreground font-bold rounded-xl shadow-[0_5px_20px_rgba(var(--primary),0.4)] hover:shadow-[0_8px_25px_rgba(var(--primary),0.6)] hover:-translate-y-1 transition-all duration-300 overflow-hidden"
          >
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover/btn:translate-y-0 transition-transform duration-300 ease-out rounded-xl"></div>
            <span className="relative z-10 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 transition-transform group-hover/btn:-translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
              Return to Dashboard
            </span>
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
    <Group orientation="horizontal" className="w-full h-full" id="workspace-layout">
      <Panel
        id="workspace-sidebar"
        panelRef={sidebarPanelRef}
        defaultSize="200px"
        minSize="160px"
        maxSize="420px"
        collapsedSize="0px"
        collapsible
        groupResizeBehavior="preserve-pixel-size"
        onResize={({ inPixels }) => setSidebarCollapsed(inPixels < 1)}
      >
        <Sidebar roomCode={room.roomCode} roomId={room.id} userRole={userRole} onFilesLoaded={setFiles} />
      </Panel>
      <Separator className="group relative w-1 bg-border/70 hover:bg-primary/70 focus-visible:bg-primary focus-visible:outline-none transition-colors cursor-col-resize">
        <span className="absolute inset-y-0 -left-1 -right-1" />
      </Separator>
      <Panel id="workspace-main" minSize="400px">
      <div className="h-full flex flex-col min-w-0">
        <div className="flex h-11 items-center justify-between border-b border-border bg-background/95 px-3">
          <div className="flex min-w-0 items-center">
            <button
              onClick={() => sidebarCollapsed ? sidebarPanelRef.current?.expand() : sidebarPanelRef.current?.collapse()}
              className="mr-2 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              title={sidebarCollapsed ? "Show workspace sidebar" : "Hide workspace sidebar"}
              aria-label={sidebarCollapsed ? "Show workspace sidebar" : "Hide workspace sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
            <Tabs />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push("/dashboard")}
              className="hidden md:flex items-center gap-1.5 rounded border border-border bg-muted/50 px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-primary transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:translate-y-0 active:shadow-sm"
              title="Go to Dashboard"
            >
              <LayoutDashboard size={14} />
              Dashboard
            </button>
            <button
              onClick={() => window.dispatchEvent(new Event("collabcode:open-saved-codes"))}
              className="hidden md:flex items-center gap-1.5 rounded border border-border bg-muted/50 px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-primary transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:translate-y-0 active:shadow-sm"
              title="Saved Codes"
            >
              <Code2 size={14} />
              Saved Codes
            </button>
            <ThemeToggle />
            <div className="group flex items-center relative overflow-hidden transition-all duration-300 w-[32px] hover:w-[90px] bg-muted/30 rounded-md border border-border ml-1">
              <button 
                onClick={async () => {
                  await logout().catch(() => undefined);
                  clearAuth();
                  router.push('/login');
                }}
                className="flex items-center justify-start w-full h-8 px-2 gap-2 text-red-500 hover:text-red-400 transition-colors"
              >
                <LogOut size={16} className="shrink-0" />
                <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300">Logout</span>
              </button>
            </div>
            {isOwner && (
              <div className="group flex items-center relative overflow-hidden transition-all duration-300 w-[32px] hover:w-[125px] bg-muted/30 rounded-md border border-border ml-1">
                <button 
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
                  className="flex items-center justify-start w-full h-8 px-2 gap-2 text-red-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 size={16} className="shrink-0" />
                  <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300">Delete Room</span>
                </button>
              </div>
            )}
          </div>
        </div>
        <CollabEditor roomId={room.id} roomCode={room.roomCode} userRole={userRole} />
      </div>
      <CommandPalette
        files={files}
        roomCode={room.roomCode}
        onRunCode={() => window.dispatchEvent(new Event("collabcode:run-active-file"))}
        onFocusAi={() => undefined}
      />
      </Panel>
    </Group>
  );
}
