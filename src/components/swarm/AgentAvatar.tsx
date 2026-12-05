import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Volume2 } from "lucide-react";

export type AvatarMood = "idle" | "thinking" | "reading" | "writing" | "success";

/** Where the eyes glance for each mood (px offset). */
const GAZE: Record<AvatarMood, { x: number; y: number }[]> = {
  idle: [{ x: 0, y: 0 }],
  thinking: [
    { x: 2, y: -2 },
    { x: -2, y: -2 },
    { x: 0, y: -1 },
  ],
  reading: [
    { x: -2, y: 1 },
    { x: 0, y: 1 },
    { x: 2, y: 1 },
  ],
  writing: [
    { x: 0, y: 2 },
    { x: 1, y: 2 },
    { x: -1, y: 2 },
  ],
  success: [{ x: 0, y: 0 }],
};

export function AgentAvatar({ mood, active }: { mood: AvatarMood; active: boolean }) {
  const [blink, setBlink] = useState(false);
  const [gazeIndex, setGazeIndex] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(
        () => {
          setBlink(true);
          setTimeout(() => setBlink(false), 140);
          schedule();
        },
        3000 + Math.random() * 2000,
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setGazeIndex(0);
    const timer = setInterval(() => setGazeIndex((i) => i + 1), 900);
    return () => clearInterval(timer);
  }, [mood]);

  const gazes = GAZE[mood];
  const gaze = gazes[gazeIndex % gazes.length] ?? { x: 0, y: 0 };
  const happy = mood === "success";

  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-10 rounded-full bg-swarm-violet/25 blur-3xl" />
      <motion.div
        animate={happy ? { scale: [1, 1.12, 1] } : { scale: 1, y: active ? [0, -3, 0] : 0 }}
        transition={
          happy ? { duration: 0.5 } : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
        }
        className="relative flex size-24 items-center justify-center gap-3 rounded-[2rem] shadow-lg shadow-swarm-violet/30"
        style={{ background: "var(--gradient-swarm-avatar)" }}
      >
        {[0, 1].map((eye) => (
          <motion.span
            key={eye}
            animate={{
              x: gaze.x,
              y: gaze.y,
              scaleY: blink && !happy ? 0.1 : 1,
              height: happy ? 8 : 20,
              borderRadius: happy ? "999px 999px 2px 2px" : "999px",
            }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="block w-3 bg-swarm-eye"
          />
        ))}
      </motion.div>
      <span className="absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full border-2 border-swarm-violet bg-swarm text-swarm-text">
        {active && (
          <span className="absolute inset-0 animate-ping rounded-full border border-swarm-violet" />
        )}
        <Volume2 className="size-3.5" />
      </span>
    </div>
  );
}
