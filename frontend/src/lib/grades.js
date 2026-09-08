export const GRADE_COLORS = {
  M: { bg: "bg-emerald-100", text: "text-emerald-700", ring: "ring-emerald-200", hex: "#10B981" },
  A: { bg: "bg-blue-100", text: "text-blue-700", ring: "ring-blue-200", hex: "#3B82F6" },
  B: { bg: "bg-violet-100", text: "text-violet-700", ring: "ring-violet-200", hex: "#8B5CF6" },
  L: { bg: "bg-amber-100", text: "text-amber-700", ring: "ring-amber-200", hex: "#F59E0B" },
  Z: { bg: "bg-red-100", text: "text-red-700", ring: "ring-red-200", hex: "#EF4444" },
};

export const GRADE_SCALE = [
  { range: "93 - 100", letter: "M", label: "Memuaskan / Sangat Baik" },
  { range: "85 - 92", letter: "A", label: "Amat Baik" },
  { range: "78 - 84", letter: "B", label: "Baik" },
  { range: "70 - 77", letter: "L", label: "Lulus / Cukup" },
  { range: "< 70", letter: "Z", label: "Kurang / Perlu Perbaikan" },
];

export function LetterBadge({ letter, className = "" }) {
  const c = GRADE_COLORS[letter] || GRADE_COLORS.Z;
  return (
    <span
      data-testid={`grade-badge-${letter}`}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold ring-1 ${c.bg} ${c.text} ${c.ring} ${className}`}
    >
      {letter}
    </span>
  );
}

export function letterOf(score) {
  if (score >= 93) return "M";
  if (score >= 85) return "A";
  if (score >= 78) return "B";
  if (score >= 70) return "L";
  return "Z";
}

export function MiniLetter({ score, testid }) {
  if (score === "" || score === null || score === undefined || isNaN(Number(score))) return null;
  const letter = letterOf(Number(score));
  const c = GRADE_COLORS[letter];
  return (
    <span
      data-testid={testid}
      className={`mt-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded px-1 text-[11px] font-bold ${c.bg} ${c.text}`}
    >
      {letter}
    </span>
  );
}
