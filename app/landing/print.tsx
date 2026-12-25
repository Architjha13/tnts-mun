"use client";

import {
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type PanInfo,
} from "framer-motion";
import { useEffect, useRef, type RefObject, type PointerEvent } from "react";
import type { Member } from "@/src/data/secretariat";

export const printSpring = {
  type: "spring",
  stiffness: 290,
  damping: 29,
} as const;
export function thumb(person: Member) {
  return person.poster.replace("/secretariat/", "/secretariat/thumbs/");
}

// Coordinates refer to print centres. Slight overlaps leave a visible grip on every print.
const placements = [
  [12, 16, -6],
  [31, 18, 4],
  [51, 15, -3],
  [70, 19, 6],
  [89, 16, -4],
  [16, 39, 5],
  [35, 38, -4],
  [54, 42, 3],
  [72, 38, -5],
  [90, 41, 4],
  [10, 63, -4],
  [29, 61, 6],
  [48, 65, -5],
  [67, 61, 3],
  [87, 64, -6],
  [19, 84, 4],
  [40, 85, -2],
  [61, 84, 6],
  [82, 85, -4],
];
function placement(i: number, count: number) {
  const columns = count <= 6 ? 3 : 5;
  const [x, y, angle] = placements[i];
  if (count === placements.length)
    return { left: x + "%", top: y + "%", rotate: angle };
  const rows = Math.ceil(count / columns);
  const shift =
    i >= (rows - 1) * columns && count % columns
      ? (columns - (count % columns)) / 2
      : 0;
  return {
    left:
      (((i % columns) + shift + 0.5) * 100) / columns + (i % 2 ? 1 : -1) + "%",
    top: ((Math.floor(i / columns) + 0.5) * 100) / rows + angle * 0.55 + "%",
    rotate: angle,
  };
}

interface PrintProps {
  person: Member;
  position: number;
  count: number;
  depth: number;
  desk: boolean;
  phone: boolean;
  quiet: boolean;
  board: RefObject<HTMLDivElement | null>;
  select: () => void;
  inspect: () => void;
  next: () => void;
}
export function Print({
  person,
  position,
  count,
  depth,
  desk,
  phone,
  quiet,
  board,
  select,
  inspect,
  next,
}: PrintProps) {
  const front = depth === 0;
  const visible = desk || depth < 4;
  const { left, top, rotate } = placement(position, count);
  const spin = desk ? (phone ? 0 : rotate) : ([0, -4, 3, -2][depth] ?? 0);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotation = useTransform(x, [-640, 0, 640], [-34, 0, 34]);
  const rx = useSpring(0, printSpring),
    ry = useSpring(0, printSpring);
  const glint = useTransform(ry, [-8, 8], ["-64%", "64%"]);
  const dragging = useRef(false),
    flying = useRef(false);
  const resetTilt = () => {
    rx.set(0);
    ry.set(0);
  };
  function tilt(e: PointerEvent<HTMLButtonElement>) {
    if (
      quiet ||
      desk ||
      !front ||
      dragging.current ||
      flying.current ||
      e.pointerType !== "mouse"
    )
      return;
    const b = e.currentTarget.getBoundingClientRect();
    const angle = (t: number) => Math.max(-8, Math.min(8, 16 * t - 8));
    rx.set(-angle((e.clientY - b.top) / b.height));
    ry.set(angle((e.clientX - b.left) / b.width));
  }
  useEffect(() => {
    x.jump(0);
    y.jump(0);
    rx.jump(0);
    ry.jump(0);
    flying.current = dragging.current = false;
    return () => {
      x.stop();
      y.stop();
    };
  }, [desk, phone, count, x, y, rx, ry]);
  useEffect(() => {
    if (!desk && !front) {
      flying.current = false;
      x.jump(0);
      rx.jump(0);
      ry.jump(0);
    }
  }, [desk, front, x, rx, ry]);
  useEffect(() => {
    if (!desk || phone) return;
    const reset = () => {
      x.jump(0);
      y.jump(0);
    };
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, [desk, phone, x, y]);
  function toss({ offset, velocity }: PanInfo) {
    if (desk || !front || flying.current) return;
    if (
      Math.abs(offset.x) < 70 &&
      (Math.abs(velocity.x) < 460 || Math.abs(offset.x) < 14)
    ) {
      if (quiet) x.jump(0);
      else animate(x, 0, printSpring);
      return;
    }
    if (quiet) {
      x.jump(0);
      next();
      return;
    }
    flying.current = true;
    const distance = Math.sign(offset.x) * (innerWidth + 260);
    animate(x, distance, {
      duration: 0.35,
      ease: [0.32, 0.04, 0.64, 1],
      onComplete: () => {
        flying.current = false;
        next();
      },
    });
  }
  const movable = desk ? !phone : front;
  return (
    <motion.div
      layoutId={"tn-print-" + person.name}
      className="printMount"
      aria-hidden={!desk && !front}
      transition={quiet ? { duration: 0 } : printSpring}
      style={{
        ...(desk && !phone ? { left, top } : {}),
        zIndex: front ? 50 : desk ? position : count - depth,
        pointerEvents: !desk && !front ? "none" : "auto",
      }}
    >
      <motion.div
        className="printDepth"
        initial={false}
        animate={{
          rotate: spin,
          x: desk ? "0%" : (["0%", "-6%", "6%", "-2%"][depth] ?? "0%"),
          y: desk ? 0 : Math.min(depth, 3) * 12,
          scale: desk ? 1 : 1 - Math.min(depth, 3) * 0.019,
          opacity: visible ? 1 : 0,
        }}
        transition={
          quiet
            ? { duration: 0 }
            : {
                ...printSpring,
                opacity: { duration: 0.16, delay: !visible ? 0.17 : 0 },
              }
        }
      >
        <motion.button
          type="button"
          className={"printFace" + (front ? " chosenPrint" : "")}
          aria-label={
            (desk && !phone ? "Select " : "Enlarge ") +
            person.name +
            ", " +
            person.role
          }
          tabIndex={front || desk ? 0 : -1}
          style={{
            x,
            y,
            rotate: desk ? 0 : rotation,
            touchAction: desk ? (phone ? "manipulation" : "none") : "pan-y",
          }}
          drag={movable ? (desk ? true : "x") : false}
          dragConstraints={desk ? board : undefined}
          dragElastic={0}
          dragMomentum={false}
          onPointerDown={() => {
            dragging.current = false;
            if (desk) select();
          }}
          onDragStart={() => {
            dragging.current = true;
            resetTilt();
            if (desk) select();
          }}
          onDragEnd={(_, info) => {
            toss(info);
          }}
          onPointerMove={tilt}
          onPointerLeave={resetTilt}
          onDoubleClick={() => {
            if (desk && !phone) inspect();
          }}
          onClick={(e) => {
            if (e.detail && (dragging.current || flying.current)) return;
            if (!desk || phone || e.detail === 0) inspect();
            else select();
          }}
        >
          <motion.span
            className="printPaper"
            style={{ rotateX: rx, rotateY: ry, transformPerspective: 950 }}
          >
            <img
              src={visible ? person.poster : thumb(person)}
              alt={person.name + " | " + person.role}
              width="1080"
              height="1350"
              draggable={false}
              loading="lazy"
              decoding="async"
            />
            {/* Keep the first client render identical to the server on reduced-motion devices. */}
            {front && !desk && (
              <motion.span style={{ x: glint }} className="printGloss" />
            )}
          </motion.span>
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
