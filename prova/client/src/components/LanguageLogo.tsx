// Part 3.3: the official language mark everywhere a language is named. The
// SVGs are bundled in client/public (lang-*.svg), never hotlinked. A language
// without a bundled mark falls back to a flat monogram chip - never a broken
// image or an empty gap.

export const LANGUAGES: Array<{ name: string; file: string }> = [
  { name: "Python", file: "python" },
  { name: "JavaScript", file: "javascript" },
  { name: "TypeScript", file: "typescript" },
  { name: "Java", file: "openjdk" },
  { name: "C", file: "c" },
  { name: "C++", file: "cplusplus" },
  { name: "C#", file: "csharp" },
  { name: "Go", file: "go" },
  { name: "Rust", file: "rust" },
  { name: "Kotlin", file: "kotlin" },
  { name: "Swift", file: "swift" },
  { name: "Ruby", file: "ruby" },
  { name: "PHP", file: "php" },
];

// Flat brand-ish fallback colours for the monogram chip.
const MONOGRAM_COLORS: Record<string, string> = {
  Python: "#3776AB",
  JavaScript: "#B3922A",
  TypeScript: "#2F74C0",
  Java: "#E76F00",
  C: "#5C6BC0",
  "C++": "#6366C1",
  "C#": "#7B3FA0",
  Go: "#00ADD8",
  Rust: "#B7410E",
  Kotlin: "#7F52FF",
  Swift: "#F05138",
  Ruby: "#CC342D",
  PHP: "#777BB4",
};

export function languageFile(name: string): string | null {
  return LANGUAGES.find((l) => l.name.toLowerCase() === name.toLowerCase())?.file ?? null;
}

export function LanguageLogo({ name, size = 18 }: { name: string; size?: number }) {
  const file = languageFile(name);
  if (!file) {
    return (
      <span
        aria-hidden
        className="flex shrink-0 items-center justify-center rounded-[5px] font-semibold text-white"
        style={{ width: size, height: size, fontSize: size * 0.62, backgroundColor: MONOGRAM_COLORS[name] ?? "#65676B" }}
      >
        {name.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={`/lang-${file}.svg`}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}

/** Logo + name, used wherever a language is written out. */
export function LanguageLabel({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <LanguageLogo name={name} size={size} />
      <span className="truncate">{name}</span>
    </span>
  );
}
