"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Video, Sparkles } from "lucide-react";
import { ChatPanel } from "@/components/communication/ChatPanel";
import { WebRTCManager } from "@/components/communication/WebRTCManager";
import { AiAssistantPanel } from "@/components/workspace/AiAssistantPanel";
import { AiDiffProposal } from "@/components/workspace/AiDiffModal";
import { TabData } from "@/store/workspaceStore";
import { UserAwareness } from "@/hooks/useAwareness";

interface WorkspaceRightPanelProps {
  roomId: string;
  userRole?: string;
  users: UserAwareness[];
  activeFile: TabData | undefined;
  openFiles: TabData[];
  getCode: () => string;
  getSelection: () => string;
  applyPreview: (code: string) => void;
  onOpenDiffPreview: (proposal: AiDiffProposal) => void;
  hidden?: boolean;
}

type PanelTab = "chat" | "ai" | "video";

export function WorkspaceRightPanel(props: WorkspaceRightPanelProps) {
  const [tab, setTab] = useState<PanelTab>("chat");

  useEffect(() => {
    const onSwitchTab = (e: Event) => {
      const detail = (e as CustomEvent<PanelTab>).detail;
      if (detail === "chat" || detail === "ai" || detail === "video") {
        setTab(detail);
      }
    };
    window.addEventListener("collabcode:right-panel-tab", onSwitchTab);
    return () => window.removeEventListener("collabcode:right-panel-tab", onSwitchTab);
  }, []);

  return (
    <div
      className={`${
        props.hidden ? "hidden" : "flex"
      } h-full w-[300px] min-w-[270px] max-w-[340px] shrink-0 flex-col border-l border-border bg-surface`}
    >
      <div className="grid h-10 shrink-0 grid-cols-3 border-b border-border bg-background">
        <PanelButton
          active={tab === "chat"}
          label="Chat"
          icon={<MessageSquare size={13} />}
          onClick={() => setTab("chat")}
        />
        <PanelButton
          active={tab === "ai"}
          label="AI"
          icon={<Sparkles size={13} />}
          onClick={() => setTab("ai")}
        />
        <PanelButton
          active={tab === "video"}
          label="Video"
          icon={<Video size={13} />}
          onClick={() => setTab("video")}
        />
      </div>
      <div className="relative min-h-0 flex-1">
        <div className={tab === "chat" ? "h-full" : "hidden"}>
          <ChatPanel roomId={props.roomId} userRole={props.userRole} />
        </div>
        <div className={tab === "ai" ? "h-full" : "hidden"}>
          <AiAssistantPanel
            roomId={props.roomId}
            userRole={props.userRole}
            activeFile={props.activeFile}
            openFiles={props.openFiles}
            getCode={props.getCode}
            getSelection={props.getSelection}
            onOpenDiffPreview={props.onOpenDiffPreview}
          />
        </div>
        {/* Keep WebRTCManager mounted across tab switches so active mic/camera/remote audio stay alive */}
        <div className={tab === "video" ? "flex h-full flex-col overflow-y-auto p-3" : "hidden"}>
          <WebRTCManager roomId={props.roomId} users={props.users} userRole={props.userRole} />
        </div>
      </div>
    </div>
  );
}

function PanelButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative inline-flex h-full items-center justify-center gap-1.5 text-xs font-medium transition ${
        active
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}
      {label}
      {active && <span className="absolute inset-x-4 bottom-0 h-[1.5px] bg-primary" />}
    </button>
  );
}
