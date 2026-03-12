const MAX_RUBRIC_ITEMS = 5;

const BULLET_PREFIX_PATTERN =
  /^(?:\d+\s*[\).:-]?\s*|pi\s*\d*\s*[:\-]\s*|[-*]\s+|[•●▪■□◦∙·§\u2022\u2023\u25E6\u2043\u2219\u25AA\u25AB\u25CF\u25A0\u25CB\u00A7\uF0A7\uF0B7\uF0D8]\s*)/iu;

const PAGE_BREAK_PATTERN = /\n\s*--\s*\d+\s+of\s+\d+\s*--/i;

const DECA_HEADING_PATTERNS = {
  performanceIndicators: /\b(?:performance\s+indicators?|pis)\b/i,
  twentyFirstCenturySkills: /\b21(?:st)?\s*century\s+skills?\b/i,
};

const SECTION_STOP_PATTERNS: RegExp[] = [
  /\bevent\s+situation\b/i,
  /\bjudge(?:'s)?\s+role-?play\b/i,
  /\bjudge\s+evaluation\b/i,
  /\bparticipant\s+instructions?\b/i,
  /\bresources?\b/i,
  /\bcriteria\b/i,
  /\bscoring\b/i,
];

const IGNORE_ITEM_PATTERNS: RegExp[] = [
  /\bparticipant\s+instructions?\b/i,
  /\b21(?:st)?\s*century\s+skills?\b/i,
  /\bperformance\s+indicators?\b/i,
  /\bevent\s+situation\b/i,
  /\bjudge(?:'s)?\s+role-?play\b/i,
  /\bjudge\s+evaluation\b/i,
  /\bturn\s+in\s+all\s+of\s+your\s+notes\s+and\s+event\s+materials\b/i,
  /\byou\s+will\s+have\s+up\s+to\b/i,
  /\byou\s+will\s+be\s+evaluated\b/i,
];

const DEFAULT_OVERALL_IMPRESSION =
  "Overall impression and responses to the judge's questions.";

export const DEFAULT_DECA_21ST_CENTURY_SKILLS: string[] = [
  'Reason effectively and use systems thinking.',
  'Make judgments and decisions, and solve problems.',
  'Communicate clearly.',
  'Show evidence of creativity.',
  DEFAULT_OVERALL_IMPRESSION,
];

export interface DecaRubricExtraction {
  performanceIndicators: string[];
  twentyFirstCenturySkills: string[];
}

function normalizeLine(line: string): string {
  return line.replace(/\s+/g, ' ').trim();
}

function canonicalize(line: string): string {
  return line
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b21 st\b/g, '21st')
    .trim();
}

function isHeadingLine(line: string): boolean {
  const normalized = canonicalize(line);
  return (
    isPerformanceIndicatorHeading(normalized)
    || isTwentyFirstCenturySkillsHeading(normalized)
  );
}

function isPerformanceIndicatorHeading(normalized: string): boolean {
  if (normalized === 'pis') {
    return true;
  }

  const tokens = normalized.split(' ').filter(Boolean);
  return (
    tokens.length >= 2
    && tokens.length <= 10
    && tokens[0] === 'performance'
    && (tokens[1] === 'indicator' || tokens[1] === 'indicators')
  );
}

function isTwentyFirstCenturySkillsHeading(normalized: string): boolean {
  const tokens = normalized.split(' ').filter(Boolean);
  return (
    tokens.length >= 3
    && tokens.length <= 5
    && (tokens[0] === '21st' || tokens[0] === '21')
    && tokens[1] === 'century'
    && (tokens[2] === 'skill' || tokens[2] === 'skills')
  );
}

function isSectionStopLine(line: string): boolean {
  return SECTION_STOP_PATTERNS.some((pattern) => pattern.test(line));
}

function isPageBreakLine(line: string): boolean {
  return /^--\s*\d+\s+of\s+\d+\s*--$/i.test(line);
}

function shouldIgnoreCandidate(line: string): boolean {
  return IGNORE_ITEM_PATTERNS.some((pattern) => pattern.test(line));
}

function normalizeExtractedItem(raw: string): string {
  return raw.replace(/\s+/g, ' ').replace(/^[\s"'`-]+|[\s"'`]+$/g, '').trim();
}

function toFirstPageText(scenarioText: string): string {
  const normalized = scenarioText.replace(/\r\n?/g, '\n');
  const match = normalized.match(PAGE_BREAK_PATTERN);
  if (!match || match.index === undefined) {
    return normalized;
  }
  return normalized.slice(0, match.index);
}

function buildRescanText(firstPageText: string): string {
  return firstPageText
    // Normalize common OCR bullet symbols to "- " at line starts.
    .replace(/^[ \t]*[•●▪■□◦∙·§\u2022\u2023\u25E6\u2043\u2219\u25AA\u25AB\u25CF\u25A0\u25CB\u00A7\uF0A7\uF0B7\uF0D8][ \t]*/gmu, '- ')
    // Insert line breaks before numbered items when OCR merges list items.
    .replace(/\s+((?:\d+|PI\s*\d+)\s*[\).:-]\s+)/giu, '\n$1')
    // Insert line breaks before new bullet-like separators in merged lines.
    .replace(/\s+([•●▪■□◦∙·§\u2022\u2023\u25E6\u2043\u2219\u25AA\u25AB\u25CF\u25A0\u25CB\u00A7\uF0A7\uF0B7\uF0D8]\s+)/gu, '\n$1');
}

function findHeadingIndex(lines: string[], headingPattern: RegExp, startIndex = 0): number {
  for (let index = startIndex; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line) {
      continue;
    }
    const canonical = canonicalize(line);
    if (
      headingPattern.test(canonical)
      && (
        (headingPattern === DECA_HEADING_PATTERNS.performanceIndicators && isPerformanceIndicatorHeading(canonical))
        || (headingPattern === DECA_HEADING_PATTERNS.twentyFirstCenturySkills && isTwentyFirstCenturySkillsHeading(canonical))
      )
    ) {
      return index;
    }
  }
  return -1;
}

function extractSectionItems(
  lines: string[],
  headingPattern: RegExp,
  stopPattern: RegExp,
  maxCount: number
): string[] {
  let searchStart = 0;
  while (searchStart < lines.length) {
    const headingIndex = findHeadingIndex(lines, headingPattern, searchStart);
    if (headingIndex === -1) {
      return [];
    }

    const items: string[] = [];
    for (let index = headingIndex + 1; index < lines.length; index += 1) {
      const line = normalizeLine(lines[index]);
      if (!line) {
        continue;
      }

      if (isPageBreakLine(line) || isSectionStopLine(line) || stopPattern.test(line)) {
        break;
      }

      if (isHeadingLine(line) && items.length > 0) {
        break;
      }

      if (shouldIgnoreCandidate(line)) {
        continue;
      }

      const prefixMatch = line.match(BULLET_PREFIX_PATTERN);
      if (prefixMatch) {
        const cleaned = normalizeExtractedItem(line.slice(prefixMatch[0].length));
        if (!cleaned || shouldIgnoreCandidate(cleaned)) {
          continue;
        }
        items.push(cleaned);
        if (items.length >= maxCount) {
          break;
        }
        continue;
      }

      if (items.length > 0) {
        if (shouldIgnoreCandidate(line)) {
          continue;
        }
        const previous = items[items.length - 1];
        items[items.length - 1] = normalizeExtractedItem(`${previous} ${line}`);
      }
    }

    const uniqueItems = Array.from(new Set(items)).slice(0, maxCount);
    if (uniqueItems.length > 0) {
      return uniqueItems;
    }

    searchStart = headingIndex + 1;
  }

  return [];
}

function normalizeTwentyFirstCenturySkills(items: string[]): string[] {
  const normalized = items.map((item) => {
    const trimmed = normalizeExtractedItem(item);
    const labeledMatch = trimmed.match(/^[a-z0-9\s/&']{2,40}\s[-–:]\s(.+)$/i);
    const value = normalizeExtractedItem(labeledMatch ? labeledMatch[1] : trimmed);
    if (!value) {
      return '';
    }
    return /[.!?]$/.test(value) ? value : `${value}.`;
  }).filter(Boolean);

  const unique = Array.from(new Set(normalized));
  const hasOverallImpression = unique.some((item) => canonicalize(item) === canonicalize(DEFAULT_OVERALL_IMPRESSION));
  if (!hasOverallImpression) {
    if (unique.length >= MAX_RUBRIC_ITEMS) {
      unique[MAX_RUBRIC_ITEMS - 1] = DEFAULT_OVERALL_IMPRESSION;
    } else {
      unique.push(DEFAULT_OVERALL_IMPRESSION);
    }
  }

  return Array.from(new Set(unique)).slice(0, MAX_RUBRIC_ITEMS);
}

export function extractDecaRubricFromScenarioText(subjectText: string): DecaRubricExtraction {
  if (!subjectText || !subjectText.trim()) {
    return {
      performanceIndicators: [],
      twentyFirstCenturySkills: [...DEFAULT_DECA_21ST_CENTURY_SKILLS],
    };
  }

  const firstPageText = toFirstPageText(subjectText);
  const firstPageLines = firstPageText.split('\n');
  const rescanLines = buildRescanText(firstPageText).split('\n');

  const firstPagePerformanceIndicators = extractSectionItems(
    firstPageLines,
    DECA_HEADING_PATTERNS.performanceIndicators,
    DECA_HEADING_PATTERNS.twentyFirstCenturySkills,
    MAX_RUBRIC_ITEMS
  );
  // One additional extraction pass on first-page-only text for OCR edge cases.
  const rescannedPerformanceIndicators = firstPagePerformanceIndicators.length < MAX_RUBRIC_ITEMS
    ? extractSectionItems(
      rescanLines,
      DECA_HEADING_PATTERNS.performanceIndicators,
      DECA_HEADING_PATTERNS.twentyFirstCenturySkills,
      MAX_RUBRIC_ITEMS
    )
    : [];

  const firstPageSkills = extractSectionItems(
    firstPageLines,
    DECA_HEADING_PATTERNS.twentyFirstCenturySkills,
    DECA_HEADING_PATTERNS.performanceIndicators,
    MAX_RUBRIC_ITEMS
  );
  // One additional extraction pass on first-page-only text for OCR edge cases.
  const rescannedSkills = firstPageSkills.length < 4
    ? extractSectionItems(
      rescanLines,
      DECA_HEADING_PATTERNS.twentyFirstCenturySkills,
      DECA_HEADING_PATTERNS.performanceIndicators,
      MAX_RUBRIC_ITEMS
    )
    : [];

  const performanceIndicators = (firstPagePerformanceIndicators.length >= rescannedPerformanceIndicators.length
    ? firstPagePerformanceIndicators
    : rescannedPerformanceIndicators
  ).slice(0, MAX_RUBRIC_ITEMS);

  const rawTwentyFirstCenturySkills = firstPageSkills.length >= rescannedSkills.length
    ? firstPageSkills
    : rescannedSkills;
  const twentyFirstCenturySkills = normalizeTwentyFirstCenturySkills(rawTwentyFirstCenturySkills);

  return {
    performanceIndicators,
    twentyFirstCenturySkills: rawTwentyFirstCenturySkills.length >= 4 && twentyFirstCenturySkills.length > 0
      ? twentyFirstCenturySkills
      : [...DEFAULT_DECA_21ST_CENTURY_SKILLS],
  };
}
