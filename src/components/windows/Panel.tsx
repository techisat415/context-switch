import { motion, useDragControls } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
export function Panel({
  title,
  children,
  controls: buttons,
  icon = "▣",
}: {
  title: string;
  controls?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const controls = useDragControls();
  const ref = useRef<HTMLDivElement>(null);
  const [bounds, set] = useState({ left: 0, right: 0, top: 0, bottom: 0 });
  return (
    <motion.div
      ref={ref}
      className="panel"
      drag
      dragListener={false}
      dragControls={controls}
      dragConstraints={bounds}
      dragMomentum={false}
      dragElastic={0}
      onPointerDownCapture={() => {
        const el = ref.current!;
        for (const sibling of el.parentElement!.children)
          (sibling as HTMLElement).style.zIndex = "1";
        el.style.zIndex = "2";
      }}
    >
      <h2
        onPointerDown={(e) => {
          if (innerWidth < 800) return;
          const r = ref.current!.getBoundingClientRect();
          const { e: x, f: y } = new DOMMatrix(
            getComputedStyle(ref.current!).transform.replace("none", ""),
          );
          set({
            left: x - r.left + 8,
            right: x + innerWidth - r.right - 8,
            top: y - r.top + 68,
            bottom: y + innerHeight - r.bottom - 64,
          });
          controls.start(e);
        }}
      >
        <span>
          {icon}　{title}
        </span>
        <span onPointerDown={(e) => e.stopPropagation()}>{buttons}</span>
      </h2>
      {children}
    </motion.div>
  );
}
