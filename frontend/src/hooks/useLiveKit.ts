"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import {
  Room,
  RoomEvent,
  Track,
  TrackPublication,
  ConnectionState,
  type RemoteTrack,
  type RemoteTrackPublication,
  type RemoteParticipant,
  type LocalVideoTrack,
  type LocalAudioTrack,
} from "livekit-client";

interface LiveKitConfig {
  roomName: string;
  token: string;
  serverUrl: string;
}

export interface RemoteTrackInfo {
  participantId: string;
  participantName: string;
  track: RemoteTrack;
}

export function useLiveKit() {
  const roomRef = useRef<Room | null>(null);
  const videoRef = useRef(true);
  const audioRef = useRef(true);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [lkConfig, setLkConfig] = useState<LiveKitConfig | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    ConnectionState.Disconnected
  );
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remoteTracks, setRemoteTracks] = useState<RemoteTrackInfo[]>([]);
  const [localVideoTrack, setLocalVideoTrack] = useState<LocalVideoTrack | null>(null);
  const [localAudioTrack, setLocalAudioTrack] = useState<LocalAudioTrack | null>(null);

  videoRef.current = videoEnabled;
  audioRef.current = audioEnabled;

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (roomRef.current) {
        roomRef.current.disconnect();
      }
    };
  }, []);

  const addRemoteTrack = useCallback(
    (track: RemoteTrack, participant: RemoteParticipant) => {
      console.log(
        "[LiveKit] addRemoteTrack: kind=%s participant=%s sid=%s source=%s",
        track.kind,
        participant.identity,
        track.sid,
        track.source
      );

      setRemoteTracks((prev) => {
        // Dedup by participant + track kind — store both audio and video per participant
        const exists = prev.find(
          (t) => t.participantId === participant.identity && t.track.kind === track.kind
        );
        if (exists) return prev;
        return [
          ...prev,
          {
            participantId: participant.identity,
            participantName: participant.name || participant.identity,
            track,
          },
        ];
      });
    },
    []
  );

  const removeRemoteTrack = useCallback((participant: RemoteParticipant) => {
    setRemoteTracks((prev) =>
      prev.filter((t) => t.participantId !== participant.identity)
    );
  }, []);

  // connectToRoom is STABLE
  const connectToRoom = useCallback(
    async (roomName: string, token: string, serverUrl?: string) => {
      // 只要不是前端开发端口(3000)，都走当前 host 的代理路径 /livekit-ws
      const isDevFrontend =
        typeof window !== "undefined" && window.location.port === "3000";
      const url = isDevFrontend
        ? (serverUrl
            ? serverUrl
            : `ws://${typeof window !== "undefined" ? window.location.hostname : "localhost"}:7880`)
        : `${typeof window !== "undefined" && window.location.protocol === "https:" ? "wss:" : "ws:"}//${typeof window !== "undefined" ? window.location.host : "localhost"}/livekit-ws`;

      console.log("[LiveKit] Connecting: url=%s room=%s", url, roomName);

      if (roomRef.current) {
        roomRef.current.disconnect();
      }
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }

      // Disable adaptiveStream to ensure video data flows immediately
      const room = new Room({ adaptiveStream: false });
      roomRef.current = room;

      room.on(RoomEvent.ConnectionStateChanged, (state) => {
        console.log("[LiveKit] ConnectionState:", state);
        setConnectionState(state);
      });

      // TrackSubscribed — primary event for remote video
      room.on(
        RoomEvent.TrackSubscribed,
        (track: RemoteTrack, _pub: RemoteTrackPublication, participant: RemoteParticipant) => {
          console.log(
            "[LiveKit] TrackSubscribed: kind=%s from=%s sid=%s",
            track.kind,
            participant.identity,
            track.sid
          );
          addRemoteTrack(track, participant);
        }
      );

      // TrackSubscriptionStatusChanged — fires when sub status changes
      room.on(
        RoomEvent.TrackSubscriptionStatusChanged,
        (pub: RemoteTrackPublication, status: TrackPublication.SubscriptionStatus, participant: RemoteParticipant) => {
          console.log(
            "[LiveKit] SubStatusChanged: kind=%s status=%s from=%s hasTrack=%s",
            pub.kind,
            status,
            participant.identity,
            !!pub.track
          );
          if (status === TrackPublication.SubscriptionStatus.Subscribed && pub.track) {
            addRemoteTrack(pub.track, participant);
          }
        }
      );

      room.on(
        RoomEvent.TrackUnsubscribed,
        (_track: RemoteTrack, _pub: RemoteTrackPublication, participant: RemoteParticipant) => {
          removeRemoteTrack(participant);
        }
      );

      room.on(
        RoomEvent.TrackPublished,
        (pub: RemoteTrackPublication, participant: RemoteParticipant) => {
          console.log(
            "[LiveKit] TrackPublished: kind=%s from=%s sub=%s hasTrack=%s",
            pub.kind,
            participant.identity,
            pub.isSubscribed,
            !!pub.track
          );
          if (pub.track && pub.isSubscribed) {
            addRemoteTrack(pub.track, participant);
          }
        }
      );

      room.on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
        removeRemoteTrack(participant);
      });

      room.on(RoomEvent.LocalTrackPublished, (pub) => {
        console.log("[LiveKit] LocalTrackPublished: kind=%s", pub.kind);
        if (pub.kind === Track.Kind.Video && pub.track) {
          setLocalVideoTrack(pub.track as LocalVideoTrack);
        }
        if (pub.kind === Track.Kind.Audio && pub.track) {
          setLocalAudioTrack(pub.track as LocalAudioTrack);
        }
      });

      room.on(RoomEvent.LocalTrackUnpublished, (pub) => {
        console.log("[LiveKit] LocalTrackUnpublished: kind=%s", pub.kind);
        if (pub.kind === Track.Kind.Video) {
          setLocalVideoTrack(null);
        }
        if (pub.kind === Track.Kind.Audio) {
          setLocalAudioTrack(null);
        }
      });

      room.on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
        console.log(
          "[LiveKit] ParticipantConnected: %s videoPubs=%d",
          participant.identity,
          participant.videoTrackPublications.size
        );
        // Scan and also subscribe to publication-level events
        participant.videoTrackPublications.forEach((pub) => {
          console.log(
            "[LiveKit]   pub: kind=%s hasTrack=%s sub=%s",
            pub.kind,
            !!pub.track,
            pub.isSubscribed
          );
          if (pub.track && pub.isSubscribed) {
            addRemoteTrack(pub.track, participant);
          }
        });
      });

      setLkConfig({ roomName, token, serverUrl: url });
      setError(null);
      setRemoteTracks([]);
      setLocalVideoTrack(null);
      setLocalAudioTrack(null);

      try {
        await room.connect(url, token);
        console.log(
          "[LiveKit] Connected. remoteParticipants=%d",
          room.remoteParticipants.size
        );

        // Scan all remote participants after connect
        room.remoteParticipants.forEach((participant) => {
          console.log(
            "[LiveKit] Scanning %s: videoPubs=%d totalPubs=%d",
            participant.identity,
            participant.videoTrackPublications.size,
            participant.trackPublications.size
          );
          participant.trackPublications.forEach((pub) => {
            console.log(
              "[LiveKit]   pub: kind=%s hasTrack=%s sub=%s status=%s sid=%s",
              pub.kind,
              !!pub.track,
              pub.isSubscribed,
              pub.subscriptionStatus,
              pub.trackSid
            );
            if (pub.track && pub.isSubscribed) {
              addRemoteTrack(pub.track, participant);
            }
          });
        });

        // Safety poll: check every 2s for tracks we might have missed
        pollTimerRef.current = setInterval(() => {
          if (!roomRef.current || roomRef.current !== room) {
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
            return;
          }
          room.remoteParticipants.forEach((participant) => {
            participant.trackPublications.forEach((pub) => {
              if (pub.track && pub.isSubscribed) {
                addRemoteTrack(pub.track, participant);
              }
            });
          });
        }, 2000);

        console.log(
          "[LiveKit] Enabling camera=%s mic=%s",
          videoRef.current,
          audioRef.current
        );
        try {
          await room.localParticipant.setCameraEnabled(videoRef.current);
          console.log("[LiveKit] Camera enabled successfully");
        } catch (e) {
          console.error("[LiveKit] Camera enable failed:", e);
        }
        try {
          await room.localParticipant.setMicrophoneEnabled(audioRef.current);
          console.log("[LiveKit] Microphone enabled successfully");
        } catch (e) {
          console.error("[LiveKit] Microphone enable failed:", e);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "LiveKit 连接失败";
        console.error("[LiveKit] Connection error:", msg);
        setError(msg);
      }
    },
    [addRemoteTrack, removeRemoteTrack]
  );

  const toggleVideo = useCallback(async () => {
    const next = !videoRef.current;
    setVideoEnabled(next);
    if (roomRef.current) {
      try {
        await roomRef.current.localParticipant.setCameraEnabled(next);
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleAudio = useCallback(async () => {
    const next = !audioRef.current;
    setAudioEnabled(next);
    if (roomRef.current) {
      try {
        await roomRef.current.localParticipant.setMicrophoneEnabled(next);
      } catch {
        // ignore
      }
    }
  }, []);

  const disconnect = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (roomRef.current) {
      roomRef.current.disconnect();
      roomRef.current = null;
    }
    setLkConfig(null);
    setError(null);
    setRemoteTracks([]);
    setLocalVideoTrack(null);
    setLocalAudioTrack(null);
  }, []);

  return {
    room: roomRef.current,
    lkConfig,
    connectionState,
    isConnected: connectionState === ConnectionState.Connected,
    videoEnabled,
    audioEnabled,
    error,
    remoteTracks,
    localVideoTrack,
    localAudioTrack,
    connectToRoom,
    toggleVideo,
    toggleAudio,
    disconnect,
  };
}
