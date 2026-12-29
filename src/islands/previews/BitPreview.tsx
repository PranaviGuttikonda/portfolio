import { useEffect, useRef, useState } from 'preact/hooks';

// Given: Bit's tab in the switcher and whether it's the one on the stage.
// Approach: three.js and the model load on the first visit to the tab, so the
//   rest of the page never pays for them. After that the scene stays mounted and
//   only draws while active. Without WebGL the panel falls back to a still line.

interface Nudge {
  icon: string;
  tag: string;
  text: string;
}

interface Stage {
  setActive: (on: boolean) => void;
  destroy: () => void;
}

export default function BitPreview({ active }: { active: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [nudge, setNudge] = useState<Nudge | null>(null);
  const [shown, setShown] = useState<Nudge | null>(null);
  const [failed, setFailed] = useState(false);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    if (!active || stage.current || failed || !box.current) return;
    let cancelled = false;
    import('../../lib/bit/stage.js')
      .then(({ mountBit }) => {
        if (cancelled || !box.current) return;
        stage.current = mountBit(box.current, { onNudge: setNudge });
        stage.current.setActive(activeRef.current);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => stage.current?.setActive(active), [active]);
  useEffect(() => () => stage.current?.destroy(), []);

  // Keep the last text while the bubble fades out.
  useEffect(() => {
    if (nudge) setShown(nudge);
  }, [nudge]);

  return (
    <div
      ref={box}
      class="bit"
      role="img"
      aria-label="Bit, a small grey robot with headphones, looking around and showing reminder bubbles"
    >
      {failed ? (
        <p class="bit__fallback">Bit needs WebGL to show up here.</p>
      ) : (
        <div class={`bit__bubble${nudge ? ' is-shown' : ''}`} aria-hidden="true">
          <small>{shown?.tag}</small>
          <b>{shown?.text}</b>
          <span>Done</span>
          <span>Open</span>
          <span>Later</span>
        </div>
      )}
    </div>
  );
}
