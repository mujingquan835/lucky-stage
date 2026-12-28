import { useEffect, useState } from "react";
import type { StageTheme } from "../../shared/stage";
import "./live-support.css";

const PALETTES: Record<StageTheme, string[]> = {
  arcade: ["#00f0ff", "#ff2e93", "#ffd84d", "#a855f7", "#00f5a0", "#ffffff"],
  double11: ["#ff7538", "#ffd76a", "#68baff", "#b089e0"],
};

export function Confetti({
  trigger,
  theme = "arcade",
}: {
  trigger: boolean;
  theme?: StageTheme;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!trigger || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 3000);
    return () => clearTimeout(t);
  }, [trigger]);
  if (!visible) return null;
  const colors = PALETTES[theme];
  const count = theme === "arcade" ? 54 : 32;
  return (
    <>
      {theme === "arcade" && (
        <div className="arcade-flash-burst" aria-hidden="true" />
      )}
      <div
        className={`live-confetti ${theme === "arcade" ? "arcade-confetti" : ""}`}
        aria-hidden="true"
      >
        {Array.from({ length: count }, (_, i) => (
          <i
            key={i}
            style={{
              left: (i % 2 ? 92 + (i % 7) : 1 + (i % 7)) + "%",
              background: colors[i % colors.length],
              color: colors[i % colors.length],
              animationDelay: (i % 10) * 0.05 + "s",
              transform: `rotate(${i * 23}deg)`,
            }}
          />
        ))}
      </div>
    </>
  );
}

export function ArcadeCountdown({
  value,
  theme = "arcade",
}: {
  value: number;
  theme?: StageTheme;
}) {
  if (value <= 0 || value > 3) return null;
  return (
    <div
      className={`arcade-countdown-overlay ${theme === "double11" ? "classic-countdown" : ""}`}
      aria-live="assertive"
      data-testid="stage-countdown"
    >
      <div className="arcade-countdown-ring" key={value}>
        <strong>{value}</strong>
        <small>{value === 1 ? "GO!" : "READY"}</small>
      </div>
    </div>
  );
}
