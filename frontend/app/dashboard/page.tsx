"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getUserRooms, createRoom, joinRoom, Room } from "@/services/workspaceService";
import { useAuthStore } from "@/store/authStore";
import { useAuth } from "@/hooks/useAuth";
import { AnimatePresence, motion } from "framer-motion";
import { Code2, Loader2, AlertCircle, Search, FolderOpen } from "lucide-react";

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

  const handleLogout = async () => {
    await signOut();
    router.push("/login");
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="animate-spin text-primary" size={26} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative flex min-h-screen w-full items-center justify-center bg-background p-6 text-center">
        <DashboardBackground />
        <div className="relative z-10 w-full max-w-sm rounded-2xl border border-border bg-card p-8 shadow-elevated">
          <div className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            <Code2 size={22} />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Workspace Access</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to view your collaborative rooms and start coding together.
          </p>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="mt-6 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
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
      <DashboardNav username={user.username} onLogout={handleLogout} />

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-6 flex items-center gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
              role="alert"
            >
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_320px] lg:gap-10">
          <section>
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Workspaces
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {rooms.length === 0
                    ? "Create a room or join with an invite code."
                    : `${rooms.length} ${rooms.length === 1 ? "room" : "rooms"} available`}
                </p>
              </div>
              {rooms.length > 0 && (
                <div className="relative w-full sm:w-60">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter rooms…"
                    className="h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-3 text-xs text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/20"
                  />
                </div>
              )}
            </div>

            {loadingRooms ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-xl border border-border bg-card" />
                ))}
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 py-16 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground">
                  <FolderOpen size={20} />
                </span>
                <h3 className="text-sm font-semibold text-foreground">
                  {search ? "No matching rooms" : "No workspaces yet"}
                </h3>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  {search
                    ? "Try a different room name or invite code."
                    : "Create a new room on the right to start collaborating with your team."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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

          <aside className="space-y-4 lg:sticky lg:top-20">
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
