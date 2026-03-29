/**
 * Drills Types
 * Type definitions for DECA roleplays and job interview drills
 */

// ============================================================================
// DECA Drills Types
// ============================================================================

/**
 * DECA competition cluster categories
 */
export type DecaDrillCluster =
  | 'businessManagementAdmin'
  | 'entrepreneurship'
  | 'finance'
  | 'hospitalityTourism'
  | 'marketing';

/**
 * All DECA roleplay event codes
 */
export type DecaEvent =
  // Business Management & Administration
  | 'PBM'  // Principles of Business Management & Administration
  | 'HRM'  // Human Resources Management
  | 'BSM'  // Business Services Marketing
  | 'BLTDM' // Business Law and Team Decision Making
  // Entrepreneurship
  | 'PEN'  // Principles of Entrepreneurship
  | 'ENT'  // Entrepreneurship Series
  | 'ETDM' // Entrepreneurship Team Decision Making
  // Finance
  | 'PFN'  // Principles of Finance
  | 'ACT'  // Accounting Applications
  | 'BFS'  // Business Finance
  | 'PFL'  // Personal Financial Literacy
  | 'FTDM' // Finance Team Decision Making
  // Hospitality & Tourism
  | 'PHT'  // Principles of Hospitality & Tourism
  | 'HLM'  // Hotel & Lodging Management
  | 'QSR'  // Quick Serve Restaurant Management
  | 'RFSM' // Restaurant & Food Service Management
  | 'HTDM' // Hospitality and Tourism Team Decision Making
  | 'TTDM' // Travel and Tourism Team Decision Making
  // Marketing
  | 'PMK'  // Principles of Marketing
  | 'AAM'  // Apparel & Accessories Marketing
  | 'ASM'  // Automotive Services Marketing
  | 'FMS'  // Food Marketing
  | 'MCS'  // Marketing Communications
  | 'RMS'  // Retail Merchandising
  | 'SEM'  // Sports & Entertainment Marketing
  | 'BTDM' // Business Services Team Decision Making
  | 'MTDM' // Marketing Team Decision Making
  | 'STDM'; // Sports and Entertainment Team Decision Making

/**
 * Information about a DECA event
 */
export interface DecaEventInfo {
  code: DecaEvent;
  name: string;
  shortName: string;
  cluster: DecaDrillCluster;
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
}

/**
 * Information about a DECA cluster category
 */
export interface DecaClusterInfo {
  id: DecaDrillCluster;
  name: string;
  description: string;
  events: DecaEventInfo[];
}

/**
 * A DECA roleplay scenario
 */
export interface DecaRoleplay {
  id: string;
  eventCode: DecaEvent;
  cluster: DecaDrillCluster;
  title: string;
  topic: string;
  description: string;
  pdfUrl: string;
}

// ============================================================================
// Job Interview Types
// ============================================================================

/**
 * Job interview category types
 */
export type InterviewCategory =
  | 'general'
  | 'finance'
  | 'consulting'
  | 'technical';

/**
 * Types of interview questions
 */
export type QuestionType =
  | 'behavioral'
  | 'technical'
  | 'motivational'
  | 'situational'
  | 'general';

/**
 * Scenario mode - prep time vs real-time
 */
export type ScenarioMode = 'prep-time' | 'real-time';
export type CuratedInterviewQuestionCount = 3 | 5 | 7;
export type GeneratedInterviewQuestionCount = 3 | 4 | 5 | 6 | 7;

/**
 * A single interview question
 */
export interface InterviewQuestion {
  text: string;
  type: QuestionType;
}

/**
 * An interview practice scenario
 */
export interface InterviewScenario {
  id: string;
  category: InterviewCategory;
  mode: ScenarioMode;
  title: string;
  description: string;
  questionCount: CuratedInterviewQuestionCount;
  questions: InterviewQuestion[];
}

/**
 * Information about an interview category
 */
export interface InterviewCategoryInfo {
  id: InterviewCategory;
  name: string;
  description: string;
  icon: string;
}

// ============================================================================
// AI Generated Scenario Types
// ============================================================================

export interface AIScenarioInterviewExample {
  title: string;
  description: string;
  questions: InterviewQuestion[];
}

export interface AIScenarioDecaExample {
  title: string;
  topic: string;
  description: string;
  pdfUrl: string;
}

export interface GeneratedInterviewScenario {
  type: 'interview';
  title: string;
  cluster: InterviewCategory;
  mode: ScenarioMode;
  questionCount: GeneratedInterviewQuestionCount;
  description: string;
  interviewerContext: {
    role: string;
    setting: string;
    openingLine: string;
  };
  questions: InterviewQuestion[];
}

export interface GeneratedDecaScenario {
  type: 'deca';
  title: string;
  summary: string;
  eventCode: DecaEvent;
  eventName: string;
  cluster: DecaDrillCluster;
  participantInstructions: string[];
  twentyFirstCenturySkills: string[];
  performanceIndicators: string[];
  eventSituation: {
    role: string;
    organization: string;
    context: string[];
    task: string;
    presentationSetup: string;
  };
  judgeRolePlay: {
    role: string;
    motivation: string;
    openingLine: string;
    followUpQuestions: string[];
    closingLine: string;
  };
}

export type GeneratedAIScenario = GeneratedInterviewScenario | GeneratedDecaScenario;

export type GeneratedDrillCluster = InterviewCategory | DecaDrillCluster;

export interface GeneratedDrillSummary {
  id: string;
  type: 'interview' | 'deca';
  title: string;
  cluster: GeneratedDrillCluster;
  eventCode: DecaEvent | null;
  eventName: string | null;
  mode: ScenarioMode | null;
  questionCount: GeneratedInterviewQuestionCount | null;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string | null;
}

export interface GeneratedDrillRecord extends GeneratedDrillSummary {
  payload: GeneratedAIScenario;
}

export interface GenerateAIScenarioResponse {
  generatedDrillId: string;
  scenario: GeneratedAIScenario;
}

export interface GenerateInterviewAIScenarioRequest {
  type: 'interview';
  cluster: InterviewCategory;
  mode: ScenarioMode;
  questionCount: GeneratedInterviewQuestionCount;
  userContext?: string;
  selectedExamples: AIScenarioInterviewExample[];
}

export interface GenerateDecaAIScenarioRequest {
  type: 'deca';
  cluster: DecaDrillCluster;
  eventCode: DecaEvent;
  eventName: string;
  seedTopic?: string;
  requestedPerformanceIndicators?: string[];
}

export type GenerateAIScenarioRequest =
  | GenerateInterviewAIScenarioRequest
  | GenerateDecaAIScenarioRequest;

/**
 * Timing data for a single question in real-time mode
 */
export interface QuestionTiming {
  questionNumber: number;
  questionText: string;
  questionType: QuestionType;
  startTime: number;
  endTime: number;
  durationSeconds: number;
}

/**
 * Session data specific to real-time interview drills
 */
export interface RealTimeSessionData {
  mode: 'real-time';
  questionTimings: QuestionTiming[];
  totalQuestions: number;
}

// ============================================================================
// Preparation Flow Types
// ============================================================================

/**
 * The type of drill being practiced
 */
export type DrillType = 'deca' | 'interview';

/**
 * Configuration for a drill preparation session
 */
export interface DrillPrepConfig {
  type: DrillType;
  title: string;
  content: string;
  sourceUrl?: string;
  prepTimeMinutes: number;
  metadata: DrillMetadata;
}

/**
 * Metadata specific to each drill type
 */
export type DrillMetadata =
  | DecaDrillMetadata
  | InterviewDrillMetadata;

export interface DecaDrillMetadata {
  type: 'deca';
  eventCode: DecaEvent;
  cluster: DecaDrillCluster;
  roleplayId: string;
}

export interface InterviewDrillMetadata {
  type: 'interview';
  category: InterviewCategory;
  scenarioId: string;
  questionCount: CuratedInterviewQuestionCount;
}

// ============================================================================
// Constants
// ============================================================================

/**
 * All DECA events organized by cluster
 */
export const DECA_CLUSTERS: DecaClusterInfo[] = [
  {
    id: 'businessManagementAdmin',
    name: 'Business Management & Administration',
    description: 'Events focused on business operations, human resources, and administrative services',
    events: [
      {
        code: 'PBM',
        name: 'Principles of Business Management & Administration',
        shortName: 'Principles of Business Mgmt',
        cluster: 'businessManagementAdmin',
      },
      {
        code: 'HRM',
        name: 'Human Resources Management',
        shortName: 'Human Resources',
        cluster: 'businessManagementAdmin',
      },
      {
        code: 'BSM',
        name: 'Business Services Marketing',
        shortName: 'Business Services',
        cluster: 'businessManagementAdmin',
      },
      {
        code: 'BLTDM',
        name: 'Business Law and Ethics Team Decision Making',
        shortName: 'Business Law & Ethics TDM',
        cluster: 'businessManagementAdmin',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
    ],
  },
  {
    id: 'entrepreneurship',
    name: 'Entrepreneurship',
    description: 'Events focused on startup strategy, venture planning, and innovation',
    events: [
      {
        code: 'PEN',
        name: 'Principles of Entrepreneurship',
        shortName: 'Principles of Entrepreneurship',
        cluster: 'entrepreneurship',
      },
      {
        code: 'ENT',
        name: 'Entrepreneurship Series',
        shortName: 'Entrepreneurship Series',
        cluster: 'entrepreneurship',
      },
      {
        code: 'ETDM',
        name: 'Entrepreneurship Team Decision Making',
        shortName: 'Entrepreneurship TDM',
        cluster: 'entrepreneurship',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
    ],
  },
  {
    id: 'finance',
    name: 'Finance',
    description: 'Events covering accounting, business finance, and personal financial literacy',
    events: [
      {
        code: 'PFN',
        name: 'Principles of Finance',
        shortName: 'Principles of Finance',
        cluster: 'finance',
      },
      {
        code: 'ACT',
        name: 'Accounting Applications',
        shortName: 'Accounting',
        cluster: 'finance',
      },
      {
        code: 'BFS',
        name: 'Business Finance',
        shortName: 'Business Finance',
        cluster: 'finance',
      },
      {
        code: 'PFL',
        name: 'Personal Financial Literacy',
        shortName: 'Personal Finance',
        cluster: 'finance',
      },
      {
        code: 'FTDM',
        name: 'Financial Services Team Decision Making',
        shortName: 'Financial Services TDM',
        cluster: 'finance',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
    ],
  },
  {
    id: 'hospitalityTourism',
    name: 'Hospitality & Tourism',
    description: 'Events related to hotels, restaurants, and travel & tourism industries',
    events: [
      {
        code: 'PHT',
        name: 'Principles of Hospitality & Tourism',
        shortName: 'Principles of Hospitality',
        cluster: 'hospitalityTourism',
      },
      {
        code: 'HLM',
        name: 'Hotel & Lodging Management',
        shortName: 'Hotel & Lodging',
        cluster: 'hospitalityTourism',
      },
      {
        code: 'QSR',
        name: 'Quick Serve Restaurant Management',
        shortName: 'Quick Serve',
        cluster: 'hospitalityTourism',
      },
      {
        code: 'RFSM',
        name: 'Restaurant & Food Service Management',
        shortName: 'Restaurant & Food Service',
        cluster: 'hospitalityTourism',
      },
      {
        code: 'HTDM',
        name: 'Hospitality Services Team Decision Making',
        shortName: 'Hospitality Services TDM',
        cluster: 'hospitalityTourism',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
      {
        code: 'TTDM',
        name: 'Travel and Tourism Team Decision Making',
        shortName: 'Travel & Tourism TDM',
        cluster: 'hospitalityTourism',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing',
    description: 'Events covering various marketing specializations and retail merchandising',
    events: [
      {
        code: 'PMK',
        name: 'Principles of Marketing',
        shortName: 'Principles of Marketing',
        cluster: 'marketing',
      },
      {
        code: 'AAM',
        name: 'Apparel & Accessories Marketing',
        shortName: 'Apparel & Accessories',
        cluster: 'marketing',
      },
      {
        code: 'ASM',
        name: 'Automotive Services Marketing',
        shortName: 'Automotive',
        cluster: 'marketing',
      },
      {
        code: 'FMS',
        name: 'Food Marketing',
        shortName: 'Food Marketing',
        cluster: 'marketing',
      },
      {
        code: 'MCS',
        name: 'Marketing Communications',
        shortName: 'Marketing Comms',
        cluster: 'marketing',
      },
      {
        code: 'RMS',
        name: 'Retail Merchandising',
        shortName: 'Retail',
        cluster: 'marketing',
      },
      {
        code: 'SEM',
        name: 'Sports & Entertainment Marketing',
        shortName: 'Sports & Entertainment',
        cluster: 'marketing',
      },
      {
        code: 'BTDM',
        name: 'Buying and Merchandising Team Decision Making',
        shortName: 'Buying & Merchandising TDM',
        cluster: 'marketing',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
      {
        code: 'MTDM',
        name: 'Marketing Management Team Decision Making',
        shortName: 'Marketing Management TDM',
        cluster: 'marketing',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
      {
        code: 'STDM',
        name: 'Sports and Entertainment Marketing Team Decision Making',
        shortName: 'Sports & Entertainment Marketing TDM',
        cluster: 'marketing',
        isTeamRoleplay: true,
        expectedSpeakerCount: 2,
      },
    ],
  },
];

/**
 * All interview categories with metadata
 */
export const INTERVIEW_CATEGORIES: InterviewCategoryInfo[] = [
  {
    id: 'general',
    name: 'General Interview',
    description: 'Common interview questions applicable to most roles and industries',
    icon: 'briefcase',
  },
  {
    id: 'finance',
    name: 'Finance',
    description: 'Questions focused on financial analysis, markets, and investment roles',
    icon: 'trending-up',
  },
  {
    id: 'consulting',
    name: 'Consulting',
    description: 'Case-style and behavioral questions for consulting positions',
    icon: 'lightbulb',
  },
  {
    id: 'technical',
    name: 'Technical',
    description: 'Questions covering technical concepts and problem-solving abilities',
    icon: 'code',
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get a DECA cluster by its ID
 */
export function getDecaCluster(clusterId: DecaDrillCluster): DecaClusterInfo | undefined {
  return DECA_CLUSTERS.find(cluster => cluster.id === clusterId);
}

/**
 * Get a DECA event by its code
 */
export function getDecaEvent(eventCode: DecaEvent): DecaEventInfo | undefined {
  for (const cluster of DECA_CLUSTERS) {
    const event = cluster.events.find(e => e.code === eventCode);
    if (event) return event;
  }
  return undefined;
}

/**
 * Get all events for a specific cluster
 */
export function getEventsForCluster(clusterId: DecaDrillCluster): DecaEventInfo[] {
  const cluster = getDecaCluster(clusterId);
  return cluster?.events ?? [];
}

/**
 * Get an interview category by its ID
 */
export function getInterviewCategory(categoryId: InterviewCategory): InterviewCategoryInfo | undefined {
  return INTERVIEW_CATEGORIES.find(category => category.id === categoryId);
}
