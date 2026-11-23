import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const project = join(root, "dangme");
const source = join(project, "source");

const VOWELS = [
  { base: "A", variants: ["A", "À", "Á", "Ã", "Ã̀", "Ã́", "Ā", "Ã̄"], key: "K_A" },
  { base: "E", variants: ["E", "È", "É", "Ē"], key: "K_E" },
  { base: "Ɛ", variants: ["Ɛ", "Ɛ̀", "Ɛ́", "Ɛ̃", "Ɛ̃̀", "Ɛ̃́", "Ɛ̄", "Ɛ̃̄"], key: "RALT K_E" },
  { base: "I", variants: ["I", "Ì", "Í", "Ĩ", "Ĩ̀", "Ĩ́", "Ī", "Ĩ̄"], key: "K_I" },
  { base: "O", variants: ["O", "Ò", "Ó", "Ō"], key: "K_O" },
  { base: "Ɔ", variants: ["Ɔ", "Ɔ̀", "Ɔ́", "Ɔ̃", "Ɔ̃̀", "Ɔ̃́", "Ɔ̄", "Ɔ̃̄"], key: "RALT K_O" },
  { base: "U", variants: ["U", "Ù", "Ú", "Ũ", "Ũ̀", "Ṹ", "Ū", "Ũ̄"], key: "K_U" },
];

const DEADKEYS = [
  { name: "grave", trigger: "[K_BKQUOTE]", index: 1 },
  { name: "acute", trigger: "[K_QUOTE]", index: 2 },
  { name: "tilde", trigger: "[SHIFT K_BKQUOTE]", index: 3 },
  { name: "tildegrave", trigger: "[RALT K_1]", index: 4 },
  { name: "tildeacute", trigger: "[RALT K_2]", index: 5 },
  { name: "macron", trigger: "[RALT K_BKQUOTE]", index: 6 },
  { name: "tildemacron", trigger: "[RALT K_3]", index: 7 },
];

const keyForDeadkey = (group, deadkey) => {
  if (group.base === "E" || group.base === "O") {
    if (deadkey.name === "grave") return group.variants[1];
    if (deadkey.name === "acute") return group.variants[2];
    if (deadkey.name === "macron") return group.variants[3];
    return null;
  }
  return group.variants[deadkey.index] ?? null;
};

const withModifiers = (key, modifiers) => {
  if (key.startsWith("RALT ")) return `RALT ${modifiers} ${key.slice(5)}`;
  return `${modifiers} ${key}`;
};

const lower = (value) => value.toLowerCase();
const upper = (value) => value.toUpperCase();

const lines = [];
lines.push(`store(&VERSION) '10.0'`);
lines.push(`store(&NAME) 'Dangme'`);
lines.push(`store(&COPYRIGHT) '2026 Dangme Language Project'`);
lines.push(`store(&MESSAGE) 'Dangme keyboard with tones, nasal vowels and currency symbols.'`);
lines.push(`store(&TARGETS) 'any'`);
lines.push(`store(&KEYBOARDVERSION) '1.0'`);
lines.push(`store(&BITMAP) 'cowry.bmp'`);
lines.push(`store(&LAYOUTFILE) 'dangme.keyman-touch-layout'`);
lines.push("");
lines.push(`begin Unicode > use(main)`);
lines.push("");
lines.push(`group(main) using keys`);
lines.push("");

// Dead keys must be matched before the plain vowel rules.
for (const deadkey of DEADKEYS) {
  lines.push(`c ${deadkey.name} dead key`);
  for (const group of VOWELS) {
    const variant = keyForDeadkey(group, deadkey);
    if (!variant) continue;
    const lowerVariant = lower(variant);
    const upperVariant = upper(variant);
    lines.push(`dk(${deadkey.name}) + [${withModifiers(group.key, "NCAPS")}] > '${lowerVariant}'`);
    lines.push(`dk(${deadkey.name}) + [${withModifiers(group.key, "SHIFT NCAPS")}] > '${upperVariant}'`);
    lines.push(`dk(${deadkey.name}) + [${withModifiers(group.key, "CAPS")}] > '${upperVariant}'`);
  }
  lines.push(`dk(${deadkey.name}) + [K_BKSP] > nul`);
  lines.push(`dk(${deadkey.name}) + [K_SPACE] > ' '`);
  lines.push(`dk(${deadkey.name}) + [K_ENTER] > U+000A`);
  lines.push("");
}

// Dead-key triggers.
for (const deadkey of DEADKEYS) {
  lines.push(`+ ${deadkey.trigger} > dk(${deadkey.name})`);
}
lines.push("");

// Plain QWERTY letters. Vowels are included here so every letter has a
// consistent lower/upper/Caps Lock rule.
for (const char of "abcdefghijklmnopqrstuvwxyz") {
  const key = `K_${char.toUpperCase()}`;
  lines.push(`+ [${withModifiers(key, "NCAPS")}] > '${char}'`);
  lines.push(`+ [${withModifiers(key, "SHIFT NCAPS")}] > '${char.toUpperCase()}'`);
  lines.push(`+ [${withModifiers(key, "CAPS")}] > '${char.toUpperCase()}'`);
}
lines.push("");

// Dangme letters that are not on the base QWERTY layout.
for (const [key, lowerChar, upperChar] of [
  ["RALT K_E", "ɛ", "Ɛ"],
  ["RALT K_O", "ɔ", "Ɔ"],
  ["RALT K_N", "ŋ", "Ŋ"],
]) {
  lines.push(`+ [${withModifiers(key, "NCAPS")}] > '${lowerChar}'`);
  lines.push(`+ [${withModifiers(key, "SHIFT NCAPS")}] > '${upperChar}'`);
  lines.push(`+ [${withModifiers(key, "CAPS")}] > '${upperChar}'`);
}
lines.push("");

// Currency and arrows.
for (const [key, value] of [
  ["RALT K_4", "₵"],
  ["RALT K_5", "¢"],
  ["RALT K_6", "¤"],
  ["RALT K_7", "₦"],
  ["RALT K_8", "₲"],
  ["RALT K_9", "→"],
  ["RALT K_0", "↔"],
]) {
  lines.push(`+ [${key}] > '${value}'`);
}
lines.push("");

// Digits, space and enter.
for (let number = 0; number <= 9; number += 1) {
  lines.push(`+ [K_${number}] > '${number}'`);
}
lines.push(`+ [K_SPACE] > ' '`);
lines.push(`+ [K_ENTER] > U+000A`);
lines.push(`+ [K_TAB] > U+0009`);
lines.push("");

mkdirSync(source, { recursive: true });
writeFileSync(join(source, "dangme.kmn"), lines.join("\n"), "utf8");

/* ---------------------------------------------------------------- Touch --- */

const touchKey = (id, text, extra = {}) => ({ id, text, ...extra });
const row = (id, keys) => ({ id, key: keys });

const letterRow = (chars, shift = false) =>
  row(
    1,
    chars.split("").map((char) =>
      touchKey(
        `K_${char.toUpperCase()}`,
        shift ? char.toUpperCase() : char.toLowerCase(),
      ),
    ),
  );

const eLongpressLower = ["e", "è", "é", "ē", "ɛ", "ɛ̀", "ɛ́", "ɛ̃", "ɛ̃̀", "ɛ̃́", "ɛ̄", "ɛ̃̄"];
const oLongpressLower = ["o", "ò", "ó", "ō", "ɔ", "ɔ̀", "ɔ́", "ɔ̃", "ɔ̃̀", "ɔ̃́", "ɔ̄", "ɔ̃̄"];
const eLongpressUpper = ["E", "È", "É", "Ē", "Ɛ", "Ɛ̀", "Ɛ́", "Ɛ̃", "Ɛ̃̀", "Ɛ̃́", "Ɛ̄", "Ɛ̃̄"];
const oLongpressUpper = ["O", "Ò", "Ó", "Ō", "Ɔ", "Ɔ̀", "Ɔ́", "Ɔ̃", "Ɔ̃̀", "Ɔ̃́", "Ɔ̄", "Ɔ̃̄"];

const defaultRows = [
  row(1, [
    touchKey("K_Q", "q"),
    touchKey("K_W", "w"),
    touchKey("K_E", "e", { sk: eLongpressLower.map((text, i) => ({ text, id: `T_E_SK_${i}` })) }),
    touchKey("K_R", "r"),
    touchKey("K_T", "t"),
    touchKey("K_Y", "y"),
    touchKey("K_U", "u"),
    touchKey("K_I", "i"),
    touchKey("K_O", "o", { sk: oLongpressLower.map((text, i) => ({ text, id: `T_O_SK_${i}` })) }),
    touchKey("K_P", "p"),
  ]),
  row(2, [
    touchKey("K_A", "a"),
    touchKey("K_S", "s"),
    touchKey("K_D", "d"),
    touchKey("K_F", "f"),
    touchKey("K_G", "g"),
    touchKey("K_H", "h"),
    touchKey("K_J", "j"),
    touchKey("K_K", "k"),
    touchKey("K_L", "l"),
  ]),
  row(3, [
    touchKey("K_SHIFT", "*Shift*", { sp: 2, nextlayer: "shift", width: 150 }),
    touchKey("K_Z", "z"),
    touchKey("K_X", "x"),
    touchKey("K_C", "c"),
    touchKey("K_V", "v"),
    touchKey("K_B", "b"),
    touchKey("K_N", "n"),
    touchKey("K_M", "m"),
    touchKey("T_ENG", "ŋ"),
    touchKey("K_BKSP", "*BkSp*", { sp: 1, width: 150 }),
  ]),
  row(4, [
    touchKey("K_NUMLOCK", "123", { sp: 4, nextlayer: "numeric", width: 140 }),
    touchKey("T_ACCENTS", "Á", { nextlayer: "accents", width: 140 }),
    touchKey("K_LOPT", "*Menu*", { sp: 1, width: 120 }),
    touchKey("K_SPACE", " ", { sp: 6, width: 500 }),
    touchKey("K_ENTER", "*Enter*", { sp: 1, width: 150 }),
  ]),
];

const shiftRows = [
  row(1, [
    touchKey("K_Q", "Q"),
    touchKey("K_W", "W"),
    touchKey("K_E", "E", { sk: eLongpressUpper.map((text, i) => ({ text, id: `T_E_SHIFT_SK_${i}` })) }),
    touchKey("K_R", "R"),
    touchKey("K_T", "T"),
    touchKey("K_Y", "Y"),
    touchKey("K_U", "U"),
    touchKey("K_I", "I"),
    touchKey("K_O", "O", { sk: oLongpressUpper.map((text, i) => ({ text, id: `T_O_SHIFT_SK_${i}` })) }),
    touchKey("K_P", "P"),
  ]),
  row(2, [
    touchKey("K_A", "A"),
    touchKey("K_S", "S"),
    touchKey("K_D", "D"),
    touchKey("K_F", "F"),
    touchKey("K_G", "G"),
    touchKey("K_H", "H"),
    touchKey("K_J", "J"),
    touchKey("K_K", "K"),
    touchKey("K_L", "L"),
  ]),
  row(3, [
    touchKey("K_SHIFT", "*Shift*", { sp: 2, nextlayer: "default", width: 150 }),
    touchKey("K_Z", "Z"),
    touchKey("K_X", "X"),
    touchKey("K_C", "C"),
    touchKey("K_V", "V"),
    touchKey("K_B", "B"),
    touchKey("K_N", "N"),
    touchKey("K_M", "M"),
    touchKey("T_ENG", "Ŋ"),
    touchKey("K_BKSP", "*BkSp*", { sp: 1, width: 150 }),
  ]),
  row(4, [
    touchKey("K_NUMLOCK", "123", { sp: 4, nextlayer: "numeric", width: 140 }),
    touchKey("T_ACCENTS", "Á", { nextlayer: "accents", width: 140 }),
    touchKey("K_LOPT", "*Menu*", { sp: 1, width: 120 }),
    touchKey("K_SPACE", " ", { sp: 6, width: 500 }),
    touchKey("K_ENTER", "*Enter*", { sp: 1, width: 150 }),
  ]),
];

const numericRows = [
  row(1, ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((n) => touchKey(`K_${n}`, n))),
  row(2, [
    touchKey("T_HYPHEN", "-"),
    touchKey("T_SLASH", "/"),
    touchKey("T_COLON", ":"),
    touchKey("T_SEMICOLON", ";"),
    touchKey("T_LPAREN", "("),
    touchKey("T_RPAREN", ")"),
    touchKey("T_CEDI", "₵"),
    touchKey("T_AMP", "&"),
    touchKey("T_AT", "@"),
    touchKey("K_QUOTE", '"'),
  ]),
  row(3, [
    touchKey("T_SYMBOLS", "#+=", { sp: 5, nextlayer: "symbols", width: 160 }),
    touchKey("K_PERIOD", "."),
    touchKey("K_COMMA", ","),
    touchKey("T_QUESTION", "?"),
    touchKey("T_EXCLAMATION", "!"),
    touchKey("T_APOSTROPHE", "’"),
    touchKey("K_BKSP", "*BkSp*", { sp: 1, width: 160 }),
  ]),
  row(4, [
    touchKey("T_ABC", "ABC", { nextlayer: "default", width: 160 }),
    touchKey("K_LOPT", "*Menu*", { sp: 1, width: 120 }),
    touchKey("K_SPACE", " ", { sp: 6, width: 550 }),
    touchKey("K_ENTER", "*Enter*", { sp: 1, width: 150 }),
  ]),
];

const symbolRows = [
  row(1, ["₵", "¢", "¤", "₦", "₲", "€", "£", "¥", "•", "°"].map((s, i) => touchKey(`T_SYM_${i}`, s))),
  row(2, ["[", "]", "{", "}", "#", "%", "^", "*", "+", "="].map((s, i) => touchKey(`T_SYM2_${i}`, s))),
  row(3, [
    touchKey("T_123", "123", { sp: 4, nextlayer: "numeric", width: 160 }),
    touchKey("T_SYM2_10", "_"),
    touchKey("T_SYM2_11", "\\"),
    touchKey("T_SYM2_12", "|"),
    touchKey("T_SYM2_13", "~"),
    touchKey("T_SYM2_14", "→"),
    touchKey("T_SYM2_15", "↔"),
    touchKey("K_BKSP", "*BkSp*", { sp: 1, width: 160 }),
  ]),
  row(4, [
    touchKey("T_ABC2", "ABC", { nextlayer: "default", width: 160 }),
    touchKey("K_LOPT", "*Menu*", { sp: 1, width: 120 }),
    touchKey("K_SPACE", " ", { sp: 6, width: 550 }),
    touchKey("K_ENTER", "*Enter*", { sp: 1, width: 150 }),
  ]),
];

const LONGPRESS_VOWELS = new Set(["Ɛ", "Ɔ"]);

const accentRows = (groups, includeMore = false) => {
  const rows = [];
  for (const group of groups) {
    const variantsLower = group.variants.map((variant) => variant.toLowerCase());
    const baseKey = touchKey(
      `T_ACCENT_${group.base}_BASE`,
      variantsLower[0],
      {
        width: 100,
        ...(LONGPRESS_VOWELS.has(group.base)
          ? { sk: variantsLower.map((text, index) => ({ text, id: `T_ACCENT_${group.base}_SK_${index}` })) }
          : {}),
      },
    );
    rows.push(
      row(rows.length + 1, [
        baseKey,
        ...variantsLower.slice(1).map((text, index) =>
          touchKey(`T_ACCENT_${group.base}_${index + 1}`, text, { width: 100 }),
        ),
      ]),
    );
  }
  rows.push(
    row(rows.length + 1, [
      touchKey("T_ABC3", "ABC", { nextlayer: "default", width: 120 }),
      includeMore
        ? touchKey("T_ACCENTS2", "More", { nextlayer: "accents2", width: 120 })
        : touchKey("T_ACCENTS1", "Back", { nextlayer: "accents", width: 120 }),
      touchKey("K_LOPT", "*Menu*", { sp: 1, width: 100 }),
      touchKey("K_SPACE", " ", { sp: 6, width: 360 }),
      touchKey("K_ENTER", "*Enter*", { sp: 1, width: 120 }),
      touchKey("K_BKSP", "*BkSp*", { sp: 1, width: 120 }),
    ]),
  );
  return rows;
};

const touch = {
  phone: {
    displayUnderlying: false,
    layer: [
      { id: "default", row: defaultRows },
      { id: "shift", row: shiftRows },
      { id: "numeric", row: numericRows },
      { id: "symbols", row: symbolRows },
      { id: "accents", row: accentRows(VOWELS.slice(0, 4), true) },
      { id: "accents2", row: accentRows(VOWELS.slice(4), false) },
    ],
  },
};

writeFileSync(join(source, "dangme.keyman-touch-layout"), JSON.stringify(touch, null, 2), "utf8");

/* -------------------------------------------------------------- Package --- */

writeFileSync(
  join(project, "dangme.kpj"),
  `<?xml version="1.0" encoding="utf-8"?>
<KeymanDeveloperProject>
  <Options>
    <BuildPath>$PROJECTPATH\\build</BuildPath>
    <CompilerWarningsAsErrors>False</CompilerWarningsAsErrors>
    <WarnDeprecatedCode>True</WarnDeprecatedCode>
    <CheckFilenameConventions>False</CheckFilenameConventions>
    <ProjectType>keyboard</ProjectType>
  </Options>
  <Files>
    <File>
      <ID>id_dangme_kmn</ID>
      <Filename>dangme.kmn</Filename>
      <Filepath>source\\dangme.kmn</Filepath>
      <FileVersion>1.0</FileVersion>
      <FileType>.kmn</FileType>
      <Details>
        <Name>Dangme</Name>
        <Copyright>2026 Dangme Language Project</Copyright>
        <Message>Dangme keyboard with tones, nasal vowels and currency symbols.</Message>
      </Details>
    </File>
    <File>
      <ID>id_dangme_kps</ID>
      <Filename>dangme.kps</Filename>
      <Filepath>source\\dangme.kps</Filepath>
      <FileVersion></FileVersion>
      <FileType>.kps</FileType>
      <Details>
        <Name>Dangme</Name>
        <Copyright>2026 Dangme Language Project</Copyright>
      </Details>
    </File>
  </Files>
</KeymanDeveloperProject>
`,
  "utf8",
);

writeFileSync(
  join(source, "readme.htm"),
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Dangme keyboard</title></head>
<body style="font-family:system-ui,sans-serif;max-width:42rem;margin:2rem auto;line-height:1.6">
<h1>Dã́ngme keyboard</h1>
<p>A full Dangme keyboard with the seven vowels, tone marks, nasal vowels, <strong>ŋ</strong>, <strong>ɛ</strong>, <strong>ɔ</strong> and the cedi symbol <strong>₵</strong>.</p>
<p>On a physical keyboard, use <strong>AltGr</strong> (right Alt) for ɛ, ɔ, ŋ and the tone dead keys. On a phone, tap the <strong>Á</strong> key for the full vowel panel.</p>
<p>No account is required. The package contains the desktop and touch layouts.</p>
</body></html>
`,
  "utf8",
);

mkdirSync(join(source, "welcome"), { recursive: true });
writeFileSync(
  join(source, "welcome", "welcome.htm"),
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Welcome to Dangme</title></head>
<body style="font-family:system-ui,sans-serif;max-width:42rem;margin:2rem auto;line-height:1.6">
<h1>Welcome to the Dã́ngme keyboard</h1>
<p>Type the Dangme vowels and tones directly. The on-screen touch layout includes a dedicated vowel panel under the <strong>Á</strong> key.</p>
<ul>
<li><strong>AltGr + E / O / N</strong> → ɛ / ɔ / ŋ</li>
<li><strong>\`</strong>, <strong>'</strong>, <strong>~</strong> → grave, acute and tilde dead keys</li>
<li><strong>AltGr + \`</strong> → macron; <strong>AltGr + 1 / 2 / 3</strong> → combined tilde + tone dead keys</li>
<li><strong>AltGr + 4</strong> → ₵</li>
</ul>
</body></html>
`,
  "utf8",
);

writeFileSync(
  join(project, "LICENSE.md"),
  `# Dangme keyboard license\n\nThe Dangme keyboard layout, source and generated packages are released for use with the Dã́ngme learning platform.\n\nCopyright 2026 Dangme Language Project.\n`,
  "utf8",
);

writeFileSync(
  join(source, "dangme.kps"),
  `<?xml version="1.0" encoding="utf-8"?>
<Package>
  <System>
    <KeymanDeveloperVersion>18.0</KeymanDeveloperVersion>
    <FileVersion>7.0</FileVersion>
  </System>
  <Options>
    <ReadMeFile>readme.htm</ReadMeFile>
    <LicenseFile>..\\LICENSE.md</LicenseFile>
  </Options>
  <Info>
    <Name>Dangme</Name>
    <Copyright>2026 Dangme Language Project</Copyright>
    <Author>Dangme Language Project</Author>
    <Version>1.0</Version>
    <Description>Dangme keyboard with tones, nasal vowels, ŋ, ɛ, ɔ and the cedi symbol.</Description>
  </Info>
  <Files>
    <File>
      <Name>..\\build\\dangme.js</Name>
      <Description>Dangme web and mobile keyboard</Description>
      <CopyLocation>0</CopyLocation>
      <FileType>.js</FileType>
    </File>
    <File>
      <Name>..\\build\\dangme.kmx</Name>
      <Description>Dangme desktop keyboard</Description>
      <CopyLocation>0</CopyLocation>
      <FileType>.kmx</FileType>
    </File>
    <File>
      <Name>dangme.keyman-touch-layout</Name>
      <Description>Dangme touch layout</Description>
      <CopyLocation>0</CopyLocation>
      <FileType>.keyman-touch-layout</FileType>
    </File>
    <File>
      <Name>cowry.bmp</Name>
      <Description>Dangme keyboard icon</Description>
      <CopyLocation>0</CopyLocation>
      <FileType>.bmp</FileType>
    </File>
    <File>
      <Name>welcome\\welcome.htm</Name>
      <Description>Welcome page</Description>
      <CopyLocation>0</CopyLocation>
      <FileType>.htm</FileType>
    </File>
    <File>
      <Name>readme.htm</Name>
      <Description>Read me</Description>
      <CopyLocation>0</CopyLocation>
      <FileType>.htm</FileType>
    </File>
    <File>
      <Name>..\\LICENSE.md</Name>
      <Description>License</Description>
      <CopyLocation>0</CopyLocation>
      <FileType>.md</FileType>
    </File>
  </Files>
  <Keyboards>
    <Keyboard>
      <Name>Dangme</Name>
      <ID>dangme</ID>
      <Version>1.0</Version>
      <Languages>
        <Language ID="ada">Dangme</Language>
      </Languages>
    </Keyboard>
  </Keyboards>
</Package>
`,
  "utf8",
);

console.log("Generated", project);
