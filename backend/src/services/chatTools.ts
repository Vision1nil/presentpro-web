import { getSupabaseAdminClient } from '../supabase.js';
import { Type, type FunctionDeclaration } from '@google/genai';

export interface ToolCall {
  name: 'get_full_transcript' | 'search_transcript' | 'get_domain_knowledge';
  parameters?: {
    query?: string;
    topic?: string;
  };
}

export interface ToolResult {
  name: string;
  content: string;
}

// Tool definitions for Gemini function calling
export const CHAT_TOOL_DEFINITIONS: FunctionDeclaration[] = [
  {
    name: 'get_full_transcript',
    description: 'Retrieve the full transcript of the practice session. Use when you need comprehensive context or the user asks about specific things they said.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
      required: [],
    },
  },
  {
    name: 'search_transcript',
    description: 'Search the transcript for specific content. Use when looking for particular phrases, topics, or moments the user mentioned.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'The search term or phrase to find in the transcript',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_domain_knowledge',
    description: 'Fetch detailed domain knowledge about frameworks, rubrics, or techniques. Use when explaining concepts, giving advanced tips, or answering how/why questions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: {
          type: Type.STRING,
          description: 'The topic to get knowledge about (e.g., "STAR method", "MECE framework", "DECA marketing rubric")',
        },
      },
      required: ['topic'],
    },
  },
];

export async function executeToolCall(
  toolCall: ToolCall,
  sessionId: string,
  userId: string,
  mode: string,
  cluster?: string
): Promise<ToolResult> {
  switch (toolCall.name) {
    case 'get_full_transcript':
      return await getFullTranscript(sessionId, userId);
    case 'search_transcript':
      return await searchTranscript(sessionId, userId, toolCall.parameters?.query || '');
    case 'get_domain_knowledge':
      return await getDomainKnowledge(toolCall.parameters?.topic || '', mode, cluster);
    default:
      return { name: toolCall.name, content: 'Unknown tool' };
  }
}

async function getFullTranscript(sessionId: string, userId: string): Promise<ToolResult> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { name: 'get_full_transcript', content: 'Transcript not available.' };
  }

  const { data, error } = await supabase
    .from('practice_sessions')
    .select('transcript')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .single();

  if (error || !data?.transcript) {
    return { name: 'get_full_transcript', content: 'Transcript not available.' };
  }

  return { name: 'get_full_transcript', content: data.transcript };
}

const MAX_SEARCH_QUERY_LENGTH = 100;
const MAX_SENTENCE_LENGTH = 500;

async function searchTranscript(sessionId: string, userId: string, query: string): Promise<ToolResult> {
  // Limit query length to prevent ReDoS and excessive processing
  const sanitizedQuery = query.slice(0, MAX_SEARCH_QUERY_LENGTH);

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { name: 'search_transcript', content: 'Transcript not available.' };
  }

  const { data, error } = await supabase
    .from('practice_sessions')
    .select('transcript')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .single();

  if (error || !data?.transcript) {
    return { name: 'search_transcript', content: 'Transcript not available.' };
  }

  const transcript = data.transcript as string;
  const lowerQuery = sanitizedQuery.toLowerCase();
  const sentences = transcript.split(/[.!?]+/).filter(Boolean);

  const matches = sentences
    .filter((s: string) => s.toLowerCase().includes(lowerQuery))
    .slice(0, 5) // Limit before map for efficiency
    .map((s: string) => s.trim().slice(0, MAX_SENTENCE_LENGTH));

  if (matches.length === 0) {
    return { name: 'search_transcript', content: `No matches found for "${query}".` };
  }

  return {
    name: 'search_transcript',
    content: `Found ${matches.length} relevant excerpts:\n\n${matches.map((m: string, i: number) => `${i + 1}. "${m}"`).join('\n\n')}`,
  };
}

async function getDomainKnowledge(topic: string, mode: string, cluster?: string): Promise<ToolResult> {
  // Import cluster packs dynamically based on mode
  const lowerTopic = topic.toLowerCase();

  let content = '';

  if (mode === 'deca') {
    const { getClusterPack } = await import('../prompts/deca/clusters/index.js');
    if (cluster) {
      content = getClusterPack(cluster as any);
    }

    // Add specific topic knowledge
    if (lowerTopic.includes('rubric') || lowerTopic.includes('scoring')) {
      content += `\n\nDECA SCORING CRITERIA:
- 5 Performance Indicators scored 0-14 each (70 points total)
- 5 criteria scored 0-6 each (30 points total)
- Total score is out of 100
- The 5 rubric criteria are: reason effectively and use systems thinking; make judgments and decisions, and solve problems; communicate clearly; show evidence of creativity; overall impression and responses to the judge's questions
- Top scores require: specific recommendations, quantified projections, risk acknowledgment
- Delivery matters: eye contact, confidence, engagement with judge`;
    }

    if (lowerTopic.includes('time') || lowerTopic.includes('pacing')) {
      content += `\n\nDECA TIMING GUIDE (10 minutes):
- 0:00-2:00: Greet judge, clarify scenario, show understanding
- 2:00-7:00: Present solution, hit EVERY Performance Indicator
- 7:00-9:00: Summarize recommendations, ask for questions
- 9:00-10:00: Handle judge questions, close confidently`;
    }
  } else if (mode === 'jobInterviewPrep') {
    const { getInterviewClusterPack } = await import('../prompts/interview/clusters/index.js');
    if (cluster) {
      content = getInterviewClusterPack(cluster as any);
    }

    if (lowerTopic.includes('star')) {
      content += `\n\nSTAR METHOD DEEP DIVE:
- Situation (20%): Set the scene briefly - company, role, challenge
- Task (10%): Your specific responsibility, not the team's
- Action (60%): What YOU did, step by step, with specifics
- Result (10%): Quantified outcome, what you learned

BUT: STAR is a tool, not a straitjacket. Some questions are better answered directly.`;
    }

    if (lowerTopic.includes('behavior') || lowerTopic.includes('competenc')) {
      content += `\n\nBEHAVIORAL COMPETENCIES:
- Leadership: Influence without authority, handling conflict
- Problem-solving: Ambiguous situations, creative solutions
- Teamwork: Cross-functional collaboration, giving/receiving feedback
- Adaptability: Change management, learning quickly
- Communication: Tailoring message, difficult conversations`;
    }
  }

  if (!content) {
    content = `General guidance on "${topic}": Focus on specific examples, quantify impact where possible, and connect your experience to what the role requires.`;
  }

  return { name: 'get_domain_knowledge', content };
}
