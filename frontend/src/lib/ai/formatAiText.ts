const BLOCK_FORMULA_PATTERN = /\$\$([\s\S]+?)\$\$/g;
const BRACKET_BLOCK_FORMULA_PATTERN = /\\\[([\s\S]+?)\\\]/g;
const INLINE_FORMULA_PATTERN = /(^|[^\\])\$([^$\n]+?)\$/g;
const BRACKET_INLINE_FORMULA_PATTERN = /\\\((.+?)\\\)/g;
const DEFINITION_LABEL_PATTERN = /(\S[.!?])\s+(\*\*[^*\n]{2,80}:\*\*)/g;
const DEFINITION_LINE_PATTERN = /(?<!\n)\n(?=\*\*[^*\n]{2,80}:\*\*)/g;
const FORMULA_SIGNAL_PATTERN = /[=+\-*/^()[\]<>]|\\[a-zA-Z]+|[×·÷±≠≥≤]/;

const LATEX_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\\times/g, "×"],
  [/\\cdot/g, "·"],
  [/\\div/g, "÷"],
  [/\\pm/g, "±"],
  [/\\neq/g, "≠"],
  [/\\geq/g, "≥"],
  [/\\leq/g, "≤"],
  [/\\ge/g, "≥"],
  [/\\le/g, "≤"],
  [/\\to/g, "→"],
  [/\\rightarrow/g, "→"],
  [/\\left/g, ""],
  [/\\right/g, ""],
  [/\\%/g, "%"],
];

function normalizeFormula(formula: string): string {
  let normalized = formula.trim();

  normalized = normalized.replace(/\\text\{([^}]*)\}/g, "$1");

  for (const [pattern, replacement] of LATEX_REPLACEMENTS) {
    normalized = normalized.replace(pattern, replacement);
  }

  normalized = normalized
    .replace(/[{}]/g, "")
    .replace(/\\_/g, "_")
    .replace(/\\\s+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/`/g, "'")
    .trim();

  return normalized;
}

function looksLikeDollarDelimitedFormula(formula: string): boolean {
  const trimmed = formula.trim();
  if (!trimmed) {
    return false;
  }

  return FORMULA_SIGNAL_PATTERN.test(trimmed);
}

export function normalizeInlineAiText(text: string): string {
  if (!text) {
    return "";
  }

  let normalized = text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");

  normalized = normalized.replace(BRACKET_INLINE_FORMULA_PATTERN, (_match, formula: string) => {
    return `\`${normalizeFormula(formula)}\``;
  });

  normalized = normalized.replace(INLINE_FORMULA_PATTERN, (_match, prefix: string, formula: string) => {
    if (!looksLikeDollarDelimitedFormula(formula)) {
      return `${prefix}$${formula}$`;
    }

    return `${prefix}\`${normalizeFormula(formula)}\``;
  });

  return normalized;
}

export function normalizeAiMarkdown(text: string): string {
  if (!text) {
    return "";
  }

  let normalized = text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").trim();

  normalized = normalized.replace(BRACKET_BLOCK_FORMULA_PATTERN, (_match, formula: string) => {
    return `\n\n\`\`\`\n${normalizeFormula(formula)}\n\`\`\`\n\n`;
  });

  normalized = normalized.replace(BLOCK_FORMULA_PATTERN, (_match, formula: string) => {
    return `\n\n\`\`\`\n${normalizeFormula(formula)}\n\`\`\`\n\n`;
  });

  normalized = normalizeInlineAiText(normalized);
  normalized = normalized.replace(DEFINITION_LABEL_PATTERN, "$1\n\n$2");
  normalized = normalized.replace(DEFINITION_LINE_PATTERN, "\n\n");
  normalized = normalized.replace(/\n{3,}/g, "\n\n").trim();

  return normalized;
}
