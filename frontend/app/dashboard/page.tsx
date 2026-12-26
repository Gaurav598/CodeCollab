"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getUserRooms, createRoom, joinRoom, Room } from "@/services/workspaceService";
import { useAuthStore } from "@/store/authStore";
import { useAuth } from "@/hooks/useAuth";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, AlertCircle, Search, FolderOpen, Cpu, Crown, Layers } from "lucide-react";

import { BrandLogo } from "@/components/ui/BrandLogo";
import { DashboardBackground } from "@/components/dashboard/DashboardBackground";
import { DashboardNav } from "@/components/dashboard/DashboardNav";
import { RoomCard } from "@/components/dashboard/RoomCard";
import { CreateRoomCard } from "@/components/dashboard/CreateRoomCard";
import { JoinRoomCard } from "@/components/dashboard/JoinRoomCard";

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();
  const { signOut } = useAuth();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (user) fetchRooms();
  }, [user]);

  async function fetchRooms() {
    try {
      setLoadingRooms(true);
      const data = await getUserRooms();
      setRooms(data);
    } catch (err: any) {
      setError(err.message || "Failed to load rooms");
    } finally {
      setLoadingRooms(false);
    }
  }

  async function handleCreateRoom() {
    try {
      setCreating(true);
      setError("");
      const room = await createRoom();
      router.push(`/room/${room.roomCode}`);
    } catch (err: any) {
      setError(err.message || "Failed to create workspace. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault();
    const code = joinCode.trim();
    if (!code) return;
    try {
      setJoining(true);
      setError("");
      await joinRoom(code);
      router.push(`/room/${code}`);
    } catch {
      setError("We couldn't find a room with that invite code. Please check and try again.");
    } finally {
      setJoining(false);
    }
  }

  const ownedCount = useMemo(() => rooms.filter((r) => r.role === "owner").length, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        r.roomCode.toLowerCase().includes(q) ||
        (r.role || "").toLowerCase().includes(q)
    );
  }, [rooms, search]);

  const handleLogout = () => {
    signOut();
    router.replace("/login");
  };

  const handleAccountDeleted = () => {
    useAuthStore.getState().clearAuth();
    import("@/services/stompClient").then(({ stompService }) => stompService.disconnect());
    import("@/store/workspaceStore").then(({ useWorkspaceStore }) => useWorkspaceStore.getState().closeAllTabs());
    router.replace("/login");
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative flex min-h-screen w-full items-center justify-center bg-background p-6 text-center">
        <DashboardBackground />
        <div className="cc-glass-card relative z-10 w-full max-w-sm rounded-3xl p-8">
          <div className="mb-5 flex justify-center">
            <BrandLogo size="lg" showWordmark={false} />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Workspace Access</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to view your collaborative rooms and start coding together.
          </p>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="cc-btn-primary mt-6 w-full rounded-xl px-4 py-3 text-sm font-bold"
          >
            Sign in to continue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <DashboardBackground />
      <DashboardNav user={user} onLogout={handleLogout} onAccountDeleted={handleAccountDeleted} />

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Welcome banner */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              CollabCode Dashboard
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground">
              Welcome back, <span className="text-primary">{user.username}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="cc-glass-card inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-foreground">
              <Layers size={14} className="text-primary" />
              {rooms.length} {rooms.length === 1 ? "Room" : "Rooms"}
            </span>
            <span className="cc-glass-card inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-foreground">
              <Crown size={14} className="text-accent" />
              {ownedCount} Owned
            </span>
            <span className="cc-glass-card inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-foreground">
              <Cpu size={14} className="text-plasma" />
              7 Runtimes
            </span>
          </div>
        </motion.div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-6 flex items-center gap-2.5 rounded-xl border border-destructive/35 bg-destructive/15 px-4 py-3 text-sm font-medium text-destructive backdrop-blur-md"
              role="alert"
            >
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_340px] lg:gap-10">
          <section>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Your Workspaces
              </h2>
              {rooms.length > 0 && (
                <div className="relative w-full sm:w-64">
                  <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter rooms or codes…"
                    className="h-10 w-full rounded-xl border border-border bg-card/70 pl-9 pr-3 text-xs text-foreground backdrop-blur-md outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/25"
                  />
                </div>
              )}
            </div>

            {loadingRooms ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-40 animate-pulse rounded-2xl border border-border bg-card/60" />
                ))}
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="cc-glass-card flex flex-col items-center justify-center rounded-2xl border-dashed py-20 text-center">
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
                  <FolderOpen size={24} />
                </span>
                <h3 className="text-base font-bold text-foreground">
                  {search ? "No matching rooms" : "No workspaces yet"}
                </h3>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
                  {search
                    ? "Try a different room name or invite code."
                    : "Create a new room on the right to start collaborating with your team."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {filteredRooms.map((room, idx) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    onEnter={(code) => router.push(`/room/${code}`)}
                    index={idx}
                  />
                ))}
              </div>
            )}
          </section>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <CreateRoomCard onCreate={handleCreateRoom} isCreating={creating} />
            <JoinRoomCard
              joinCode={joinCode}
              setJoinCode={setJoinCode}
              onJoin={handleJoinRoom}
              isJoining={joining}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
