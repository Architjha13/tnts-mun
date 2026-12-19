import map from "@/lib/orbits.json";
export function Globe() {
  return (
    <div className="planetStage" aria-hidden="true">
      <div className="atmosphere" />
      <div className="planet">
        <img
          className="earth"
          alt=""
          width="1400"
          height="1400"
          fetchPriority="high"
          decoding="async"
          src="/images/globe.webp"
          srcSet="/images/globe-sm.webp 740w, /images/globe.webp 1400w"
          sizes="(max-width: 730px) 82vw, 42vw"
        />
        <svg viewBox="0 0 1000 1000" className="paths" fill="none">
          <defs>
            <radialGradient id="signal">
              <stop stopColor="white" />
              <stop offset=".17" stopColor="#fff7cb" />
              <stop offset=".28" stopColor="#ff6756" stopOpacity=".9" />
              <stop offset="1" stopColor="#ff0019" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="trail">
              <stop stopColor="#e60024" stopOpacity="0" />
              <stop offset=".35" stopColor="#ff4957" />
              <stop offset=".7" stopColor="#ff9c91" />
              <stop offset="1" stopColor="#fa021a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g stroke="url(#trail)" strokeWidth="1.5" opacity=".74">
            <path d="M-170 963Q516 994 1210 -180" />
            <path d="M-123 805Q530 1040 1150 -84" strokeDasharray="5 11" />
            <path d="M-164 738Q506 920 1223 -30" strokeWidth="2.1" />
            <path d="M-60 91Q463 -128 1163 700" strokeDasharray="4 9" />
            <path d="M-190 94Q302 -119 1240 719" />
          </g>
          {map.routes.map((d, i) => (
            <path
              key={d}
              d={d}
              stroke={i < 6 ? "#ffd1b7" : "#ff8d86"}
              strokeWidth={i < 6 ? 1.65 : 1.1}
              opacity={i < 6 ? 0.85 : 0.66}
            />
          ))}
          {map.routes.slice(0, 6).map((d, i) => (
            <path
              key={"pulse" + i}
              d={d}
              className="transfer"
              pathLength="100"
              strokeDasharray="8 100"
              strokeWidth="3"
              stroke="#fff8e6"
              style={{ animationDelay: i * -0.72 + "s" }}
            />
          ))}
          {map.points.map(([x, y], i) => (
            <g key={x + "-" + y} transform={"translate(" + x + " " + y + ")"}>
              <circle r={i === 0 ? 45 : 24} fill="url(#signal)" />
              <circle r={i === 0 ? 8 : 4} fill="white" />
              {i < 7 && (
                <circle
                  className="transmit"
                  style={{ animationDelay: -0.45 * i + "s" }}
                  r={i === 0 ? 16 : 8}
                  stroke="#ffadab"
                  strokeWidth="2"
                />
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
