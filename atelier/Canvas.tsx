import { type ReactNode, useEffect, useRef, useState } from "react";
import { Minus, Plus, Maximize2, Move } from "lucide-react";
export function Canvas({
  w,
  h,
  children,
  tools,
  drop,
}: {
  w: number;
  h: number;
  children: ReactNode;
  tools?: ReactNode;
  drop?: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState([900, 600]);
  const [zoom, set] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const pan = useRef<number[] | null>(null);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) =>
      resize([e.contentRect.width, e.contentRect.height]),
    );
    obs.observe(ref.current!);
    return () => obs.disconnect();
  }, []);
  const fit = Math.min((size[0] - 30) / w, (size[1] - 30) / h, 1.25);
  const ratio = Math.max(0.35, Math.min(2, Math.max(fit, 0.78) * zoom));
  function reset() {
    set(fit / Math.max(fit, 0.78));
    ref.current?.scrollTo(0, 0);
  }
  return (
    <div className="canvas">
      <div
        className="surface"
        onDoubleClick={(e) => {
          if (
            !drop ||
            !stage.current ||
            (e.target as Element).closest("button")
          )
            return;
          const box = stage.current.getBoundingClientRect();
          drop(
            Math.max(0, Math.round((e.clientX - box.left) / ratio - 95)),
            Math.max(0, Math.round((e.clientY - box.top) / ratio - 47)),
          );
        }}
        ref={ref}
        onPointerDown={(e) => {
          if (
            e.pointerType !== "mouse" ||
            (e.target as Element).closest("button,input,select")
          )
            return;
          const d = e.currentTarget;
          pan.current = [e.clientX, e.clientY, d.scrollLeft, d.scrollTop];
          d.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pan.current) {
            const [x, y, a, b] = pan.current;
            e.currentTarget.scrollTo(a + x - e.clientX, b + y - e.clientY);
          }
        }}
        onLostPointerCapture={() => (pan.current = null)}
      >
        <div
          className="center"
          style={{ minWidth: w * ratio + 24, minHeight: h * ratio + 24 }}
        >
          <div style={{ width: w * ratio, height: h * ratio }}>
            <div
              className="stage"
              ref={stage}
              style={{ width: w, height: h, transform: "scale(" + ratio + ")" }}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
      <div className="zoom">
        <span className="hint">
          <Move />
          {drop ? "Double-clic pour poser une fiche" : "Glisser pour déplacer"}
        </span>
        <button
          aria-label="Zoom arrière"
          disabled={ratio <= 0.36}
          onClick={() => set(zoom * 0.85)}
        >
          <Minus />
        </button>
        <button onClick={() => set(1)} title="Zoom initial">
          {Math.round(100 * ratio)} %
        </button>
        <button
          aria-label="Zoom avant"
          disabled={ratio >= 1.99}
          onClick={() => set(zoom * 1.15)}
        >
          <Plus />
        </button>
        <button aria-label="Tout cadrer" onClick={reset}>
          <Maximize2 />
        </button>
        {tools}
      </div>
    </div>
  );
}
