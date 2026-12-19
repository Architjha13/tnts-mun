"use client";

import { useId, useRef, useState } from "react";
import { motion, useSpring, useReducedMotion } from "framer-motion";
import { Download } from "lucide-react";
import type { Draft } from "@/lib/applications";

function fit(label: string, limit: number) {
  return label.length > limit
    ? { textLength: 432, lengthAdjust: "spacingAndGlyphs" as const }
    : {};
}
function lines(input: string, limit: number, max: number) {
  let left = input.trim();
  const rows: string[] = [];
  while (left && rows.length < max - 1 && left.length > limit) {
    const cut = left.lastIndexOf(" ", limit);
    const end = cut >= limit * 0.6 ? cut : limit;
    rows.push(left.slice(0, end));
    left = left.slice(end).trim();
  }
  return [...rows, left];
}

function Credential({ data, code }: { data: Draft; code?: string }) {
  const prefix = useId().replace(/[^a-zA-Z0-9]/g, "");
  const name = lines(data.full_name || "Your name", 18, 2);
  const school = lines(data.institution || "Institution pending", 39, 2);
  const location =
    [data.city.trim(), data.state].filter(Boolean).join(", ") || "City / State";
  const serial = code || "TNTS-27-PENDING";
  const bars = Array.from(
    { length: 84 },
    (_, i) => 1 + ((serial.charCodeAt(i % serial.length) + 7 * i) % 4),
  );
  return (
    <svg
      className="passArt"
      viewBox="0 0 500 720"
      width="500"
      height="720"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={
        code ? "Sealed candidate credential" : "Live candidate credential"
      }
      fill="#f9f6ee"
      fontFamily="Arial, sans-serif"
    >
      <defs>
        <linearGradient id={prefix + "cardStock"} x2="1" y2="1">
          <stop stopColor="#252127" />
          <stop offset=".44" stopColor="#100e12" />
          <stop offset="1" stopColor="#1b161b" />
        </linearGradient>
        <linearGradient id={prefix + "foil"} x1="0" y1="0" x2="1" y2=".35">
          <stop stopColor="#84001a" />
          <stop offset=".5" stopColor="#ed102f" />
          <stop offset="1" stopColor="#a10626" />
        </linearGradient>
        <pattern
          id={prefix + "hatch"}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <path d="M0 0V8" stroke="white" strokeOpacity=".16" strokeWidth="3" />
        </pattern>
      </defs>
      <rect width="500" height="720" fill={"url(#" + prefix + "cardStock)"} />
      <g
        fill="none"
        stroke="#ed3447"
        strokeOpacity=".23"
        transform="translate(410 190)"
      >
        {Array.from({ length: 36 }, (_, i) => (
          <ellipse
            key={i}
            rx="68"
            ry="145"
            transform={"rotate(" + i * 5 + ")"}
          />
        ))}
      </g>
      <path d="M0 0H500V11H0Z" fill={"url(#" + prefix + "foil)"} />
      <svg x="31" y="31" width="94" height="45" viewBox="183 365 680 320">
        <image
          style={{ mixBlendMode: "screen" }}
          href="/images/tnts-logo.webp"
          width="1043"
          height="1043"
        />
      </svg>
      <g
        fontFamily="monospace"
        fontWeight="bold"
        fontSize="12"
        letterSpacing="2"
      >
        <text x="465" y="46" textAnchor="end">
          THE NEAR TOUCH SUMMIT
        </text>
        <text x="465" y="68" textAnchor="end" fill="#ff5367">
          DELHI // CHAPTER II
        </text>
      </g>
      <rect
        x="0"
        y="98"
        width="500"
        height="45"
        fill={"url(#" + prefix + "foil)"}
      />
      <rect
        x="356"
        y="98"
        width="144"
        height="45"
        fill={"url(#" + prefix + "hatch)"}
      />
      <text x="34" y="127" fontSize="16" letterSpacing="2" fontWeight="900">
        SECRETARIAT CANDIDATE
      </text>
      <text
        x="34"
        y="181"
        fill="#f9596c"
        fontFamily="monospace"
        fontSize="13"
        letterSpacing="1.6"
      >
        [ STATUS: {code ? "SUBMITTED" : "DRAFTING"} ]
      </text>
      {name.map((part, i) => (
        <text
          key={i}
          x="32"
          y={name.length === 1 ? 254 : 230 + 41 * i}
          fontSize={name.length === 1 ? 48 : 39}
          letterSpacing="-1.5"
          fontWeight="900"
          {...fit(part, name.length === 1 ? 15 : 19)}
        >
          {part}
        </text>
      ))}
      <text x="34" y="306" fontSize="18" fill="#e5dfe0" {...fit(location, 39)}>
        {location}
      </text>
      <path d="M34 334H466M34 444H466M34 525H466" stroke="#ffffff35" />
      {["INSTITUTION", "STRONGEST AREA", "PREFERRED DEPARTMENT"].map(
        (label, i) => (
          <text
            key={label}
            x="34"
            y={[365, 474, 556][i]}
            fontSize="12"
            fontWeight="700"
            fontFamily="monospace"
            letterSpacing="2"
            fill="#ff6474"
          >
            {label}
          </text>
        ),
      )}
      {school.map((part, i) => (
        <text
          key={i}
          x="34"
          y={395 + i * 24}
          fontSize="19"
          fontWeight="600"
          {...fit(part, 36)}
        >
          {part}
        </text>
      ))}
      <text x="34" y="506" fontSize="22" fontWeight="700">
        {data.strongest_area || "Awaiting selection"}
      </text>
      <text x="34" y="588" fontSize="22" fontWeight="700">
        {data.primary_department || "Awaiting selection"}
      </text>
      <path d="M0 614H500" stroke="#a69fa3" strokeDasharray="6 6" />
      <g fill="#f5f0ee">
        {bars.map((w, i) => (
          <rect
            key={i}
            x={34 + 2.92 * i}
            width={w * 0.56}
            y="637"
            height={i % 8 ? 37 : 41}
          />
        ))}
      </g>
      <text
        x="34"
        y="702"
        fontFamily="monospace"
        fontSize="14"
        letterSpacing="1.9"
      >
        {serial}
      </text>
      {code ? (
        <g transform="rotate(-6 383 666)">
          <rect
            x="300"
            y="637"
            width="166"
            height="53"
            fill="none"
            stroke="#ff354e"
            strokeWidth="3"
          />
          <text
            x="383"
            y="669"
            fontWeight="900"
            fontSize="15"
            fill="#ff4057"
            textAnchor="middle"
          >
            DOSSIER SEALED
          </text>
        </g>
      ) : (
        <text
          x="466"
          y="670"
          textAnchor="end"
          fontFamily="monospace"
          fontSize="14"
          letterSpacing="2"
          fill="#bbb6b8"
        >
          DRAFT // 27
        </text>
      )}
    </svg>
  );
}

// Rasterize the same self-contained pass with local artwork and no private contact fields.
async function savePass(svg: SVGSVGElement, code: string) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const logo = await fetch("/images/tnts-logo.webp");
  if (!logo.ok) throw Error();
  const reader = new FileReader();
  const url = await new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    logo.blob().then((b) => reader.readAsDataURL(b), reject);
  });
  copy.querySelector("image")!.setAttribute("href", url);
  const img = new Image();
  const src = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(copy)], {
      type: "image/svg+xml;charset=utf-8",
    }),
  );
  try {
    img.src = src;
    await img.decode();
    const board = document.createElement("canvas");
    board.width = 1500;
    board.height = 2160;
    board.getContext("2d")!.drawImage(img, 0, 0, board.width, board.height);
    const link = document.createElement("a");
    link.href = board.toDataURL("image/png");
    link.download = code + ".png";
    link.click();
  } finally {
    URL.revokeObjectURL(src);
  }
}

export function CandidatePass({ data, code }: { data: Draft; code?: string }) {
  const quiet = useReducedMotion();
  const x = useSpring(0),
    y = useSpring(0);
  const wrap = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  return (
    <div className="passHolder">
      <motion.div
        ref={wrap}
        className="passPrint"
        style={{ rotateX: x, rotateY: y, transformPerspective: 1050 }}
        onPointerMove={(e) => {
          if (quiet || e.pointerType !== "mouse" || code) return;
          const b = e.currentTarget.getBoundingClientRect();
          x.set(5 - (10 * (e.clientY - b.top)) / b.height);
          y.set((10 * (e.clientX - b.left)) / b.width - 5);
        }}
        onPointerLeave={() => {
          x.set(0);
          y.set(0);
        }}
      >
        <Credential data={data} code={code} />
      </motion.div>
      {code && (
        <>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setFailed(false);
              savePass(wrap.current!.querySelector("svg")!, code).catch(() =>
                setFailed(true),
              );
            }}
          >
            <Download /> Save Candidate Card
          </button>
          {failed && (
            <span role="alert">
              Download unavailable. Take a screenshot of your pass.
            </span>
          )}
        </>
      )}
    </div>
  );
}
