import { useEffect, useState } from "react";
import { maskText } from "../../shared/self-service";
import type { StagePhase, StageTheme, StageView } from "../../shared/stage";

export function Portrait({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState(false);
  return photo && !failed ? (
    <img
      className="stage-person-portrait"
      src={photo}
      alt=""
      onError={() => setFailed(true)}
    />
  ) : (
    <div
      className="stage-person-portrait stage-person-placeholder"
      aria-hidden="true"
    >
      {name.slice(0, 1)}
    </div>
  );
}

export default function PersonRoll({
  people,
  running,
  masked = true,
  phase = running ? "rolling" : "idle",
  theme = "arcade",
}: {
  people: StageView["participants"];
  running: boolean;
  masked?: boolean;
  phase?: StagePhase;
  theme?: StageTheme;
}) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let step = 0;
    const next = () => {
      if (cancelled) return;
      step++;
      setTick((value) => value + 1);
      // 滚动期采用街机高速节奏；减速期（重播/停奖前）平滑放慢间隔
      const delay =
        phase === "decelerating"
          ? Math.min(340, 85 + step * 26)
          : step < 6
            ? 125 - step * 9
            : 78;
      timer = setTimeout(next, delay);
    };
    timer = setTimeout(next, 90);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [running, phase]);

  const slotCount = Math.min(5, people.length);
  const samples = Array.from(
    { length: slotCount },
    (_, index) => people[((running ? tick : 0) + index * 3) % people.length],
  );
  if (!samples.length) return <p>当前没有符合条件的参与人员</p>;

  const focusIndex = running
    ? tick % slotCount
    : Math.floor(slotCount / 2);

  return (
    <div
      className={`stage-portrait-strip ${theme === "arcade" ? "arcade-roll-shell" : ""}`}
      data-running={running}
      data-phase={phase}
      data-testid="stage-portrait-strip"
    >
      {theme === "arcade" && (
        <>
          <div className="arcade-roll-hud" aria-hidden="true">
            <span className="arcade-roll-status">
              <i />
              {phase === "decelerating"
                ? "LOCKING TARGET · 正在锁定幸运儿"
                : running
                  ? "HIGH-SPEED SCAN · 能量轮盘高速检索中"
                  : "ARCADE MATRIX READY · 候奖池已就绪"}
            </span>
            <div className="arcade-roll-lights">
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} style={{ animationDelay: `${i * 0.07}s` }} />
              ))}
            </div>
          </div>
          <div className="arcade-scan-beam" aria-hidden="true" />
        </>
      )}
      <div className="stage-portrait-track">
        {samples.map((person, idx) => (
          <div
            key={`${person.id}-${idx}`}
            className={`stage-portrait-card ${theme === "arcade" && idx === focusIndex ? "arcade-focus-slot" : ""}`}
          >
            <Portrait key={person.photo} name={person.name} photo={person.photo} />
            <b>{masked ? maskText(person.name) : person.name}</b>
            {person.department && (
              <span className="arcade-roll-dept">{person.department}</span>
            )}
          </div>
        ))}
      </div>
      {theme === "arcade" && (
        <div className="arcade-energy-bar" aria-hidden="true">
          <i />
        </div>
      )}
    </div>
  );
}
