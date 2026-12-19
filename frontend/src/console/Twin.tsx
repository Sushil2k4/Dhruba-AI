// Orthographic cutaway. Each unit is a stack of plates sharing the same
// isometric basis. The packet paths run from the generator into the API,
// then to the scrape target. Mode and the parent condition come from the lab.
export default function Twin({
  focus,
  flow,
  mode,
}: {
  focus: number;
  flow: boolean;
  mode: string;
}) {
  return (
    <svg
      className={"twin " + mode + (flow ? " transmitting" : "")}
      viewBox="0 0 900 370"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="alloy" x2="1" y2=".4">
          <stop stopColor="#405458" />
          <stop offset=".24" stopColor="#91a8a8" />
          <stop offset=".43" stopColor="#283f44" />
          <stop offset=".76" stopColor="#0c1618" />
          <stop offset="1" stopColor="#436367" />
        </linearGradient>
        <linearGradient id="lid" x2=".7" y2="1">
          <stop stopColor="#516668" />
          <stop offset=".28" stopColor="#1d3033" />
          <stop offset=".7" stopColor="#18282c" />
          <stop offset="1" stopColor="#709293" />
        </linearGradient>
        <pattern id="grid" width="90" height="45" patternUnits="userSpaceOnUse">
          <path
            d="M0 22.5 45 0 90 22.5 45 45Z"
            fill="none"
            stroke="#799393"
            strokeWidth=".65"
          />
        </pattern>
        <pattern id="vents" width="4" height="7" patternUnits="userSpaceOnUse">
          <path d="M0 0V7" stroke="#02090a" strokeWidth="3" />
        </pattern>
        <g id="plate">
          <path
            d="M-122 0v14l122 61 122-61V0"
            fill="url(#alloy)"
            stroke="#a6c3c5"
          />
          <path d="M-118 4v8L-3 70v-9ZM118 4v8L3 70v-9Z" fill="url(#vents)" />
          <path
            d="M-122 0 0-61 122 0 0 61Z"
            fill="url(#lid)"
            stroke="#dce6e1"
          />
          <path d="M-110 0 0-55 110 0 0 55Z" fill="#0f1b1e" stroke="#779497" />
          <path
            d="M-100 0 0-50 100 0 0 50Z"
            fill="url(#grid)"
            stroke="#526b70"
          />
          <path
            d="M-114 14 -3 70 113 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </g>
        <g id="chip">
          <use href="#plate" />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d="M-56 -19l-16 8m10-5 10 5m-19 7 37 19"
              fill="none"
              stroke="currentColor"
              transform={"translate(" + i * 7 + " " + i * 3.5 + ")"}
            />
          ))}
          <path
            d="M-64 -8 0 -40 64 -8v10L0 34 -64 2Z"
            fill="url(#alloy)"
            stroke="#a4b6b5"
          />
          <path
            d="M-64 -8 0 -40 64 -8 0 24Z"
            fill="currentColor"
            stroke="#eeeae2"
          />
          <path
            d="M-44 -8Q-10 -10 0 -30Q10 -10 44 -8Q10 -6 0 14Q-10 -6 -44 -8"
            fill="#0a1517"
          />
        </g>
        <path
          id="circuit"
          d="M142 240 L245 291 Q253 295 261 291 L450 198 L639 291 Q647 295 655 291 L758 240"
        />
        <radialGradient id="bed">
          <stop stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id="fade-grid">
          <ellipse cx="450" cy="204" rx="490" ry="205" fill="url(#bed)" />
        </mask>
      </defs>
      <rect width="900" height="370" fill="url(#grid)" mask="url(#fade-grid)" />
      {[-1, 0, 1].map((k) => (
        <g
          key={k}
          transform={
            "translate(" +
            (450 + 308 * k) +
            " 238) scale(" +
            (k ? 0.67 : 1.1) +
            ")"
          }
        >
          <ellipse
            rx="158"
            ry="82"
            fill="#080e10"
            stroke="currentColor"
            opacity=".62"
            strokeDasharray="3 6"
          />
          <ellipse
            rx="178"
            ry="92"
            fill="none"
            stroke="#b1cdcd"
            opacity=".55"
            strokeWidth=".6"
          />
        </g>
      ))}
      {[-2, -1, 0, 1, 2].map((n) => (
        <g key={n} transform={"translate(0 " + n * 7 + ")"}>
          <use
            href="#circuit"
            fill="none"
            stroke="currentColor"
            strokeOpacity=".55"
          />
          <use
            className="packet-flow"
            href="#circuit"
            fill="none"
            strokeWidth="2.7"
            stroke="currentColor"
            strokeDasharray="29 166"
            style={{ animationDelay: n * 0.71 + "s" }}
          />
        </g>
      ))}
      {[-1, 0, 1].map((k) => (
        <g
          key={k}
          transform={
            "translate(" +
            (450 + 308 * k) +
            " 233) scale(" +
            (k ? 0.71 : 1.04) +
            ")"
          }
        >
          <g
            className={
              "module " +
              (k === 0 ? "service " : "") +
              (k === focus ? "selected" : "")
            }
          >
            <use href="#plate" />
            <use href="#plate" y="-22" />
            <path
              className="riser"
              d="M-96 0V-120M96 0V-120M0 48V-72M-48 25V-95M48 25V-95"
              fill="none"
              stroke="currentColor"
              strokeDasharray="6 6"
            />
            {k === -1 ? (
              <g className="deck">
                <use href="#plate" y="-58" />
                {Array.from({ length: 7 }, (_, i) => (
                  <g
                    key={i}
                    transform={
                      "translate(" +
                      (i - 3) * 12 +
                      " " +
                      (-68 + (i - 3) * 6) +
                      ")"
                    }
                  >
                    <path
                      d="M-42 21V0L42-42V-21Z"
                      fill="url(#alloy)"
                      stroke="#c2d1d3"
                    />
                    <path
                      d="M-42 0L42 -42"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                  </g>
                ))}
              </g>
            ) : k === 1 ? (
              <g className="deck">
                {[-55, -90, -125].map((y) => (
                  <g key={y} transform={"translate(0 " + y + ")"}>
                    <path
                      d="M-85 0v17a85 40 0 0 0 170 0V0"
                      fill="url(#alloy)"
                      stroke="currentColor"
                    />
                    <ellipse
                      rx="85"
                      ry="40"
                      fill="url(#lid)"
                      stroke="#dbe5dc"
                      strokeWidth="2"
                    />
                    <ellipse
                      rx="62"
                      ry="28"
                      fill="#0c1d1e"
                      stroke="currentColor"
                      strokeDasharray="3 5"
                    />
                    <ellipse rx="32" ry="14" fill="currentColor" />
                  </g>
                ))}
              </g>
            ) : (
              <>
                <g className="middle">
                  <use href="#plate" y="-75" />
                </g>
                <g className="deck">
                  <use href="#chip" y="-135" />
                </g>
              </>
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}
