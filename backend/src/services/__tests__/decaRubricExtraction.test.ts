import { describe, it, expect } from '@jest/globals';
import { extractDecaRubricFromScenarioText } from '../decaRubricExtraction.js';

const SAMPLE_DECA_SCENARIO = `
PARTICIPANT INSTRUCTIONS
 You will be evaluated on how well you demonstrate the 21st Century Skills and meet the
performance indicators of this event.
21st CENTURY SKILLS
 Critical Thinking - Reason effectively and use systems thinking.
 Problem Solving - Make judgments and decisions, and solve problems.
 Communication - Communicate clearly.
 Creativity and Innovation - Show evidence of creativity.
PERFORMANCE INDICATORS
 Explain the nature of marketing plans.
 Explain the concept of market and market identification.
 Explain the concept of marketing strategies.
 Identify product's/service's competitive advantage.
 Identify communications channels used in sales promotion.

-- 1 of 6 --

EVENT SITUATION
You are to assume the role of director of marketing.
`;

describe('extractDecaRubricFromScenarioText', () => {
  it('extracts exactly 5 performance indicators from the first page section', () => {
    const result = extractDecaRubricFromScenarioText(SAMPLE_DECA_SCENARIO);

    expect(result.performanceIndicators).toEqual([
      'Explain the nature of marketing plans.',
      'Explain the concept of market and market identification.',
      'Explain the concept of marketing strategies.',
      "Identify product's/service's competitive advantage.",
      'Identify communications channels used in sales promotion.',
    ]);
  });

  it('extracts the 5 scoring criteria for 21st century skills', () => {
    const result = extractDecaRubricFromScenarioText(SAMPLE_DECA_SCENARIO);

    expect(result.twentyFirstCenturySkills).toEqual([
      'Reason effectively and use systems thinking.',
      'Make judgments and decisions, and solve problems.',
      'Communicate clearly.',
      'Show evidence of creativity.',
      "Overall impression and responses to the judge's questions.",
    ]);
  });

  it('does not treat participant instruction metadata as a PI', () => {
    const result = extractDecaRubricFromScenarioText(SAMPLE_DECA_SCENARIO);
    const combined = result.performanceIndicators.join(' ').toLowerCase();

    expect(combined).not.toContain('participant instructions');
    expect(combined).not.toContain('event situation');
  });

  it('does not extract turn-in instructions as a performance indicator', () => {
    const result = extractDecaRubricFromScenarioText(`
PERFORMANCE INDICATORS
1. Identify customer touchpoints in the automotive service industry.
2. Explain the nature of marketing communications in a service business.
3. Describe the impact of customer loyalty programs on retention.
4. Develop a marketing-mix plan for a service business.
Turn in all of your notes and event materials when you have completed the event.

EVENT SITUATION
You are to assume the role of the marketing consultant.
`);

    expect(result.performanceIndicators).toEqual([
      'Identify customer touchpoints in the automotive service industry.',
      'Explain the nature of marketing communications in a service business.',
      'Describe the impact of customer loyalty programs on retention.',
      'Develop a marketing-mix plan for a service business.',
    ]);
  });

  it('falls back to the default 5 skills when 21st century section is missing', () => {
    const result = extractDecaRubricFromScenarioText(`
PERFORMANCE INDICATORS
1. Explain the nature of marketing plans.
2. Explain market identification.
3. Explain the concept of marketing strategies.
4. Identify product/service competitive advantage.
5. Identify communications channels used in sales promotion.
`);

    expect(result.twentyFirstCenturySkills).toEqual([
      'Reason effectively and use systems thinking.',
      'Make judgments and decisions, and solve problems.',
      'Communicate clearly.',
      'Show evidence of creativity.',
      "Overall impression and responses to the judge's questions.",
    ]);
  });

  it('stays on first-page content even when later pages contain a complete PI list', () => {
    const result = extractDecaRubricFromScenarioText(`
PERFORMANCE INDICATORS
1. First-page PI one.
2. First-page PI two.

-- 1 of 6 --
PERFORMANCE INDICATORS
1. Second-page PI one.
2. Second-page PI two.
3. Second-page PI three.
4. Second-page PI four.
5. Second-page PI five.
`);

    expect(result.performanceIndicators).toEqual([
      'First-page PI one.',
      'First-page PI two.',
    ]);
  });

  it('always includes overall impression within the 5 returned 21st-century criteria', () => {
    const result = extractDecaRubricFromScenarioText(`
21st CENTURY SKILLS
1. Reason effectively and use systems thinking.
2. Make judgments and decisions, and solve problems.
3. Communicate clearly.
4. Show evidence of creativity.
5. Work effectively in teams.
`);

    expect(result.twentyFirstCenturySkills).toEqual([
      'Reason effectively and use systems thinking.',
      'Make judgments and decisions, and solve problems.',
      'Communicate clearly.',
      'Show evidence of creativity.',
      "Overall impression and responses to the judge's questions.",
    ]);
  });

  it('accepts decorated performance indicator headings', () => {
    const result = extractDecaRubricFromScenarioText(`
PERFORMANCE INDICATORS (EVALUATED)
1. Decorated PI one.
2. Decorated PI two.
3. Decorated PI three.
4. Decorated PI four.
5. Decorated PI five.
`);

    expect(result.performanceIndicators).toEqual([
      'Decorated PI one.',
      'Decorated PI two.',
      'Decorated PI three.',
      'Decorated PI four.',
      'Decorated PI five.',
    ]);
  });

  it('accepts abbreviated PI headings', () => {
    const result = extractDecaRubricFromScenarioText(`
PIs
1. Abbreviated PI one.
2. Abbreviated PI two.
3. Abbreviated PI three.
4. Abbreviated PI four.
5. Abbreviated PI five.
`);

    expect(result.performanceIndicators).toEqual([
      'Abbreviated PI one.',
      'Abbreviated PI two.',
      'Abbreviated PI three.',
      'Abbreviated PI four.',
      'Abbreviated PI five.',
    ]);
  });

  it('accepts long-form performance indicator headings up to 10 tokens', () => {
    const result = extractDecaRubricFromScenarioText(`
PERFORMANCE INDICATORS FOR THIS EVENT TODAY IN ROUND ONE
1. Long heading PI one.
2. Long heading PI two.
3. Long heading PI three.
4. Long heading PI four.
5. Long heading PI five.
`);

    expect(result.performanceIndicators).toEqual([
      'Long heading PI one.',
      'Long heading PI two.',
      'Long heading PI three.',
      'Long heading PI four.',
      'Long heading PI five.',
    ]);
  });

  it('accepts lowercase performance indicator headings', () => {
    const result = extractDecaRubricFromScenarioText(`
performance indicators
1. Lowercase PI one.
2. Lowercase PI two.
3. Lowercase PI three.
4. Lowercase PI four.
5. Lowercase PI five.
`);

    expect(result.performanceIndicators).toEqual([
      'Lowercase PI one.',
      'Lowercase PI two.',
      'Lowercase PI three.',
      'Lowercase PI four.',
      'Lowercase PI five.',
    ]);
  });

  it('accepts performance indicator headings with trailing punctuation', () => {
    const result = extractDecaRubricFromScenarioText(`
Performance Indicators.
1. Punctuated heading PI one.
2. Punctuated heading PI two.
3. Punctuated heading PI three.
4. Punctuated heading PI four.
5. Punctuated heading PI five.
`);

    expect(result.performanceIndicators).toEqual([
      'Punctuated heading PI one.',
      'Punctuated heading PI two.',
      'Punctuated heading PI three.',
      'Punctuated heading PI four.',
      'Punctuated heading PI five.',
    ]);
  });
});
