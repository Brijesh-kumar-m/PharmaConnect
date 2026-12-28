/* A responsive shop sign uses the pharmacy's actual display name and theme. */
export default function Shopfront({ name }: { name: string }) {
  const ink = "var(--deep)",
    accent = "var(--accent)",
    light = "var(--leaf)";
  const caption = name.length > 29 ? name.slice(0, 27) + "…" : name;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 372"
      className="shop-art"
      xmlns="http://www.w3.org/2000/svg"
    >
      <ellipse cx="356" cy="344" rx="283" ry="12" fill={accent} opacity=".13" />
      <circle cx="455" cy="148" r="125" fill="#ffda86" />
      <path
        d="M26 89h104c-4-14-17-22-30-18C86 38 46 47 50 76c-9-2-20 2-24 13ZM463 56h125q-7-21-29-15c-3-27-38-37-55-6-20-5-35 6-41 21Z"
        fill="#fff"
        opacity=".85"
      />
      <path
        d="M143 44q9-4 16 6 4-10 16-12m6 27q7-4 12 4 3-7 11-8"
        stroke={ink}
        fill="none"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <g fill={accent} opacity=".11">
        <path d="M42 336V211h47v-40h40v25h73v140ZM429 336V180h66v-38h53v55h38v139Z" />
        <path d="M89 164v-5h14v5h5v7H89z" />
      </g>
      {[
        [104, 272, 1],
        [553, 245, 1.2],
        [65, 298, 0.62],
        [585, 294, 0.68],
      ].map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <path
            d="M-38 0Q-57-23-39-50c-1-58 64-79 73-16 36 51 4 88-37 82Z"
            fill={i % 2 ? "#63b595" : "#8ed3ad"}
          />
          <path
            d="M0 65V-68M0-24l-21-18M0-9l21-21"
            stroke="#246859"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      ))}
      <path
        d="M28 340H615"
        stroke={ink}
        strokeWidth="3"
        opacity=".35"
        strokeLinecap="round"
      />
      <g strokeLinejoin="round" stroke={ink} strokeWidth="3">
        <path d="M153 114V67l32-13h275l28 13v47" fill="#fff6dc" />
        <rect x="146" y="67" width="349" height="70" rx="7" fill="#fffdf7" />
        <path d="M156 134h329v199H156z" fill="#fff5db" />
        <path d="M169 166h301v159H169z" fill="#b6e6d9" />
        <path d="M173 192h292v112H173z" fill="#ebf8ec" stroke="none" />
      </g>
      <path d="M182 79h13v13h13v13h-13v13h-13v-13h-13V92h13Z" fill={accent} />
      <text
        textAnchor="middle"
        x="344"
        y="106"
        fill={ink}
        fontSize={Math.min(26, 425 / caption.length)}
        fontWeight="850"
        letterSpacing="-.6"
      >
        {caption}
      </text>
      {[180, 393].map((x) => (
        <g key={x}>
          {[213, 245, 277].map((y, i) => (
            <g key={y}>
              {[0, 1, 2, 3, 4].map((j) => (
                <g key={j} transform={`translate(${x + 14 * j} ${y})`}>
                  <rect
                    y={-14 - ((j + i) % 3) * 3}
                    width="11"
                    height={14 + ((j + i) % 3) * 3}
                    rx="1.5"
                    fill={
                      ["#e69259", accent, "#ebbf4f", "#75baaa"][(i + j) % 4]
                    }
                  />
                  <path d="M1-9h9v4H1z" fill="white" />
                </g>
              ))}
              <rect x={x - 8} y={y} width="88" height="5" fill={ink} rx="2" />
            </g>
          ))}
        </g>
      ))}
      <path
        d="M169 175h302v23l-302-6zM175 180v104l85-104zm217 98 72-83v29l-44 54z"
        fill={ink}
        opacity=".10"
      />
      <g stroke={ink} strokeWidth="3" strokeLinejoin="round">
        <path d="M259 177h127v156H259z" fill={accent} />
        <path d="M270 192h105v130H270z" fill="#a9dcd1" />
        <path
          d="M271 290l76-98h22l-98 122zm0-49 38-49h21l-59 74Z"
          fill="white"
          stroke="none"
          opacity=".35"
        />
        <path d="M322 192v130M312 248v23m20-23v23" strokeLinecap="round" />
        <path d="M155 285h104v48H155zm231 0h99v48h-99z" fill={light} />
        <path d="M145 324h350v12H145Z" fill="#fff6db" />
        <path d="M244 331h155v11H244Z" fill="#b3cec4" />
      </g>
      <g strokeWidth="2.5" stroke={ink} strokeLinejoin="round">
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            d={`M${147 + 31.4 * i} 127h31.4L${128 + 34.85 * (i + 1)} 162v6a17.425 17.425 0 0 1-34.85 0v-6Z`}
            fill={i % 2 ? "#fff9e8" : accent}
          />
        ))}
        <path d="M128 162h383" strokeWidth="2" opacity=".55" />
      </g>
      <g transform="translate(491 90)">
        <path d="M0 5h42v29" stroke={ink} strokeWidth="5" fill="none" />
        <rect
          x="20"
          y="19"
          width="49"
          height="49"
          rx="10"
          fill={accent}
          stroke={ink}
          strokeWidth="3"
        />
        <path fill="#fff" d="M39 27h11v11h11v11H50v11H39V49H28V38h11Z" />
      </g>
      {[148, 490].map((x) => (
        <g key={x} transform={`translate(${x} 302)`}>
          <path
            fill="#258765"
            d="M0 4Q-39-1-35-40q20 3 26 24-9-27 7-50 21 22 9 50 8-20 26-24Q36-6 0 4"
          />
          <path
            d="M-24 0h48l-8 36h-32Z"
            fill="#e99156"
            stroke={ink}
            strokeWidth="2.5"
          />
          <rect
            x="-27"
            y="-4"
            width="54"
            height="10"
            rx="3"
            fill="#ffc781"
            stroke={ink}
            strokeWidth="2.5"
          />
        </g>
      ))}
    </svg>
  );
}
