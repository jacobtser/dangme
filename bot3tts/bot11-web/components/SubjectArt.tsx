/**
 * Original illustrations for the game groups, drawn for Kwēnɔ̄kĩ́ (no third
 * party artwork, so no licence to track). Lagoon green, bead gold and salt
 * white, the same palette as the rest of the app.
 */

const LAGOON = "#0f5c56";
const LAGOON_LIGHT = "#4f978a";
const MIST = "#dcebe7";
const BEAD = "#d99a1e";
const BEAD_LIGHT = "#f5dda6";
const CLAY = "#b3562b";
const SALT = "#fbfcfa";
const INK = "#16201e";

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label} className="h-full w-full">
      <rect width="320" height="180" fill={MIST} />
      {children}
    </svg>
  );
}

function Speak() {
  return (
    <Frame label="Two speech bubbles: “I na mo si” (thank you) and a sound wave">
      <circle cx="250" cy="40" r="22" fill={BEAD_LIGHT} />
      <path d="M0 150 Q80 120 160 150 T320 145 V180 H0Z" fill={LAGOON_LIGHT} opacity="0.35" />
      <rect x="38" y="44" width="122" height="64" rx="18" fill={LAGOON} />
      <path d="M70 108 L62 132 L92 108Z" fill={LAGOON} />
      <text x="99" y="84" textAnchor="middle" fontFamily="Times New Roman, serif" fontSize="26" fill={SALT}>I na mo si</text>
      <rect x="168" y="82" width="110" height="56" rx="16" fill={SALT} stroke={LAGOON} strokeWidth="3" />
      <path d="M248 138 L258 158 L230 138Z" fill={SALT} stroke={LAGOON} strokeWidth="3" strokeLinejoin="round" />
      <g stroke={BEAD} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M196 102 v16" />
        <path d="M210 96 v28" />
        <path d="M224 92 v36" />
        <path d="M238 98 v24" />
        <path d="M252 104 v12" />
      </g>
    </Frame>
  );
}

function Words() {
  const tiles = [
    { x: 40, y: 58, c: "ɛ", f: LAGOON, t: SALT, r: -6 },
    { x: 102, y: 46, c: "ɔ", f: BEAD, t: INK, r: 4 },
    { x: 164, y: 60, c: "ŋ", f: SALT, t: LAGOON, r: -3 },
    { x: 226, y: 48, c: "ã́", f: CLAY, t: SALT, r: 7 },
  ];
  return (
    <Frame label="Letter tiles with Dangme letters">
      <rect x="20" y="132" width="280" height="12" rx="6" fill={LAGOON} opacity="0.25" />
      {tiles.map((tile) => (
        <g key={tile.c} transform={`rotate(${tile.r} ${tile.x + 26} ${tile.y + 30})`}>
          <rect x={tile.x + 4} y={tile.y + 6} width="52" height="60" rx="10" fill={INK} opacity="0.12" />
          <rect x={tile.x} y={tile.y} width="52" height="60" rx="10" fill={tile.f} stroke={LAGOON} strokeWidth="2" />
          <text x={tile.x + 26} y={tile.y + 42} textAnchor="middle" fontFamily="Times New Roman, serif" fontSize="34" fill={tile.t}>
            {tile.c}
          </text>
        </g>
      ))}
    </Frame>
  );
}

function Numbers() {
  const shell = (x: number, y: number, r: number) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <ellipse rx="22" ry="15" fill={SALT} stroke={BEAD} strokeWidth="3" />
      <path d="M-14 0 H14" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <g stroke={INK} strokeWidth="1.6" strokeLinecap="round">
        <path d="M-9 -3 v-3 M-3 -3 v-4 M3 -3 v-4 M9 -3 v-3 M-9 3 v3 M-3 3 v4 M3 3 v4 M9 3 v3" />
      </g>
    </g>
  );
  return (
    <Frame label="Cowrie shells and numbers">
      <circle cx="270" cy="34" r="20" fill={BEAD_LIGHT} />
      {shell(70, 120, -15)}
      {shell(118, 132, 10)}
      {shell(92, 92, 25)}
      <text x="210" y="112" textAnchor="middle" fontFamily="Andika, sans-serif" fontWeight="700" fontSize="64" fill={LAGOON}>
        1 2 3
      </text>
      <rect x="150" y="128" width="120" height="8" rx="4" fill={BEAD} />
    </Frame>
  );
}

function Grammar() {
  const blocks = [
    { x: 34, w: 70, label: "Ní ɔ", f: LAGOON, t: SALT },
    { x: 110, w: 86, label: "ngɛ", f: BEAD, t: INK },
    { x: 202, w: 84, label: "hi.", f: SALT, t: LAGOON },
  ];
  return (
    <Frame label="Word blocks joined into a sentence">
      <path d="M0 150 H320 V180 H0Z" fill={LAGOON} opacity="0.18" />
      {blocks.map((block, i) => (
        <g key={block.label}>
          <rect x={block.x} y={70 - i * 6} width={block.w} height="56" rx="10" fill={block.f} stroke={LAGOON} strokeWidth="2.5" />
          <text x={block.x + block.w / 2} y={106 - i * 6} textAnchor="middle" fontFamily="Times New Roman, serif" fontSize="30" fill={block.t}>
            {block.label}
          </text>
        </g>
      ))}
      <path d="M104 98 h6 M196 92 h6" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <text x="160" y="160" textAnchor="middle" fontFamily="Andika, sans-serif" fontSize="15" fill={INK} opacity="0.7">
        The thing is good.
      </text>
    </Frame>
  );
}

function Pictures() {
  return (
    <Frame label="A framed picture of a baobab tree at sunset">
      <rect x="64" y="22" width="192" height="136" rx="8" fill={SALT} stroke={LAGOON} strokeWidth="4" />
      <rect x="78" y="36" width="164" height="108" rx="4" fill={BEAD_LIGHT} />
      <circle cx="200" cy="72" r="16" fill={BEAD} />
      <path d="M78 122 Q130 106 180 120 T242 116 V144 H78Z" fill={LAGOON_LIGHT} />
      <path d="M128 144 V102 Q128 96 122 92 M128 104 Q138 94 150 92" stroke={CLAY} strokeWidth="7" fill="none" strokeLinecap="round" />
      <ellipse cx="128" cy="84" rx="30" ry="14" fill={LAGOON} />
      <ellipse cx="112" cy="90" rx="14" ry="8" fill={LAGOON} />
      <ellipse cx="148" cy="88" rx="16" ry="9" fill={LAGOON} />
    </Frame>
  );
}

function Puzzles() {
  const filled: Record<string, string> = { "0-1": "k", "1-1": "ɔ", "2-1": "ŋ", "1-0": "l", "1-2": "ɛ", "1-3": "a" };
  return (
    <Frame label="A crossword grid with Dangme letters">
      <g transform="translate(96 22)">
        {Array.from({ length: 4 }).map((_, row) =>
          Array.from({ length: 4 }).map((__, col) => {
            const key = `${row}-${col}`;
            const letter = filled[key];
            return (
              <g key={key}>
                <rect
                  x={col * 34}
                  y={row * 34}
                  width="34"
                  height="34"
                  fill={letter ? SALT : LAGOON}
                  stroke={LAGOON}
                  strokeWidth="2"
                />
                {letter ? (
                  <text x={col * 34 + 17} y={row * 34 + 25} textAnchor="middle" fontFamily="Times New Roman, serif" fontSize="22" fill={INK}>
                    {letter}
                  </text>
                ) : null}
              </g>
            );
          }),
        )}
      </g>
      <circle cx="262" cy="134" r="22" fill="none" stroke={BEAD} strokeWidth="6" />
      <path d="M278 150 l20 20" stroke={BEAD} strokeWidth="8" strokeLinecap="round" />
    </Frame>
  );
}

const ART: Record<string, () => React.ReactElement> = {
  speak: Speak,
  words: Words,
  numbers: Numbers,
  grammar: Grammar,
  sciences: Pictures,
  puzzles: Puzzles,
};

export default function SubjectArt({ subject }: { subject: string }) {
  const Art = ART[subject] ?? Words;
  return <Art />;
}
