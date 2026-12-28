import { useEffect, useRef, useState } from "react";
import {
  applyRaceTick,
  type CompactTick,
  type KartArchetype,
  type Race,
} from "../../../shared/kart";
import type { StageKartCamera } from "../../../shared/stage";

export type KartRoomMeta = {
  activityName: string;
  requireRoster: boolean;
  giftId: string;
  giftName: string;
  winnerCount: number;
  cameraMode: StageKartCamera;
  raceSeq: number;
  awardedRaceSeq: number | null;
  awardedRoundId: string | null;
};

type Session = {
  code: string;
  secret?: string;
  name?: string;
  identifier?: string;
  archetype?: KartArchetype;
};
type WireMessage =
  | { type: "error"; error: string }
  | { type: "joined"; id: string; secret?: string }
  | { type: "state"; race: Race; meta?: KartRoomMeta }
  | { type: "t"; d: CompactTick };
type KartMessage =
  | { type: "error"; error: string }
  | { type: "joined"; id: string; secret?: string }
  | { type: "state"; race: Race; meta?: KartRoomMeta };

export function useRoom(
  session: Session | null,
  onMessage: (event: KartMessage) => void,
) {
  const receive = useRef(onMessage);
  receive.current = onMessage;
  const active = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!session) return;
    let retry: ReturnType<typeof setTimeout>;
    let stopped = false;
    let socket: WebSocket;
    let secret = session.secret;
    let cachedRace: Race | null = null;
    let cachedMeta: KartRoomMeta | undefined;
    const url = new URL("/kart-socket", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    function connect() {
      if (stopped) return;
      socket = new WebSocket(url);
      active.current = socket;
      socket.onopen = () =>
        socket.send(
          JSON.stringify({
            type: "join",
            code: session!.code,
            name: session!.name,
            ...(session!.identifier ? { identifier: session!.identifier } : {}),
            ...(session!.archetype ? { archetype: session!.archetype } : {}),
            secret,
          }),
        );
      socket.onmessage = ({ data }) => {
        if (stopped) return;
        const raw = JSON.parse(data) as WireMessage;
        if (raw.type === "joined") {
          secret = raw.secret ?? secret;
          setConnected(true);
          receive.current(raw);
          return;
        }
        if (raw.type === "state") {
          cachedRace = raw.race;
          if (raw.meta) cachedMeta = raw.meta;
          receive.current({ type: "state", race: raw.race, meta: cachedMeta });
          return;
        }
        if (raw.type === "t") {
          if (!cachedRace) return;
          applyRaceTick(cachedRace, raw.d);
          receive.current({
            type: "state",
            race: cachedRace,
            meta: cachedMeta,
          });
          return;
        }
        receive.current(raw);
      };
      socket.onclose = ({ code }) => {
        if (stopped) return;
        setConnected(false);
        if (code === 4001)
          receive.current({
            type: "error",
            error: "这个车手席位已在另一窗口连接",
          });
        else if (![1008, 4000].includes(code))
          retry = setTimeout(connect, 1000);
      };
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      active.current = null;
      socket.close(4000);
      setConnected(false);
    };
  }, [session?.code, session?.secret, session?.name, session?.identifier, session?.archetype]);
  return {
    connected,
    send(message: object) {
      const socket = active.current;
      if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 4096)
        socket.send(JSON.stringify(message));
    },
  };
}
