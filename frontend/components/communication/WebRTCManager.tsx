import React, { useEffect, useRef } from 'react';
import { useWebRTCStore } from '@/store/webrtcStore';
import { stompService } from '@/services/stompClient';
import { useAuthStore } from '@/store/authStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { Mic, MicOff, Video, VideoOff, MonitorUp, Lock, Pin, Volume2 } from 'lucide-react';
import { canUseMedia } from '@/utils/permissions';

function useAudioActivity(stream: MediaStream | null, isMuted: boolean) {
    const [isSpeaking, setIsSpeaking] = React.useState(false);

    React.useEffect(() => {
        if (!stream || isMuted) {
            setIsSpeaking(false);
            return;
        }

        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length === 0 || !audioTracks[0].enabled || audioTracks[0].muted) {
            setIsSpeaking(false);
            return;
        }

        let audioContext: AudioContext;
        try {
            audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        } catch (e) {
            return;
        }
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        
        let source: MediaStreamAudioSourceNode;
        try {
            source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);
        } catch (err) {
            console.warn("Failed to create audio source for VAD", err);
            return;
        }

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let animationFrame: number;
        let speakFrames = 0;

        const checkAudio = () => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
            }
            const average = sum / dataArray.length;
            
            if (average > 10) {
                speakFrames = 5;
                setIsSpeaking(true);
            } else {
                if (speakFrames > 0) {
                    speakFrames--;
                } else {
                    setIsSpeaking(false);
                }
            }
            animationFrame = requestAnimationFrame(checkAudio);
        };
        checkAudio();

        return () => {
            cancelAnimationFrame(animationFrame);
            try {
                source.disconnect();
                audioContext.close();
            } catch (e) {}
        };
    }, [stream, isMuted]);

    return isSpeaking;
}

interface WebRTCManagerProps {
    roomId: string;
    users?: import('@/hooks/useAwareness').UserAwareness[];
    userRole?: string;
}

function VideoTile({
    stream,
    muted,
    label,
    forceVideoOff,
    forceAudioOff,
    isLocal,
    isPinned,
    onPin,
}: {
    stream: MediaStream | null;
    muted?: boolean;
    label: string;
    forceVideoOff?: boolean;
    forceAudioOff?: boolean;
    isLocal?: boolean;
    isPinned?: boolean;
    onPin?: () => void;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    const [isRemoteVideoOff, setIsRemoteVideoOff] = React.useState(false);
    const [hasDecodedFrame, setHasDecodedFrame] = React.useState(false);
    const [audioBlocked, setAudioBlocked] = React.useState(false);

    // Keep <video> muted so browser autoplay policies (especially Brave/Chrome) never block camera frames.
    // Play remote audio on a dedicated <audio> element with automatic retry on user gesture.
    useEffect(() => {
        const videoEl = videoRef.current;
        if (!videoEl) return;

        if (!stream) {
            videoEl.srcObject = null;
            setHasDecodedFrame(false);
            setIsRemoteVideoOff(true);
            return;
        }

        if (videoEl.srcObject !== stream) {
            videoEl.srcObject = stream;
        }

        const tryPlayVideo = () => {
            if (videoEl.videoWidth > 1 && videoEl.videoHeight > 1) {
                setHasDecodedFrame(true);
            }
            void videoEl.play().catch(() => {
                // Muted video normally succeeds; retry on loadedmetadata/canplay.
            });
        };

        const handleLoadedData = () => {
            if (videoEl.videoWidth > 1 && videoEl.videoHeight > 1) {
                setHasDecodedFrame(true);
            }
            tryPlayVideo();
        };

        const syncTrackState = () => {
            const videoTrack = stream.getVideoTracks().find(t => t.readyState === 'live');
            setIsRemoteVideoOff(!videoTrack || !videoTrack.enabled || videoTrack.muted);
            if (!videoTrack) setHasDecodedFrame(false);
            tryPlayVideo();
        };

        videoEl.addEventListener('loadedmetadata', handleLoadedData);
        videoEl.addEventListener('loadeddata', handleLoadedData);
        videoEl.addEventListener('canplay', handleLoadedData);
        videoEl.addEventListener('resize', handleLoadedData);
        stream.addEventListener('addtrack', syncTrackState);
        stream.addEventListener('removetrack', syncTrackState);

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.addEventListener('mute', syncTrackState);
            videoTrack.addEventListener('unmute', syncTrackState);
            videoTrack.addEventListener('ended', syncTrackState);
        }

        syncTrackState();

        return () => {
            videoEl.removeEventListener('loadedmetadata', handleLoadedData);
            videoEl.removeEventListener('loadeddata', handleLoadedData);
            videoEl.removeEventListener('canplay', handleLoadedData);
            videoEl.removeEventListener('resize', handleLoadedData);
            stream.removeEventListener('addtrack', syncTrackState);
            stream.removeEventListener('removetrack', syncTrackState);
            if (videoTrack) {
                videoTrack.removeEventListener('mute', syncTrackState);
                videoTrack.removeEventListener('unmute', syncTrackState);
                videoTrack.removeEventListener('ended', syncTrackState);
            }
        };
    }, [stream, forceVideoOff]);

    // Dedicated remote audio element so audio blocking never freezes video rendering
    useEffect(() => {
        if (isLocal) return;
        const audioEl = audioRef.current;
        if (!audioEl) return;

        if (!stream || stream.getAudioTracks().length === 0 || muted) {
            audioEl.srcObject = null;
            setAudioBlocked(false);
            return;
        }

        if (audioEl.srcObject !== stream) {
            audioEl.srcObject = stream;
        }
        audioEl.muted = false;

        const tryPlayAudio = () => {
            void audioEl.play()
                .then(() => setAudioBlocked(false))
                .catch((err) => {
                    if (err?.name === 'NotAllowedError') {
                        setAudioBlocked(true);
                    }
                });
        };

        tryPlayAudio();

        const onUserGesture = () => {
            if (audioEl.paused && audioEl.srcObject) {
                tryPlayAudio();
            }
        };
        window.addEventListener('pointerdown', onUserGesture);
        window.addEventListener('keydown', onUserGesture);

        return () => {
            window.removeEventListener('pointerdown', onUserGesture);
            window.removeEventListener('keydown', onUserGesture);
        };
    }, [stream, muted, isLocal, forceAudioOff]);

    const showDummy = forceVideoOff !== undefined ? forceVideoOff : isRemoteVideoOff;
    const isMicOn = forceAudioOff === false;
    const isSpeaking = useAudioActivity(stream, forceAudioOff || false);
    const waitingForFrame = !showDummy && !isLocal && !hasDecodedFrame;

    let borderClasses = "border-border shadow-soft";
    if (isMicOn) {
        if (isSpeaking) {
            borderClasses = "border-primary ring-2 ring-primary/45 transition-all duration-150";
        } else if (showDummy) {
            borderClasses = "border-primary/60 ring-1 ring-primary/20 transition-all duration-300";
        }
    }

    return (
        <div className={`relative rounded-xl overflow-hidden bg-muted border aspect-video w-full ${borderClasses}`}>
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover bg-background ${isLocal ? 'scale-x-[-1]' : ''} ${showDummy || waitingForFrame ? 'opacity-0' : 'opacity-100'}`}
            />
            {!isLocal && (
                <audio ref={audioRef} autoPlay playsInline className="hidden" />
            )}
            {onPin && (
                <div className="absolute top-2 right-2 z-20">
                    <button 
                        onClick={onPin}
                        title={isPinned ? "Unpin video" : "Pin video"}
                        className={`p-1.5 rounded-full transition-all backdrop-blur-md border shadow-sm ${
                            isPinned 
                            ? 'bg-primary border-primary text-primary-foreground' 
                            : 'bg-card/85 hover:bg-card border-border text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        <Pin size={14} className={isPinned ? "fill-current" : ""} />
                    </button>
                </div>
            )}
            {(showDummy || waitingForFrame) && (
                <div className="absolute inset-0 flex items-center justify-center bg-surface z-0">
                    <div className="relative z-10 flex flex-col items-center gap-2.5">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground shadow-soft">
                            {waitingForFrame ? <Video className="h-5 w-5 animate-pulse text-primary" /> : <VideoOff className="h-5 w-5" />}
                        </div>
                        <div className="rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground">
                            {waitingForFrame ? "Connecting camera…" : forceAudioOff ? "Camera & Mic off" : "Camera off"}
                        </div>
                    </div>
                </div>
            )}
            {!isLocal && audioBlocked && !muted && (
                <button
                    type="button"
                    onClick={() => {
                        void audioRef.current?.play().then(() => setAudioBlocked(false)).catch(() => undefined);
                    }}
                    className="absolute top-2 left-2 z-20 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-card/95 px-2.5 py-1 text-[11px] font-medium text-primary shadow-sm backdrop-blur-md transition hover:bg-primary hover:text-primary-foreground"
                >
                    <Volume2 size={12} />
                    Enable audio
                </button>
            )}
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
                <span className="bg-background/90 border border-border backdrop-blur-sm px-2 py-0.5 rounded-md text-xs text-foreground font-medium shadow-sm">
                    {label}
                </span>
            </div>
        </div>
    );
}

export function WebRTCManager({ roomId, users, userRole }: WebRTCManagerProps) {
    const {
        localStream,
        remoteStreams,
        setLocalStream,
        isAudioMuted,
        isVideoMuted,
        isScreenSharing,
        toggleAudio,
        toggleVideo,
        startScreenShare,
        stopScreenShare,
    } = useWebRTCStore();

    const peerConnections = useWebRTCStore(state => state.peerConnections);
    const currentUser = useAuthStore(state => state.user);
    const roomMembers = useWorkspaceStore(state => state.roomMembers);
    const [warningMessage, setWarningMessage] = React.useState<string | null>(null);
    const remoteVideoStates = useWebRTCStore(state => state.remoteVideoStates);
    const remoteAudioStates = useWebRTCStore(state => state.remoteAudioStates);
    const [pinnedTileId, setPinnedTileId] = React.useState<string | null>(null);

    // Clean up local real camera/mic tracks when leaving the room (avoid fake 1x1 black canvas tracks
    // which can overwrite real streams or stall remote video decoders).
    useEffect(() => {
        return () => {
            useWebRTCStore.getState().cleanupLocalMedia();
        };
    }, []);

    // Broadcast local media state whenever it changes (editors/owners only)
    useEffect(() => {
        if (!currentUser?.id || !canUseMedia(userRole || 'editor')) return;
        stompService.publish('/app/video.presence', {
            roomId,
            type: 'MEDIA_STATE',
            userId: currentUser.id,
            isVideoMuted,
            isAudioMuted
        });
    }, [isVideoMuted, isAudioMuted, roomId, currentUser?.id, userRole]);

    // Handle instant role downgrade to viewer
    useEffect(() => {
        if (!canUseMedia(userRole || 'editor')) {
            const state = useWebRTCStore.getState();
            if (!state.isAudioMuted) void state.toggleAudio();
            if (!state.isVideoMuted) void state.toggleVideo();
            if (state.isScreenSharing) {
                void state.stopScreenShare();
            }
        }
    }, [userRole]);

    // Build remote media participants from room-wide WebRTC connections, remote streams,
    // AND active-file Yjs awareness so tiles never disappear when users view different files.
    const onlineRemoteMediaUsers = React.useMemo(() => {
        const byId = new Map<string, { id: string; name: string }>();
        const memberById = new Map(roomMembers.map(m => [m.userId, m]));

        const considerUser = (userId: string, fallbackName?: string) => {
            if (!userId || userId === currentUser?.id) return;
            const member = memberById.get(userId);
            if (member && !canUseMedia(member.role)) return;
            if (!byId.has(userId)) {
                byId.set(userId, {
                    id: userId,
                    name: member?.username || fallbackName || `User ${userId.substring(0, 6)}`,
                });
            }
        };

        Object.keys(peerConnections).forEach((id) => considerUser(id));
        Object.keys(remoteStreams).forEach((id) => considerUser(id));
        (users || []).forEach((u) => {
            const member = memberById.get(u.id);
            if (member && canUseMedia(member.role)) {
                considerUser(u.id, u.name);
            }
        });

        return Array.from(byId.values());
    }, [peerConnections, remoteStreams, users, roomMembers, currentUser?.id]);

    const handleStartScreenShare = async () => {
        if (userRole === 'viewer') {
            setWarningMessage("Viewers are not allowed to share their screen.");
            setTimeout(() => setWarningMessage(null), 4000);
            return;
        }
        if (useWebRTCStore.getState().isRemoteScreenSharing) {
            setWarningMessage("Someone else is already sharing their screen!");
            setTimeout(() => setWarningMessage(null), 4000);
            return;
        }
        await startScreenShare(() => {
            stompService.publish('/app/video.presence', { roomId, type: 'SCREEN_SHARE_STOP' });
        });
        if (useWebRTCStore.getState().isScreenSharing) {
            stompService.publish('/app/video.presence', { roomId, type: 'SCREEN_SHARE_START' });
        }
    };

    const handleStopScreenShare = async () => {
        await stopScreenShare();
        stompService.publish('/app/video.presence', { roomId, type: 'SCREEN_SHARE_STOP' });
    };

    return (
        <div className="flex flex-col gap-4 h-full relative">
            {warningMessage && (
                <div className="w-full px-3 py-2 bg-destructive/10 text-destructive border border-destructive/25 rounded-lg text-xs font-medium text-center mb-1">
                    {warningMessage}
                </div>
            )}
            {/* Video Grid */}
            {canUseMedia(userRole || 'editor') && (
                <div className={`grid grid-cols-1 gap-3`}>
                    {[
                        {
                            id: 'local',
                            stream: localStream,
                            muted: true,
                            label: currentUser?.username || "You",
                            forceVideoOff: isVideoMuted,
                            forceAudioOff: isAudioMuted,
                            isLocal: true,
                        },
                        ...onlineRemoteMediaUsers.map((user) => {
                            const stream = remoteStreams[user.id];
                            const displayName = user.name || `User ${user.id.substring(0, 6)}`;
                            const isVideoOff = !stream || remoteVideoStates[user.id] !== false; 
                            const isAudioOff = !stream || remoteAudioStates[user.id] !== false;
                            return {
                                id: user.id,
                                stream: stream ?? null,
                                muted: remoteAudioStates[user.id] ?? false,
                                label: displayName,
                                forceVideoOff: isVideoOff,
                                forceAudioOff: isAudioOff,
                                isLocal: false,
                            };
                        })
                    ].sort((a, b) => {
                        if (a.id === pinnedTileId) return -1;
                        if (b.id === pinnedTileId) return 1;
                        if (a.isLocal) return -1;
                        if (b.isLocal) return 1;
                        return 0;
                    }).map(tile => (
                        <VideoTile
                            key={tile.id}
                            stream={tile.stream}
                            muted={tile.muted}
                            label={tile.label}
                            forceVideoOff={tile.forceVideoOff}
                            forceAudioOff={tile.forceAudioOff}
                            isLocal={tile.isLocal}
                            isPinned={pinnedTileId === tile.id}
                            onPin={() => setPinnedTileId(pinnedTileId === tile.id ? null : tile.id)}
                        />
                    ))}
                </div>
            )}
            {!canUseMedia(userRole || 'editor') ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-border bg-surface p-6 text-center">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
                        <Lock className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                        View-only access
                    </h3>
                    <p className="mt-1.5 max-w-[220px] text-xs leading-relaxed text-muted-foreground">
                        Camera, microphone, and screen sharing require editor or owner permission.
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-warning" />
                        Waiting for promotion
                    </span>
                </div>
            ) : (
                <div className="mt-auto flex justify-center gap-2.5 rounded-xl border border-border bg-surface p-2.5">
                    <button
                        type="button"
                        onClick={toggleAudio}
                        title={isAudioMuted ? 'Unmute microphone' : 'Mute microphone'}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg border transition ${
                            isAudioMuted
                                ? 'border-destructive/40 bg-destructive/15 text-destructive hover:bg-destructive/25'
                                : 'border-border bg-card text-foreground hover:bg-muted'
                        }`}
                    >
                        {isAudioMuted ? <MicOff size={17} /> : <Mic size={17} />}
                    </button>

                    <button
                        type="button"
                        onClick={toggleVideo}
                        title={isVideoMuted ? 'Turn on camera' : 'Turn off camera'}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg border transition ${
                            isVideoMuted
                                ? 'border-destructive/40 bg-destructive/15 text-destructive hover:bg-destructive/25'
                                : 'border-border bg-card text-foreground hover:bg-muted'
                        }`}
                    >
                        {isVideoMuted ? <VideoOff size={17} /> : <Video size={17} />}
                    </button>

                    <button
                        type="button"
                        onClick={isScreenSharing ? handleStopScreenShare : handleStartScreenShare}
                        title={isScreenSharing ? 'Stop sharing screen' : 'Share your screen'}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg border transition ${
                            isScreenSharing
                                ? 'border-primary/50 bg-primary text-primary-foreground hover:opacity-90'
                                : 'border-border bg-card text-foreground hover:bg-muted'
                        }`}
                    >
                        <MonitorUp size={17} />
                    </button>
                </div>
            )}

            {canUseMedia(userRole || 'editor') && (
                <p className="text-center text-[10px] text-muted-foreground/70 font-medium px-4 pb-1">
                    You control only your own media.
                </p>
            )}
        </div>
    );
}
