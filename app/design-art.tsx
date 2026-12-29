import { useId } from "react";
// Scalable decorative illustrations shared by the real sites and layout previews.
export function GardenArt() {
  const shade = useId();
  return (
    <svg
      className="garden-art"
      aria-hidden="true"
      viewBox="0 0 510 368"
      fill="none"
    >
      <defs>
        <linearGradient id={shade} x2="1" y2=".15">
          <stop stopColor="#924a1b" />
          <stop offset=".18" stopColor="#cf7432" />
          <stop offset=".8" stopColor="#87401c" />
          <stop offset="1" stopColor="#64351d" />
        </linearGradient>
      </defs>
      <path d="M98 340V169a153 153 0 0 1 306 0v171Z" fill="#ebdcc5" />
      <circle cx="309" cy="113" r="65" fill="#fff4d9" />
      <ellipse
        cx="262"
        cy="327"
        rx="220"
        ry="17"
        fill="#5a4d2d"
        opacity=".13"
      />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? "translate(528 -22) scale(-.94 1.08)" : ""}>
          <path d="M204 320Q79 199 48 82" stroke="#3e6750" strokeWidth="3" />
          {[
            [70, 140, -54],
            [100, 195, -68],
            [145, 251, -72],
            [62, 122, 20],
            [90, 180, 26],
            [134, 236, 22],
          ].map(([x, y, r], j) => (
            <g key={j} transform={`translate(${x} ${y}) rotate(${r})`}>
              <path
                d="M0 0Q-44-42 0-94Q38-46 0 0"
                fill={["#437460", "#7d9866", "#295846"][j % 3]}
              />
              <path d="M0 0L-2-76" stroke="#c2cca3" strokeWidth="1.5" />
            </g>
          ))}
        </g>
      ))}
      <rect x="233" y="130" width="125" height="188" rx="4" fill="#fffdf4" />
      <path d="M358 130l27 12v176h-27" fill="#e1c9a6" />
      <path fill="var(--deep)" d="M233 251h125v67H233z" />
      <path
        d="M283 163h17v15h15v16h-15v16h-17v-16h-15v-16h15z"
        fill="#c78443"
      />
      <path d="M264 224h60M264 231h45" stroke="#dcc9ae" strokeWidth="4" />
      <path
        d="M164 125h70v29q30 5 30 37v105q0 20-20 20h-91q-20 0-20-20V191q0-32 31-37Z"
        fill={"url(#" + shade + ")"}
      />
      <rect x="156" y="104" width="86" height="35" rx="6" fill="#234c40" />
      {Array.from({ length: 13 }, (_, i) => (
        <path
          key={i}
          d={`M${162 + i * 6} 109v25`}
          stroke="#86a693"
          opacity=".6"
          strokeWidth="2"
        />
      ))}
      <path d="M133 195h131v89H133z" fill="#fdf5df" />
      <circle cx="198" cy="230" r="21" fill="#2d634e" />
      <path d="M198 219v22m-11-11h22" stroke="#fff" strokeWidth="7" />
      <path d="M171 263h54M179 271h38" stroke="#b6b99b" strokeWidth="3" />
      {[
        [273, 305, -23],
        [318, 307, 12],
      ].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <rect width="60" height="24" rx="12" fill="white" />
          <path
            d="M30 0H12a12 12 0 0 0 0 24h18"
            fill={i ? "#db8148" : "#77a68d"}
          />
        </g>
      ))}
    </svg>
  );
}
export function HospitalArt() {
  return (
    <svg className="wing-art" aria-hidden="true" viewBox="0 0 550 340">
      <circle cx="305" cy="180" r="156" fill="#ede3c9" />
      <path d="M4 306H546" stroke="var(--deep)" strokeWidth="2" />
      <path d="M85 305V142h145v163zm270 0V122h109v183z" fill="#dde8eb" />
      <path d="M183 305V57h158v248z" fill="white" />
      <path d="M341 57l40 18v230h-40z" fill="#92b4ca" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(0 ${i * 30})`}>
          <path
            d="M105 165h61M393 148h55M204 142h116"
            stroke="var(--deep)"
            strokeWidth="16"
          />
          {[121, 148, 226, 252, 278, 303, 413, 434].map((x) => (
            <path
              key={x}
              d={`M${x} ${x < 170 ? 157 : x > 400 ? 140 : 134}v16`}
              stroke="#e5ecee"
              strokeWidth="3"
            />
          ))}
        </g>
      ))}
      <path
        d="M254 72h16v14h14v16h-14v14h-16v-14h-14V86h14z"
        fill="var(--accent)"
      />
      <path d="M197 252h125v53H197z" fill="#7798af" />
      <path d="M224 255h72v50h-72z" fill="var(--deep)" />
      <path d="M260 256v48" stroke="white" strokeWidth="3" />
      <path d="M176 247h168v12H176z" fill="var(--accent)" />
      {[
        [67, 243],
        [469, 225],
        [500, 258],
        [126, 268],
      ].map(([x, y], i) => (
        <g key={i}>
          <ellipse
            cx={x}
            cy={y}
            rx={i > 1 ? 20 : 29}
            ry={i > 1 ? 24 : 50}
            fill={i % 2 ? "#599a8e" : "#236963"}
          />
          <path d={`M${x} ${y - 11}V305`} stroke="#294259" strokeWidth="4" />
        </g>
      ))}
    </svg>
  );
}
