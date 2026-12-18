// Deterministic illustration, independent of telemetry.
function noise(n: number) {
  const v = Math.sin(n * 73.43 + 2) * 34268.24;
  return v - Math.floor(v);
}
function Ridge({
  heights,
  ink,
  seed,
}: {
  heights: number[];
  ink: string;
  seed: number;
}) {
  const points = Array.from({ length: 801 }, (_, i) => {
    const pos = (i / 800) * (heights.length - 1),
      j = Math.floor(pos);
    let y = heights[j] + ((heights[j + 1] ?? 0) - heights[j]) * (pos - j);
    for (const size of [32, 16, 8, 4, 2, 1]) {
      const k = Math.floor(i / size),
        a = noise(k + size * seed),
        b = noise(k + size * seed + 1);
      y += (a + (b - a) * (i / size - k) - 0.5) * Math.pow(size, 0.72) * 1.9;
    }
    return [i * 2, Math.round(y)];
  });
  const path = "M" + points.join(" ") + "V650H0Z";
  return (
    <g>
      <path fill={ink} d={path} />
      <path
        stroke="white"
        strokeOpacity=".16"
        strokeWidth="1"
        d={points
          .map(
            ([x, y], i) =>
              "M" +
              x +
              " " +
              y +
              "l" +
              -50 * noise(i) +
              " " +
              Math.floor(noise(i) * noise(i + 9) * 64),
          )
          .join(" ")}
      />
    </g>
  );
}
const star =
  "M0 -78 5 -10 27 -27 10 -5 66 0 10 5 27 27 5 10 0 78 -5 10 -27 27 -10 5 -66 0 -10 -5 -27 -27 -5 -10Z";
export default function Sky() {
  return (
    <svg
      className="sky"
      aria-hidden
      viewBox="0 0 1600 620"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="mist" x1="0" y1="0" x2="0.25" y2="1">
          <stop stopColor="#c8dedb" />
          <stop offset=".65" stopColor="#fffbee" />
          <stop offset="1" stopColor="#c9dfd7" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#faf9f3" />
          <stop offset=".28" stopColor="#faf9f3" stopOpacity=".98" />
          <stop offset=".63" stopColor="#faf9f3" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="light">
          <stop stopColor="#fffef3" />
          <stop offset="1" stopColor="#fffef3" stopOpacity="0" />
        </radialGradient>
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".55"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <rect width="1600" height="620" fill="url(#mist)" />
      <circle cx="1180" cy="215" r="236" fill="url(#light)" />
      <g transform="translate(1180 215)" stroke="#246560" fill="none">
        {[58, 124, 172, 186, 263, 368, 475].map((r, i) => (
          <circle
            key={r}
            r={r}
            strokeWidth={i === 2 ? 1 : 0.6}
            opacity={i < 4 ? 0.52 : 0.32}
            strokeDasharray={i === 1 || i === 4 ? "2 5" : ""}
          />
        ))}
        {Array.from({ length: 120 }, (_, i) => (
          <path
            key={i}
            d={"M0 -173v" + (i % 5 === 0 ? -12 : -4)}
            transform={"rotate(" + i * 3 + ")"}
            opacity=".52"
          />
        ))}
        <path d="M-590 0H490M0 -250V456" strokeDasharray="4 6" opacity=".47" />
        <ellipse
          rx="383"
          ry="91"
          transform="rotate(-22)"
          strokeWidth=".85"
          opacity=".58"
        />
        <ellipse
          rx="310"
          ry="94"
          transform="rotate(29)"
          strokeWidth=".7"
          opacity=".35"
        />
        <g fill="#185b56" stroke="none">
          {Array.from({ length: 85 }, (_, i) => {
            const x = noise(i) * 970 - 530,
              y = noise(222 + i) * 440 - 220;
            return i % 8 === 0 ? (
              <path
                key={i}
                d={star}
                transform={"translate(" + x + " " + y + ") scale(.083)"}
              />
            ) : (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={noise(i + 83) * 1.65}
                opacity=".63"
              />
            );
          })}
        </g>
        <g fill="#fcfae9" strokeWidth="1.7">
          <circle cx="-166" cy="-45" r="4" />
          <circle cx="124" cy="0" r="3" />
          <circle cx="137" cy="104" r="4" />
        </g>
        <g className="orbit">
          <circle r="5" cx="0" cy="172" fill="#116960" />
        </g>
        <path d={star} fill="#105857" stroke="none" />
        <path
          d="M0 -78 0 0 5 -10M66 0H0L10 5M0 78V0L-5 10M-66 0H0L-10 -5"
          fill="#5c9991"
        />
        <circle r="6" fill="#fffbde" stroke="none" />
        <path d="M42 -40L92 -86h66" strokeWidth=".8" />
        <text
          x="101"
          y="-96"
          fontSize="12"
          fontFamily="monospace"
          letterSpacing="2"
          stroke="none"
          fill="#225b57"
        >
          POLARIS
        </text>
      </g>
      <Ridge
        seed={3}
        ink="#c7d9d1"
        heights={[
          590, 570, 549, 490, 478, 460, 408, 416, 351, 375, 336, 364, 324, 380,
          364, 310, 334,
        ]}
      />
      <Ridge
        seed={5}
        ink="#99bbb4"
        heights={[
          601, 600, 589, 570, 570, 490, 493, 465, 410, 460, 398, 423, 380, 396,
          348, 372, 316,
        ]}
      />
      <Ridge
        seed={11}
        ink="#64948f"
        heights={[
          620, 620, 620, 600, 540, 535, 507, 480, 516, 478, 426, 450, 478, 439,
          409, 411, 386,
        ]}
      />
      <Ridge
        seed={7}
        ink="#376c6b"
        heights={[
          660, 650, 631, 610, 615, 578, 546, 515, 530, 549, 518, 497, 511, 478,
          510, 455, 427,
        ]}
      />
      <Ridge
        seed={19}
        ink="#154546"
        heights={[
          660, 660, 650, 650, 630, 620, 604, 594, 576, 610, 571, 551, 540, 550,
          519, 498, 460,
        ]}
      />
      <rect
        width="1600"
        height="620"
        filter="url(#grain)"
        opacity=".21"
        style={{ mixBlendMode: "multiply" }}
      />
      <rect width="1600" height="620" fill="url(#fade)" />
    </svg>
  );
}
