# Drills Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a comprehensive Drills page with three practice categories (DECA Drills, Job Interview Practice, AI Generated Scenarios) featuring searchable drill libraries, PDF viewing with preparation timer, and seamless integration with the existing self-practice session flow.

**Architecture:** Multi-page drill selection flow using client-side state management. DECA drills use a cluster/event selection wizard leading to a searchable roleplay list. Job interviews use category selection leading to scenario cards. Both flows present scenarios in hover-effect card grids with detail modals. Selected scenarios open a preparation page with PDF viewer (via OCR extraction), countdown timer, then redirect to the session page with the extracted text as the prompt.

**Tech Stack:** Next.js 14 App Router, TypeScript, Tailwind + CSS Modules, Framer Motion, OCR.space API (engine 2) for PDF text extraction, existing session flow integration

---

## Data Architecture

### DECA Clusters and Events Mapping

```typescript
// Types for DECA drills
type DecaDrillCluster =
  | 'businessManagementAdmin'
  | 'finance'
  | 'hospitalityTourism'
  | 'marketing';

type DecaEvent =
  // Business Management & Administration
  | 'PBM' // Principles of Business Administration
  | 'HRM' // Human Resources Management
  | 'BSM' // Business Services Marketing
  // Finance
  | 'ACT' // Accounting Applications
  | 'BFS' // Business Finance
  | 'PFL' // Personal Financial Literacy
  // Hospitality & Tourism
  | 'HLM' // Hotel & Lodging Management
  | 'QSR' // Quick Serve Restaurant Management
  | 'RFSM' // Restaurant & Food Service Management
  | 'TTDM' // Travel & Tourism
  // Marketing
  | 'AAM' // Apparel & Accessories Marketing
  | 'ASM' // Automotive Services Marketing
  | 'BMM' // Buying & Merchandising
  | 'FMS' // Food Marketing
  | 'MCS' // Marketing Communications
  | 'RMS' // Retail Merchandising
  | 'SEM'; // Sports & Entertainment Marketing

interface DecaRoleplay {
  id: string;
  eventCode: DecaEvent;
  cluster: DecaDrillCluster;
  title: string; // Short title (< 10 words)
  topic: string; // What the roleplay focuses on
  description: string; // Brief description
  pdfUrl: string;
}

// Job Interview types
type InterviewCategory = 'general' | 'finance' | 'consulting' | 'technical';

interface InterviewScenario {
  id: string;
  category: InterviewCategory;
  title: string;
  questionCount: 3 | 5 | 7;
  questions: InterviewQuestion[];
}

interface InterviewQuestion {
  text: string;
  type: 'behavioral' | 'situational' | 'industry-specific' | 'general';
}
```

---

## File Structure Overview

```
frontend/src/
├── app/app/drills/
│   ├── page.tsx                      # Main drills landing (3 options)
│   ├── drills.module.css             # Landing page styles
│   ├── deca/
│   │   ├── page.tsx                  # DECA cluster/event selection
│   │   ├── deca.module.css
│   │   ├── [eventCode]/
│   │   │   ├── page.tsx              # Roleplay list for event
│   │   │   └── roleplayList.module.css
│   ├── job-interview/
│   │   ├── page.tsx                  # Interview category selection
│   │   ├── jobInterview.module.css
│   │   ├── [category]/
│   │   │   ├── page.tsx              # Scenario list
│   │   │   └── scenarioList.module.css
│   ├── prepare/
│   │   ├── page.tsx                  # Preparation page with PDF + timer
│   │   └── prepare.module.css
│   └── ai-scenarios/
│       └── page.tsx                  # Placeholder for AI Generated
├── components/ui/
│   ├── drill-modal.tsx               # Scenario detail modal
│   ├── card-hover-effect.tsx         # Floating hover effect cards
│   └── search-input.tsx              # Search/filter input
├── lib/
│   ├── data/
│   │   ├── deca-roleplays.ts         # DECA roleplay data
│   │   └── interview-scenarios.ts     # Interview scenario data
│   ├── services/
│   │   └── api.ts                    # Add OCR extraction function
│   └── types/
│       └── drills.ts                 # Drill-specific types
backend/src/
├── routes/
│   ├── ocr.ts                        # OCR.space PDF extraction endpoint
│   └── index.ts                      # Mount OCR router
```

---

## Task 1: Create Drill Type Definitions

**Files:**
- Create: `frontend/src/lib/types/drills.ts`

**Step 1: Write type definitions**

```typescript
// frontend/src/lib/types/drills.ts

/**
 * Drills Page Type Definitions
 * Types for DECA roleplays and Job Interview scenarios
 */

// ============================================================================
// DECA Drills Types
// ============================================================================

export type DecaDrillCluster =
  | 'businessManagementAdmin'
  | 'finance'
  | 'hospitalityTourism'
  | 'marketing';

export type DecaEvent =
  // Business Management & Administration
  | 'PBM' // Principles of Business Administration
  | 'HRM' // Human Resources Management
  | 'BSM' // Business Services Marketing
  // Finance
  | 'ACT' // Accounting Applications
  | 'BFS' // Business Finance
  | 'PFL' // Personal Financial Literacy
  // Hospitality & Tourism
  | 'HLM' // Hotel & Lodging Management
  | 'QSR' // Quick Serve Restaurant Management
  | 'RFSM' // Restaurant & Food Service Management
  | 'TTDM' // Travel & Tourism
  // Marketing
  | 'AAM' // Apparel & Accessories Marketing
  | 'ASM' // Automotive Services Marketing
  | 'BMM' // Buying & Merchandising
  | 'FMS' // Food Marketing
  | 'MCS' // Marketing Communications
  | 'RMS' // Retail Merchandising
  | 'SEM'; // Sports & Entertainment Marketing

export interface DecaClusterInfo {
  id: DecaDrillCluster;
  name: string;
  description: string;
  events: DecaEventInfo[];
}

export interface DecaEventInfo {
  code: DecaEvent;
  name: string;
  shortName: string;
  cluster: DecaDrillCluster;
}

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

export type InterviewCategory = 'general' | 'finance' | 'consulting' | 'technical';

export type QuestionType = 'behavioral' | 'situational' | 'industry-specific' | 'general';

export interface InterviewQuestion {
  text: string;
  type: QuestionType;
}

export interface InterviewScenario {
  id: string;
  category: InterviewCategory;
  title: string;
  description: string;
  questionCount: 3 | 5 | 7;
  questions: InterviewQuestion[];
}

export interface InterviewCategoryInfo {
  id: InterviewCategory;
  name: string;
  description: string;
  icon: string;
}

// ============================================================================
// Preparation Flow Types
// ============================================================================

export type DrillType = 'deca' | 'interview';

export interface DrillPrepConfig {
  type: DrillType;
  title: string;
  content: string; // Extracted text from PDF or scenario questions
  sourceUrl?: string; // PDF URL for DECA
  prepTimeMinutes: number;
  metadata: {
    // DECA specific
    eventCode?: DecaEvent;
    cluster?: DecaDrillCluster;
    topic?: string;
    // Interview specific
    category?: InterviewCategory;
    questionCount?: number;
  };
}

// ============================================================================
// Cluster/Event Mapping
// ============================================================================

export const DECA_CLUSTERS: DecaClusterInfo[] = [
  {
    id: 'businessManagementAdmin',
    name: 'Business Management & Administration',
    description: 'HR, business operations, and administrative services',
    events: [
      { code: 'PBM', name: 'Principles of Business Administration', shortName: 'PBM/PBA', cluster: 'businessManagementAdmin' },
      { code: 'HRM', name: 'Human Resources Management', shortName: 'HRM', cluster: 'businessManagementAdmin' },
      { code: 'BSM', name: 'Business Services Marketing', shortName: 'BSM', cluster: 'businessManagementAdmin' },
    ],
  },
  {
    id: 'finance',
    name: 'Finance',
    description: 'Accounting, business finance, and personal financial literacy',
    events: [
      { code: 'ACT', name: 'Accounting Applications', shortName: 'ACT', cluster: 'finance' },
      { code: 'BFS', name: 'Business Finance', shortName: 'BFS', cluster: 'finance' },
      { code: 'PFL', name: 'Personal Financial Literacy', shortName: 'PFL', cluster: 'finance' },
    ],
  },
  {
    id: 'hospitalityTourism',
    name: 'Hospitality & Tourism',
    description: 'Hotels, restaurants, and travel services',
    events: [
      { code: 'HLM', name: 'Hotel & Lodging Management', shortName: 'HLM', cluster: 'hospitalityTourism' },
      { code: 'QSR', name: 'Quick Serve Restaurant Management', shortName: 'QSR', cluster: 'hospitalityTourism' },
      { code: 'RFSM', name: 'Restaurant & Food Service Management', shortName: 'RFSM', cluster: 'hospitalityTourism' },
      { code: 'TTDM', name: 'Travel & Tourism', shortName: 'TTDM', cluster: 'hospitalityTourism' },
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing',
    description: 'Retail, sports, automotive, and specialty marketing',
    events: [
      { code: 'AAM', name: 'Apparel & Accessories Marketing', shortName: 'AAM', cluster: 'marketing' },
      { code: 'ASM', name: 'Automotive Services Marketing', shortName: 'ASM', cluster: 'marketing' },
      { code: 'BMM', name: 'Buying & Merchandising', shortName: 'BMM', cluster: 'marketing' },
      { code: 'FMS', name: 'Food Marketing', shortName: 'FMS', cluster: 'marketing' },
      { code: 'MCS', name: 'Marketing Communications', shortName: 'MCS', cluster: 'marketing' },
      { code: 'RMS', name: 'Retail Merchandising', shortName: 'RMS', cluster: 'marketing' },
      { code: 'SEM', name: 'Sports & Entertainment Marketing', shortName: 'SEM', cluster: 'marketing' },
    ],
  },
];

export const INTERVIEW_CATEGORIES: InterviewCategoryInfo[] = [
  {
    id: 'general',
    name: 'General',
    description: 'Behavioral and situational questions for any role',
    icon: 'briefcase',
  },
  {
    id: 'finance',
    name: 'Finance/Banking',
    description: 'Investment banking, PE, wealth management',
    icon: 'dollar',
  },
  {
    id: 'consulting',
    name: 'Consulting',
    description: 'Strategy, management, and operational consulting',
    icon: 'chart',
  },
  {
    id: 'technical',
    name: 'Technical',
    description: 'Software engineering, PM, and tech roles',
    icon: 'laptop',
  },
];
```

**Step 2: Verify file created**

Run: `cat frontend/src/lib/types/drills.ts | head -20`
Expected: File header and first type definitions visible

**Step 3: Commit**

```bash
git add frontend/src/lib/types/drills.ts
git commit -m "feat(drills): add type definitions for DECA and interview drills"
```

---

## Task 2: Create DECA Roleplay Data

**Files:**
- Create: `frontend/src/lib/data/deca-roleplays.ts`

**Step 1: Create DECA roleplay data file with all 170 roleplays**

```typescript
// frontend/src/lib/data/deca-roleplays.ts

import type { DecaRoleplay } from '../types/drills';

/**
 * DECA Solo Roleplay Practice PDFs
 * 10 roleplays per event, 17 events = 170 total roleplays
 * Organized by cluster and event code
 */

export const DECA_ROLEPLAYS: DecaRoleplay[] = [
  // ============================================================================
  // Business Management & Administration Cluster
  // ============================================================================

  // PBM - Principles of Business Administration
  {
    id: 'pbm-1',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: 'Lucky Customer Service HR Interview',
    topic: 'Human Resources',
    description: 'Human resources position interview focused on customer service skills',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_pbm_web_sample__2_.pdf',
  },
  {
    id: 'pbm-2',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: 'Effective Communication Training',
    topic: 'Professional Development',
    description: 'Communication and professional development training scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_pbm_web_sample.pdf',
  },
  {
    id: 'pbm-3',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: 'Green Water Treatment Phones',
    topic: 'Customer Relations',
    description: 'Handling phone calls and customer relations at water treatment company',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_PBM_CustomerRelations_Sample_RP.pdf',
  },
  {
    id: 'pbm-4',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: 'Clean Up Green Policies',
    topic: 'Operations & Environment',
    description: 'Operations and environmental savings cost analysis',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/616384cfb54c8e44168a0eb7_DECA_PBM_2021_ICDC_Preliminary.pdf',
  },
  {
    id: 'pbm-5',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: '2017 District Business Operations',
    topic: 'Business Operations',
    description: '2017 District event business operations management scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2017_district_event_1.pdf',
  },
  {
    id: 'pbm-6',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: '2017 District Administration',
    topic: 'Business Administration',
    description: '2017 District second business administration scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2017_district_event_2.pdf',
  },
  {
    id: 'pbm-7',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: '2018 District Management',
    topic: 'Management Principles',
    description: '2018 District event business operations and management principles',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2018_district_event_1.pdf',
  },
  {
    id: 'pbm-8',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: '2018 District Administration II',
    topic: 'Business Administration',
    description: '2018 District second event business administration scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2018_district_event_2.pdf',
  },
  {
    id: 'pbm-9',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: '2018 Business Management Practice',
    topic: 'Management Principles',
    description: '2018 practice roleplay scenario for business management principles',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_principle_business_mgt_and_admin_roleplay1.pdf',
  },
  {
    id: 'pbm-10',
    eventCode: 'PBM',
    cluster: 'businessManagementAdmin',
    title: 'Communications Skills Sample',
    topic: 'Effective Communication',
    description: 'Effective communication skills explanation sample scenario',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_pbm_web_sample.pdf',
  },

  // HRM - Human Resources Management
  {
    id: 'hrm-1',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: 'Unlimited Advertising Generations',
    topic: 'Team Management',
    description: 'Handling generational issues and team management at advertising firm',
    pdfUrl: 'https://www.nedeca.org/wp-content/uploads/2018/10/HS_HRM_Web_Sample.pdf',
  },
  {
    id: 'hrm-2',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: 'Dental Technician Benefits',
    topic: 'Employee Benefits',
    description: 'Dental technician benefits analysis and full-time status situation',
    pdfUrl: 'http://novideca.weebly.com/uploads/1/3/8/7/13870728/human_resources_management.pdf',
  },
  {
    id: 'hrm-3',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: 'Hotel Clancy Post-Pandemic',
    topic: 'Organizational Development',
    description: 'Post-pandemic training program and organizational development',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/61638695be7a5b34bcc68c48_DECA_HRM_2021_ICDC_Preliminary_1.pdf',
  },
  {
    id: 'hrm-4',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: 'Middle Town Hospital Feedback',
    topic: 'Employee Retention',
    description: 'Employee feedback systems and turnover reduction at hospital',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a3b2fd81fbfe2875615e9_DECA_HRM_2020_District_Event_1.pdf',
  },
  {
    id: 'hrm-5',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: '2018 HR Roleplay Practice I',
    topic: 'HR Management',
    description: '2018 HR roleplay practice scenario one',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hrm_roleplay1.pdf',
  },
  {
    id: 'hrm-6',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: '2018 HR Roleplay Practice II',
    topic: 'Employee Relations',
    description: '2018 HR roleplay practice scenario two - employee relations',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hrm_roleplay2.pdf',
  },
  {
    id: 'hrm-7',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: '2018 HR Roleplay Practice III',
    topic: 'Professional Development',
    description: '2018 HR roleplay practice scenario three - professional development',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hrm_roleplay3.pdf',
  },
  {
    id: 'hrm-8',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: '2017 District HR Scenario I',
    topic: 'HR Policy',
    description: '2017 District HR scenario focused on human resources policy',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hrm_2017_district_event_1.pdf',
  },
  {
    id: 'hrm-9',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: '2017 District HR Scenario II',
    topic: 'Staffing & Recruitment',
    description: '2017 District HR scenario focused on staffing and recruitment',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hrm_2017_district_event_2.pdf',
  },
  {
    id: 'hrm-10',
    eventCode: 'HRM',
    cluster: 'businessManagementAdmin',
    title: '2018 District HR Event',
    topic: 'HR Practices',
    description: '2018 District HR event scenario - HR management practices',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hrm_2018_district_event_1.pdf',
  },

  // BSM - Business Services Marketing
  {
    id: 'bsm-1',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: 'Infobox Wait Times',
    topic: 'Customer Relations',
    description: 'Customer service wait times and service improvement at Infobox',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_BSM_CustomerRelations_Sample_RP.pdf',
  },
  {
    id: 'bsm-2',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: 'Professional Affairs Social Media',
    topic: 'Social Media Marketing',
    description: 'Social media planning and promotional marketing for professional affairs',
    pdfUrl: 'http://hhsdecachapter.weebly.com/uploads/5/6/2/4/5624009/hs_bsm_web_sample.pdf',
  },
  {
    id: 'bsm-3',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: 'Solutions IT Market Research',
    topic: 'Marketing Research',
    description: 'Client retention and marketing research survey at Solutions IT',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_bsm_web_sample.pdf',
  },
  {
    id: 'bsm-4',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: 'Upright Business Airport Marketing',
    topic: 'Business Traveler Marketing',
    description: 'Business traveler marketing at airport for Upright Business Solutions',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b6ec3bfe85ae3702993a2_DECA_BSM_2020_District_Event_1.pdf',
  },
  {
    id: 'bsm-5',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: 'City Chamber Membership',
    topic: 'Business Outreach',
    description: 'New business outreach and membership for City Chamber of Commerce',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fce87f7074e17434686e49_DECA_BSM_2023_District_Event_2_CR.pdf',
  },
  {
    id: 'bsm-6',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: 'Foreign Market Expansion',
    topic: 'International Business',
    description: 'Foreign market business expansion planning and global markets',
    pdfUrl: 'https://www.missouricareereducation.org/doc/advmarketing/Global_InstrActivity4_BSM.pdf',
  },
  {
    id: 'bsm-7',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: 'Carter Business Rebranding',
    topic: 'Promotional Plan',
    description: 'Business renaming and promotional strategy for Carter business',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dcdc7e938604335892b6fe_DECA_BSM_2024_District_Event_1.pdf',
  },
  {
    id: 'bsm-8',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: '2018 BSM Roleplay I',
    topic: 'Business Services',
    description: '2018 BSM roleplay scenario one - business services marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_bsm_roleplay1.pdf',
  },
  {
    id: 'bsm-9',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: '2018 BSM Roleplay II',
    topic: 'Marketing Strategy',
    description: '2018 BSM roleplay scenario two - marketing strategy',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_bsm_roleplay2.pdf',
  },
  {
    id: 'bsm-10',
    eventCode: 'BSM',
    cluster: 'businessManagementAdmin',
    title: '2017 District BSM Event',
    topic: 'Business Marketing',
    description: '2017 District BSM event one - business marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/bsm_2017_district_event_1.pdf',
  },

  // ============================================================================
  // Finance Cluster
  // ============================================================================

  // ACT - Accounting Applications
  {
    id: 'act-1',
    eventCode: 'ACT',
    cluster: 'finance',
    title: "Piper's Pets Financial Statements",
    topic: 'Accounts Receivable/Payable',
    description: "Year-end financial statements for Piper's Pets",
    pdfUrl: 'https://hsedeca.weebly.com/uploads/2/8/6/2/2862338/accounting.pdf',
  },
  {
    id: 'act-2',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Monaco Company Journal Entries',
    topic: 'Journal Entry Errors',
    description: 'Correcting journal entry errors for Monaco Company',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dce381c54fb417604c9c8a_DECA_ACT_2024_District_Event_2.pdf',
  },
  {
    id: 'act-3',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Dene Company Inventory Costing',
    topic: 'FIFO/LIFO Inventory',
    description: 'Inventory costing methods (FIFO/LIFO) for Dene Company',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dce3dce7bd1f052a6a2877_DECA_ACT_2024_District_Event_1.pdf',
  },
  {
    id: 'act-4',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'New Gym Chart of Accounts',
    topic: 'Account Classification',
    description: 'Account classification setup for new gym business',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fce3cf72e9c30b2c6405f3_DECA_ACT_2023_District_Event_2_CR.pdf',
  },
  {
    id: 'act-5',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Tasty Dairy Delight GAAP Audit',
    topic: 'Accounting Standards',
    description: 'GAAP auditing and accounting standards at Tasty Dairy Delight',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd8ead8f1c62ff2a6401a_DECA_ACT_2023_District_Event_1_CR.pdf',
  },
  {
    id: 'act-6',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Photos Yourway Bank Reconciliation',
    topic: 'Bank Reconciliation',
    description: 'Bank reconciliation corrections for Photos Yourway',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053be46612d074949de84_DECA_ACT_2022_Association_Event_2.pdf',
  },
  {
    id: 'act-7',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Studio Closing Entries',
    topic: 'Closing Entries',
    description: 'Closing entries and expansion analysis for studio business',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053ba407b6b88121f9d71_DECA_ACT_2022_Association_Event_1.pdf',
  },
  {
    id: 'act-8',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Sneaker Reseller Inventory',
    topic: 'Cost of Goods Sold',
    description: 'Inventory valuation methods and COGS for sneaker reseller',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053c210ae18d619bb373d_DECA_ACT_2022_ICDC_Preliminary_1_CR.pdf',
  },
  {
    id: 'act-9',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Matrix Wholesale Budget',
    topic: 'Budgeting',
    description: 'Purchase budget preparation for Matrix wholesale business',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/6163879da49c8f84e73a3d9a_DECA_ACT_2021_ICDC_Preliminary_1.pdf',
  },
  {
    id: 'act-10',
    eventCode: 'ACT',
    cluster: 'finance',
    title: 'Rocking Ribs Cost Accounting',
    topic: 'CVP/Breakeven Analysis',
    description: 'Cost accounting and CVP/breakeven analysis for Rocking Ribs restaurant',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_act_web_sample.pdf',
  },

  // BFS - Business Finance
  {
    id: 'bfs-1',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Photo Designs Investments',
    topic: 'Insurance/Investments',
    description: 'Financial planning and investments for Photo Designs',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_BFS_FinancialAnalysis_Sample_RP.pdf',
  },
  {
    id: 'bfs-2',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Gem Pagoda Depreciation',
    topic: 'Financial Statement Analysis',
    description: 'Depreciation expense analysis for Gem Pagoda',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_bfs_web_sample__1_.pdf',
  },
  {
    id: 'bfs-3',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Working Capital Cash Flow',
    topic: 'Cash Flow/Credit Policy',
    description: 'Working capital and cash flow management scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_bfs_web_sample.pdf',
  },
  {
    id: 'bfs-4',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Bottle Distributors Stocks',
    topic: 'Capital Markets',
    description: 'Stocks, bonds, and capital markets analysis for Bottle Distributors',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c21a0c153f128ea565c080_DECA_BFS_2025_District_Event_2.pdf',
  },
  {
    id: 'bfs-5',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Fisher Industries NPV',
    topic: 'Capital Budgeting',
    description: 'Investment NPV analysis and capital budgeting for Fisher Industries',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dce2373cdc6ae12ee1ac29_DECA_BFS_2024_District_Event_1.pdf',
  },
  {
    id: 'bfs-6',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Electronics Region Elimination',
    topic: 'Contribution Margin',
    description: 'Region elimination analysis and contribution margin for electronics company',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/64b19d87ef97825e0d3b2f13_DECA_BFS_2023_ICDC_Preliminary_1.pdf',
  },
  {
    id: 'bfs-7',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Amarama Robots ROI',
    topic: 'ROI/Automation',
    description: 'Productivity cost analysis and ROI for Amarama robots',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/616387443580b536002b6514_DECA_BFS_2021_ICDC_Preliminary_1.pdf',
  },
  {
    id: 'bfs-8',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Client Financial Status Team',
    topic: 'Financial Counseling',
    description: 'Client financial status and team decision for financial counseling',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_FTDM_FinancialAnalysis_Sample_RP.pdf',
  },
  {
    id: 'bfs-9',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Travel Change Currency Exchange',
    topic: 'Banking Operations',
    description: 'Currency exchange operations for Travel Change',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_PFN_CommunicationSkills_Sample_RP.pdf',
  },
  {
    id: 'bfs-10',
    eventCode: 'BFS',
    cluster: 'finance',
    title: 'Timber Valley Equipment',
    topic: 'Accounting Equation',
    description: 'Equipment purchase decision using accounting equation for Timber Valley',
    pdfUrl: 'https://www.deforest.k12.wi.us/cms_files/resources/ACT_2014_District_Event_2.pdf',
  },

  // PFL - Personal Financial Literacy
  {
    id: 'pfl-1',
    eventCode: 'PFL',
    cluster: 'finance',
    title: '2020 Credit Counseling Investing',
    topic: 'Credit/Debt & Investing',
    description: '2020 PFL credit counseling and investing scenario',
    pdfUrl: 'https://nilesnorthbusiness.weebly.com/uploads/3/7/2/1/37215033/pfl_-_2020_test_materials.pdf',
  },
  {
    id: 'pfl-2',
    eventCode: 'PFL',
    cluster: 'finance',
    title: 'College Student Checking',
    topic: 'Banking/Checking Accounts',
    description: 'College student checking accounts explanation scenario',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e051de10ae1841f2b82e2a_DECA_PFL_2022_Asso_Event_1.pdf',
  },
  {
    id: 'pfl-3',
    eventCode: 'PFL',
    cluster: 'finance',
    title: 'Bank Loan Credit Report',
    topic: 'Credit Reports',
    description: 'Bank loan and credit report guidance scenario',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399ea14ca2be2713508e12f_DECA_PFL_2021_District_Event_Virtual.pdf',
  },
  {
    id: 'pfl-4',
    eventCode: 'PFL',
    cluster: 'finance',
    title: 'Sample Exam Investing',
    topic: 'Comprehensive Financial Literacy',
    description: 'Sample exam with investing scenarios',
    pdfUrl: 'https://gtowndeca.weebly.com/uploads/3/1/4/3/31437899/hs_financial_literacy_sample_exam.pdf',
  },
  {
    id: 'pfl-5',
    eventCode: 'PFL',
    cluster: 'finance',
    title: '2022 PFL Comprehensive',
    topic: 'Budgeting/Insurance',
    description: '2022 PFL comprehensive exam materials',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e04ccd9766971f75c02aaf_1257T_PFL_B22.pdf',
  },
  {
    id: 'pfl-6',
    eventCode: 'PFL',
    cluster: 'finance',
    title: '2024 PFL Exam Scenarios',
    topic: 'Comprehensive Planning',
    description: '2024 PFL exam with comprehensive financial planning scenarios',
    pdfUrl: 'https://cdn.prod.website-files.com/614e10e1200f163424ddb67c/669943716dc63ac829609f9d_1295_HS_PFL_T_B24.pdf',
  },
  {
    id: 'pfl-7',
    eventCode: 'PFL',
    cluster: 'finance',
    title: 'PFL Event Guidelines 2024-25',
    topic: 'Event Standards',
    description: 'Official PFL event guidelines and standards for 2024-25',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67fe85774bfad83f669df382_HS_PFL_Guidelines.pdf',
  },
  {
    id: 'pfl-8',
    eventCode: 'PFL',
    cluster: 'finance',
    title: 'Roleplay Tips Guide',
    topic: 'Preparation & Strategy',
    description: 'DECA roleplay tips and guidance for preparation',
    pdfUrl: 'https://core-docs.s3.amazonaws.com/documents/asset/uploaded_file/1894162/Tips_on_How_to_Win_a_DECA_Role-Play.pdf',
  },
  {
    id: 'pfl-9',
    eventCode: 'PFL',
    cluster: 'finance',
    title: 'Flower Power Shop Safety',
    topic: 'Operations & Safety',
    description: 'Operations and safety scenario for Flower Power shop',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d991fcf029f05b70642d_DECA_PMK_2025_District_Event.pdf',
  },
  {
    id: 'pfl-10',
    eventCode: 'PFL',
    cluster: 'finance',
    title: 'Souvenir Town Ethics',
    topic: 'Ethical Decision-Making',
    description: 'Ethics scenario decision at Souvenir Town',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd0d9e3fd0ecfe30477bd_DECA_PMK_2023_District_Event_CR.pdf',
  },

  // ============================================================================
  // Hospitality & Tourism Cluster
  // ============================================================================

  // HLM - Hotel & Lodging Management
  {
    id: 'hlm-1',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: 'Cityscape Hotel Pricing Dispute',
    topic: 'Guest Complaints',
    description: 'Guest complaint about room pricing at Cityscape Hotel',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a40982269b97eede0e4fd_DECA_HLM_2022_District_Event_1.pdf',
  },
  {
    id: 'hlm-2',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: 'Milestone Hotel Business Promotion',
    topic: 'Marketing Campaign',
    description: 'Business transient promotion campaign for Milestone Hotel',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e054649dcb9b77d4d70707_DECA_HLM_2022_Association_Event_2.pdf',
  },
  {
    id: 'hlm-3',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: 'Hotel Virtual District Event',
    topic: 'Operations Management',
    description: 'Virtual district event scenario for hotel operations management',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a3fa4cb3f553438b9124c_DECA_HLM_2021_District_Event_1_Virtual.pdf',
  },
  {
    id: 'hlm-4',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: '2018 HLM Practice I',
    topic: 'Hospitality Operations',
    description: '2018 HLM Practice Roleplay One - hospitality operations',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hlm_roleplay1.pdf',
  },
  {
    id: 'hlm-5',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: '2018 HLM Practice II',
    topic: 'Hotel Management',
    description: '2018 HLM Practice Roleplay Two - hotel management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hlm_roleplay2.pdf',
  },
  {
    id: 'hlm-6',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: '2018 HLM Practice III',
    topic: 'Guest Services',
    description: '2018 HLM Practice Roleplay Three - guest services',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hlm_roleplay3.pdf',
  },
  {
    id: 'hlm-7',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: '2018 HLM District I',
    topic: 'Operations Scenario',
    description: '2018 HLM District Event One - operations scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2018_district_event_1.pdf',
  },
  {
    id: 'hlm-8',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: '2018 HLM District II',
    topic: 'Marketing Management',
    description: '2018 HLM District Event Two - marketing management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2018_district_event_2.pdf',
  },
  {
    id: 'hlm-9',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: '2017 HLM District',
    topic: 'Lodging Services',
    description: '2017 HLM District Event One - lodging services',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2017_district_event_1.pdf',
  },
  {
    id: 'hlm-10',
    eventCode: 'HLM',
    cluster: 'hospitalityTourism',
    title: '2016 HLM District',
    topic: 'Hotel Operations',
    description: '2016 HLM District Event One - hotel operations',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2016_district_event_1.pdf',
  },

  // QSR - Quick Serve Restaurant Management
  {
    id: 'qsr-1',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: 'Burger Country Fixings Bar',
    topic: 'Operational Efficiency',
    description: 'Fixings bar operations efficiency at Burger Country',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2617266e1c3dc35becc7_DECA_QSRM_2020_District_Event_1.pdf',
  },
  {
    id: 'qsr-2',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: 'Taco City Breakfast Promo',
    topic: 'Promotional Campaign',
    description: 'New breakfast menu promotional campaign for Taco City',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/61638666f0f33efcba51b7f9_DECA_QSRM_2021_ICDC_Preliminary_1.pdf',
  },
  {
    id: 'qsr-3',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: 'World Restaurant Loyalty',
    topic: 'Customer Retention',
    description: 'Customer loyalty program for World Restaurant chain',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_QSRM_Marketing_Sample_RP.pdf',
  },
  {
    id: 'qsr-4',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: 'Coffee Break Chain Marketing',
    topic: 'Brand Marketing',
    description: 'Brand marketing scenario for Coffee Break chain',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_qsrm_web_sample.pdf',
  },
  {
    id: 'qsr-5',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: '2018 QSRM Practice I',
    topic: 'Quick Serve Operations',
    description: '2018 QSRM Practice Roleplay One - quick serve operations',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_qsrm_roleplay1.pdf',
  },
  {
    id: 'qsr-6',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: '2018 QSRM Practice II',
    topic: 'Restaurant Management',
    description: '2018 QSRM Practice Roleplay Two - restaurant management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_qsrm_roleplay2.pdf',
  },
  {
    id: 'qsr-7',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: '2018 QSRM Practice III',
    topic: 'Customer Service',
    description: '2018 QSRM Practice Roleplay Three - customer service',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_qsrm_roleplay3.pdf',
  },
  {
    id: 'qsr-8',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: '2018 QSRM District',
    topic: 'Operations Scenario',
    description: '2018 QSRM District Event One - operations scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/qsrm_2018_district_event_1.pdf',
  },
  {
    id: 'qsr-9',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: '2017 QSRM District',
    topic: 'Restaurant Marketing',
    description: '2017 QSRM District Event One - restaurant marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/qsrm_2017_district_event_1.pdf',
  },
  {
    id: 'qsr-10',
    eventCode: 'QSR',
    cluster: 'hospitalityTourism',
    title: '2016 QSRM District',
    topic: 'Quick Serve Management',
    description: '2016 QSRM District Event One - quick serve management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/qsrm_2016_district_event_1.pdf',
  },

  // RFSM - Restaurant & Food Service Management
  {
    id: 'rfsm-1',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: 'Fun Time Loyalty Program',
    topic: 'Customer Loyalty',
    description: 'Customer loyalty program for Fun Time Restaurant',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a1c1e7f9e3140b3508c6a_DECA_RFSM_2022_District_Event_1.pdf',
  },
  {
    id: 'rfsm-2',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: 'Rooster Restaurant Menu Marketing',
    topic: 'Menu Marketing',
    description: 'Chicken menu marketing for Rooster Restaurant',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/6163864789877d4e36d75ead_DECA_RFSM_2021_ICDC_Preliminary_1.pdf',
  },
  {
    id: 'rfsm-3',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: 'Sushi Place Table Service',
    topic: 'Operational Risk',
    description: 'Table service changes and operational risk assessment at Sushi Place',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e054b6830d4f0ef98e9d86_DECA_RFSM_2022_ICDC_Preliminary_1_CR.pdf',
  },
  {
    id: 'rfsm-4',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: "Clayton's Blueberry Menu",
    topic: 'Menu Item Marketing',
    description: "Menu addition marketing for Clayton's Blueberry restaurant",
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_RFSM_Marketing_Sample_RP.pdf',
  },
  {
    id: 'rfsm-5',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: 'RFSM Web Sample Selling',
    topic: 'Sales & Selling',
    description: 'RFSM Web Sample selling scenario',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_rfsm_web_sample.pdf',
  },
  {
    id: 'rfsm-6',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: '2024 RFSM District',
    topic: 'Restaurant Management',
    description: '2024 RFSM District Event scenario - restaurant management',
    pdfUrl: 'https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/65dcaf011111214f2eabec73_DECA_RFSM_2024_District_Event_1.pdf',
  },
  {
    id: 'rfsm-7',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: '2021 Virtual RFSM District',
    topic: 'Food Service Operations',
    description: '2021 Virtual RFSM District Event - food service operations',
    pdfUrl: 'https://www.deca.org/wp-content/uploads/2021/03/DECA_RFSM_2021_District_Event_1_Virtual.pdf',
  },
  {
    id: 'rfsm-8',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: '2018 RFSM District',
    topic: 'Restaurant Operations',
    description: '2018 RFSM District Event Scenario - restaurant operations',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/rfsm_2018_district_event_1.pdf',
  },
  {
    id: 'rfsm-9',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: '2017 RFSM District',
    topic: 'Food Service Marketing',
    description: '2017 RFSM District Event Scenario - food service marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/rfsm_2017_district_event_1.pdf',
  },
  {
    id: 'rfsm-10',
    eventCode: 'RFSM',
    cluster: 'hospitalityTourism',
    title: '2016 RFSM District',
    topic: 'Restaurant Management',
    description: '2016 RFSM District Event Scenario - restaurant management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/rfsm_2016_district_event_1.pdf',
  },

  // TTDM - Travel & Tourism
  {
    id: 'ttdm-1',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: 'Fun Times Amusement Parks',
    topic: 'Promotional Plan',
    description: 'Promotional plan for Fun Times Amusement Parks',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1da80b24d9193ed3c2972_DECA_TTDM_2025_District_Event.pdf',
  },
  {
    id: 'ttdm-2',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: 'Eternity Island Resort',
    topic: 'Sales & Marketing',
    description: 'Family marketing for Eternity Island Resort',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e0532373c2a57a41383915_DECA_TTDM_2022_ICDC_Preliminary_-CR.pdf',
  },
  {
    id: 'ttdm-3',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: 'Cloud Air In-Flight Magazine',
    topic: 'Branding & Publications',
    description: 'In-flight magazine branding decision for Cloud Air',
    pdfUrl: 'https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/639946d5c5970c5306d60ba0_DECA_TTDM_2022_District_Event.pdf',
  },
  {
    id: 'ttdm-4',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: 'Tourism Partner Hotel Tickets',
    topic: 'Channel Management',
    description: 'Hotel ticket sales and channel management for tourism partner',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639945e919fc9215cc97e3bf_DECA_TTDM_2020_District_Event.pdf',
  },
  {
    id: 'ttdm-5',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: 'Needy Baby Travel Products',
    topic: 'Promotional Campaign',
    description: 'Promotional campaign for Needy Baby travel products',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_TTDM_Promotion_Sample_RP.pdf',
  },
  {
    id: 'ttdm-6',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: 'Sky Cruise Airline Orlando',
    topic: 'Airline Promotion',
    description: 'Orlando marketing for Sky Cruise Airline',
    pdfUrl: 'https://www.deforest.k12.wi.us/cms_files/resources/TTDM_2014_District_Event_2.pdf',
  },
  {
    id: 'ttdm-7',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: '2010 State Tourism',
    topic: 'Travel Marketing',
    description: '2010 State Event tourism scenario - travel marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/ttdm_stateevent2010_2.pdf',
  },
  {
    id: 'ttdm-8',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: '2018 Hospitality Tourism District',
    topic: 'Tourism Management',
    description: '2018 Hospitality Tourism District Event - tourism management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/htdm_2018_district_event_1.pdf',
  },
  {
    id: 'ttdm-9',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: '2017 Hospitality Tourism District',
    topic: 'Travel Services',
    description: '2017 Hospitality Tourism District Event - travel services',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/htdm_2017_district_event.pdf',
  },
  {
    id: 'ttdm-10',
    eventCode: 'TTDM',
    cluster: 'hospitalityTourism',
    title: '2016 Hospitality Tourism District',
    topic: 'Hospitality Marketing',
    description: '2016 Hospitality Tourism District Event - hospitality marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/htdm_2016_district_event_1.pdf',
  },

  // ============================================================================
  // Marketing Cluster
  // ============================================================================

  // AAM - Apparel & Accessories Marketing
  {
    id: 'aam-1',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: 'Post-Pandemic Clothing Plan',
    topic: 'Market Planning',
    description: 'Marketing plan for post-pandemic clothing market',
    pdfUrl: 'https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/63992f8431c4d868c3576424_DECA_AAM_2022_District_Event_1.pdf',
  },
  {
    id: 'aam-2',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: 'Fashion Certified Children',
    topic: 'Promotion',
    description: 'Children apparel promotion for Fashion Certified',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_aam_web_sample__1_.pdf',
  },
  {
    id: 'aam-3',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: 'Superior Looks Fast Fashion',
    topic: 'Product Management',
    description: 'Fast fashion partnership for Superior Looks',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dcd9229386043358902d6c_DECA_AAM_2024_District_Event_2.pdf',
  },
  {
    id: 'aam-4',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: 'Hot Shot Plus-Sized Apparel',
    topic: 'Channel Management',
    description: 'Plus-sized apparel distribution for Hot Shot',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fce18a7c3ddc48d54c493e_DECA_AAM_2023_District_Event_2_CR.pdf',
  },
  {
    id: 'aam-5',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: 'Apparel Website Promotion',
    topic: 'Promotion',
    description: 'Website promotion strategy for apparel retailer',
    pdfUrl: 'https://www.deforest.k12.wi.us/cms_files/resources/AAM_2014_District_Event_2.pdf',
  },
  {
    id: 'aam-6',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: '2017 Apparel Marketing',
    topic: 'Marketing Management',
    description: 'Apparel marketing district event 2017',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399277d80d7b2c56fc8bf29_DECA_AAM_2017_District_Event_1.pdf',
  },
  {
    id: 'aam-7',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: 'Cloth Denim Back-to-School',
    topic: 'Promotion',
    description: 'Back-to-school promotional campaign for Cloth Denim',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63992ec3f94995327aed3993_DECA_AAM_2020_District_Event_2.pdf',
  },
  {
    id: 'aam-8',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: 'Design+ Older Demographic',
    topic: 'Selling',
    description: 'Older demographic marketing plan for Design+',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053d5266baf77be0d9613_DECA_AAM_2022_ICDC_Preliminary_1-CR.pdf',
  },
  {
    id: 'aam-9',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: '2018 Apparel District',
    topic: 'Marketing',
    description: 'Apparel retailer 2018 district scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/deca_aam_2018_district_event_1.pdf',
  },
  {
    id: 'aam-10',
    eventCode: 'AAM',
    cluster: 'marketing',
    title: '2014 Apparel Promotional',
    topic: 'Promotion',
    description: 'Apparel marketing 2014 promotional plan',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/aam_2014_district_event_2.pdf',
  },

  // ASM - Automotive Services Marketing
  {
    id: 'asm-1',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'Presti Auto Battery Sales',
    topic: 'Selling',
    description: 'Battery sales scenario for Presti Auto Supply',
    pdfUrl: 'http://hhsdecachapter.weebly.com/uploads/5/6/2/4/5624009/hs_asm_web_sample.pdf',
  },
  {
    id: 'asm-2',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'Auto Dealership Service Center',
    topic: 'Customer Relations',
    description: 'Service center improvements for auto dealership',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/61638769f0f33e38ba528f4e_DECA_ASM_2021_ICDC_Preliminary_1.pdf',
  },
  {
    id: 'asm-3',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'Top Ride Auto Repair Referral',
    topic: 'Customer Relations',
    description: 'Customer referral program for Top Ride Auto Repair',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_asm_web_sample__1_.pdf',
  },
  {
    id: 'asm-4',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'Johnson Family Elite Sunday',
    topic: 'Economics',
    description: 'Sunday operations economics for Johnson Family Elite',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_ASM_Economics_Sample_RP.pdf',
  },
  {
    id: 'asm-5',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'Used Car Sales Models',
    topic: 'Communications',
    description: 'Used car sales business models and communications',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053f5489e5c3074547028_DECA_ASM_2022_Association_Event_1.pdf',
  },
  {
    id: 'asm-6',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'Central City Raven Upselling',
    topic: 'Selling',
    description: 'Upselling benefits for Central City Raven dealership',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd47fbeb0e42007ff0620_DECA_ASM_2023_District_Event_1_CR.pdf',
  },
  {
    id: 'asm-7',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: '2021 Auto Services Virtual',
    topic: 'Marketing',
    description: 'Auto services 2021 district virtual event',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b79b7559724f6b4adf149_DECA_ASM_2021_District_Event_1_Virtual.pdf',
  },
  {
    id: 'asm-8',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: '2022 Auto Marketing',
    topic: 'Marketing Management',
    description: 'Auto marketing 2022 district event',
    pdfUrl: 'https://www.deca.org/wp-content/uploads/2022/03/DECA_ASM_2022_District_Event_1.pdf',
  },
  {
    id: 'asm-9',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'California DECA Auto Roleplay',
    topic: 'State Competition',
    description: 'California DECA auto services roleplay',
    pdfUrl: 'https://leadershipcentral-prod-917.s3.us-west-2.amazonaws.com/cadeca/schedules/scdc/2023/ASM-RP1.pdf',
  },
  {
    id: 'asm-10',
    eventCode: 'ASM',
    cluster: 'marketing',
    title: 'Automotive Services Sample',
    topic: 'Customer Service',
    description: 'Automotive services sample roleplay scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_asm_web_sample.pdf',
  },

  // BMM - Buying & Merchandising
  {
    id: 'bmm-1',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: "Payton's New Department",
    topic: 'Product Management',
    description: "New department planning for Payton's department store",
    pdfUrl: 'https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/639b6c644dbd2026c3b23141_DECA_BTDM_2022_District_Event.pdf',
  },
  {
    id: 'bmm-2',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: 'Friendly Foods Floral Outsourcing',
    topic: 'Operations',
    description: 'Floral outsourcing decision for Friendly Foods',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1dae3ce169ac2379f18d9_DECA_BTDM_2025_District_Event.pdf',
  },
  {
    id: 'bmm-3',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: 'Navigate Motorcycle Branding',
    topic: 'Product Management',
    description: 'Motorcycle merchandise branding for Navigate',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_btdm_web_sample.pdf',
  },
  {
    id: 'bmm-4',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: '2014 Buying Merchandising',
    topic: 'Economics',
    description: 'Buying merchandising 2014 district event - economics',
    pdfUrl: 'https://www.deforest.k12.wi.us/cms_files/resources/BTDM_2014_District_Event_2.pdf',
  },
  {
    id: 'bmm-5',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: '2018 BTDM Team Decision',
    topic: 'Team Decision Making',
    description: 'Buying merchandising team decision 2018',
    pdfUrl: 'https://mrbirklidsclass.files.wordpress.com/2018/12/2018_btdm.pdf',
  },
  {
    id: 'bmm-6',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: 'BTDM Selling Sample',
    topic: 'Selling',
    description: 'BTDM selling sample roleplay practice',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_BTDM_Selling_Sample_RP.pdf',
  },
  {
    id: 'bmm-7',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: 'BTDM Motorcycle Merchandise',
    topic: 'Merchandising',
    description: 'BTDM motorcycle brand merchandise planning',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_btdm_web_sample.pdf',
  },
  {
    id: 'bmm-8',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: '2018 BTDM District',
    topic: 'Buying',
    description: 'BTDM 2018 district event scenario - buying',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/btdm_2018_district_event_1.pdf',
  },
  {
    id: 'bmm-9',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: '2017 BTDM District',
    topic: 'Merchandising',
    description: 'BTDM 2017 district buying scenario - merchandising',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/btdm_2017_district_event.pdf',
  },
  {
    id: 'bmm-10',
    eventCode: 'BMM',
    cluster: 'marketing',
    title: '2016 BTDM District',
    topic: 'Buying & Merchandising',
    description: 'BTDM 2016 district event scenario',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/btdm_2016_district_event_1.pdf',
  },

  // FMS - Food Marketing
  {
    id: 'fms-1',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: 'Big Time Foods Private Label',
    topic: 'Product Management',
    description: 'Premium private label for Big Time Foods',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_fms_web_sample.pdf',
  },
  {
    id: 'fms-2',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: 'Bright Foods Local Products',
    topic: 'Community Relations',
    description: 'Local products spotlight for Bright Foods',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e0544da744ecc415cc3565_DECA_FMS_2022_Association_Event_1.pdf',
  },
  {
    id: 'fms-3',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: '2023 Food Marketing District',
    topic: 'Marketing',
    description: 'Food marketing 2023 district scenario',
    pdfUrl: 'https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/63fcdc3043dc8271607e1b03_DECA_FMS_2023_District_Event_1_CR.pdf',
  },
  {
    id: 'fms-4',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: 'Go Foods Soup Rebranding',
    topic: 'Product Management',
    description: 'Soup packaging rebrand for Go Foods',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1dcd7afb79f04adead5c5_DECA_FMS_2025_District_Event_1.pdf',
  },
  {
    id: 'fms-5',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: 'Clover Foods Floral to Meals',
    topic: 'Operations',
    description: 'Floral to meals transition for Clover Foods',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b646d55e1689f33d7b556_DECA_FMS_2021_District_Event_1_Virtual.pdf',
  },
  {
    id: 'fms-6',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: '2016 Food Marketing District',
    topic: 'Marketing',
    description: 'Food marketing 2016 district event',
    pdfUrl: 'https://www.ahschools.us/cms/lib/MN01909485/Centricity/Domain/4964/DECA_FMS_2016_District_2.pdf',
  },
  {
    id: 'fms-7',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: '2018 FMS Roleplay',
    topic: 'Selling',
    description: 'Food marketing 2018 roleplay scenario - selling',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_fms_roleplay1.pdf',
  },
  {
    id: 'fms-8',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: '2018 FMS District',
    topic: 'Marketing',
    description: 'FMS 2018 district event scenario - marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/fms_2018_district_event_1.pdf',
  },
  {
    id: 'fms-9',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: '2017 FMS District',
    topic: 'Merchandising',
    description: 'FMS 2017 district event practice - merchandising',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/fms_2017_district_event_1.pdf',
  },
  {
    id: 'fms-10',
    eventCode: 'FMS',
    cluster: 'marketing',
    title: '2016 FMS District Grocery',
    topic: 'Promotion',
    description: 'FMS 2016 district grocery marketing - promotion',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/fms_2016_district_event_1.pdf',
  },

  // MCS - Marketing Communications
  {
    id: 'mcs-1',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: 'LUXE Chocolates Advertising',
    topic: 'Premium Brand Image',
    description: 'Premium advertising campaign for LUXE Chocolates',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e05490640c3e7c192bd902_DECA_MCS_2022_ICDC_Preliminary_1_CR.pdf',
  },
  {
    id: 'mcs-2',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: 'House of Vitamins Instagram',
    topic: 'Social Media Engagement',
    description: 'Instagram strategy for House of Vitamins',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_MCS_Marketing_Sample_RP.pdf',
  },
  {
    id: 'mcs-3',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: 'ITCH Salons Lice Treatment',
    topic: 'Brand Perception',
    description: 'Brand perception management for ITCH Salons lice treatment',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/mcs_roleplay1.pdf',
  },
  {
    id: 'mcs-4',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: 'TOY FACTORY Bankruptcy',
    topic: 'Crisis Communications',
    description: 'Bankruptcy communications plan for TOY FACTORY',
    pdfUrl: 'https://mrbirklidsclass.files.wordpress.com/2018/12/2018_mcs.pdf',
  },
  {
    id: 'mcs-5',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: 'ITCH Salons Positioning',
    topic: 'Market Positioning',
    description: 'Market positioning strategy for ITCH Salons',
    pdfUrl: 'https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_mcs_web_sample.pdf',
  },
  {
    id: 'mcs-6',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: '2018 MCS District',
    topic: 'Marketing Communications',
    description: '2018 MCS District Event Scenario - marketing communications',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/mcs_2018_district_event_1.pdf',
  },
  {
    id: 'mcs-7',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: '2017 MCS District',
    topic: 'Advertising Campaign',
    description: '2017 MCS District Event Scenario - advertising campaign',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/mcs_2017_district_event_1.pdf',
  },
  {
    id: 'mcs-8',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: '2016 MCS District',
    topic: 'Promotional Communications',
    description: '2016 MCS District Event Scenario - promotional communications',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/mcs_2016_district_event_1.pdf',
  },
  {
    id: 'mcs-9',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: "GREEN'S GROCERY Battery Surplus",
    topic: 'Promotional Marketing',
    description: "Battery surplus promotion for GREEN'S GROCERY",
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/6163847c717d20310856230d_DECA_PMK_2021_ICDC_Preliminary.pdf',
  },
  {
    id: 'mcs-10',
    eventCode: 'MCS',
    cluster: 'marketing',
    title: 'Marketing Career Development',
    topic: 'Professional Skills',
    description: 'Marketing career development interview scenario',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_PMK_ProfessionalDevelopment_Sample_RP.pdf',
  },

  // RMS - Retail Merchandising
  {
    id: 'rms-1',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: 'BULLSEYE Gen Z Products',
    topic: 'Product Development',
    description: 'Gen Z teen products targeting for BULLSEYE',
    pdfUrl: 'https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_RMS_ProductServiceMgmt_Sample_RP.pdf',
  },
  {
    id: 'rms-2',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: 'FORWARD Data Breach',
    topic: 'Crisis Management',
    description: 'Credit card data breach response for FORWARD',
    pdfUrl: 'https://www.nedeca.org/wp-content/uploads/2018/10/HS_RMS_Web_Sample.pdf',
  },
  {
    id: 'rms-3',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: 'HEALTH ARENA Shopper Program',
    topic: 'Customer Loyalty',
    description: 'Preferred shopper program for HEALTH ARENA',
    pdfUrl: 'http://willsouthdeca.weebly.com/uploads/3/9/6/2/39625563/marketing-retail_merchandising_role_play.pdf',
  },
  {
    id: 'rms-4',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: 'MARKET PLACE Seasonal Merch',
    topic: 'Inventory Timing',
    description: 'Seasonal merchandise scheduling for MARKET PLACE',
    pdfUrl: 'https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e054cb10ae188e1ebcff2b_DECA_RMS_2022_ICDC_Preliminary_1_CR.pdf',
  },
  {
    id: 'rms-5',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: 'CARE MORE Diaper Pricing',
    topic: 'Ethical Pricing',
    description: 'Ethical diaper pricing decision for CARE MORE drugstore',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcf21e835e8677303fd12f_DECA_RMS_2023_District_Event_2_CR.pdf',
  },
  {
    id: 'rms-6',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: '2018 DECA RMS Roleplay I',
    topic: 'Retail Merchandising',
    description: '2018 DECA RMS roleplay scenario - retail merchandising practice',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_rms_roleplay1.pdf',
  },
  {
    id: 'rms-7',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: '2018 DECA RMS Roleplay II',
    topic: 'Merchandise Management',
    description: '2018 DECA RMS roleplay scenario - merchandise management practice',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_rms_roleplay2.pdf',
  },
  {
    id: 'rms-8',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: '2016 District RMS',
    topic: 'Retail Operations',
    description: '2016 District RMS competition scenario - retail operations',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/rms_2016_district_event_1.pdf',
  },
  {
    id: 'rms-9',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: '2017 District RMS',
    topic: 'Merchandising Strategy',
    description: '2017 District RMS competition scenario - merchandising strategy',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/rms_2017_district_event_1.pdf',
  },
  {
    id: 'rms-10',
    eventCode: 'RMS',
    cluster: 'marketing',
    title: '2018 District RMS',
    topic: 'Store Management',
    description: '2018 District RMS competition scenario - store management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/rms_2018_district_event_1.pdf',
  },

  // SEM - Sports & Entertainment Marketing
  {
    id: 'sem-1',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: 'Tournament Sporting Goods Hours',
    topic: 'Store Economics',
    description: 'Hours extension economics for Tournament Sporting Goods',
    pdfUrl: 'https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f9cc11dd59595d821cb5_DECA_SEM_2022_District_Event_1.pdf',
  },
  {
    id: 'sem-2',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: 'Mane Lanes Bowling Rejuvenation',
    topic: 'Venue Marketing',
    description: 'Bowling alley rejuvenation strategy for Mane Lanes',
    pdfUrl: 'https://mrbirklidsclass.files.wordpress.com/2018/12/2018_sem.pdf',
  },
  {
    id: 'sem-3',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2018 SEM Selling Instructional',
    topic: 'Customer Building',
    description: '2018 SEM selling instructional roleplay - customer building',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_sem_roleplay1.pdf',
  },
  {
    id: 'sem-4',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2018 SEM Market Planning',
    topic: 'Entertainment Marketing',
    description: '2018 SEM market planning roleplay - entertainment marketing plan',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_sem_roleplay2.pdf',
  },
  {
    id: 'sem-5',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2018 SEM Promotion',
    topic: 'Sports Event Promotion',
    description: '2018 SEM promotion roleplay scenario - sports event promotion',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_sem_roleplay3.pdf',
  },
  {
    id: 'sem-6',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2015 District SEM I',
    topic: 'Sports Marketing Practice',
    description: '2015 District SEM competition scenario - sports marketing practice',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2015_district_event_1.pdf',
  },
  {
    id: 'sem-7',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2015 District SEM II',
    topic: 'Entertainment Venue',
    description: '2015 District SEM competition scenario - entertainment venue',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2015_district_event_2.pdf',
  },
  {
    id: 'sem-8',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2016 District SEM',
    topic: 'Sports Facility Marketing',
    description: '2016 District SEM competition scenario - sports facility marketing',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2016_district_event_1.pdf',
  },
  {
    id: 'sem-9',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2017 District SEM',
    topic: 'Recreation Management',
    description: '2017 District SEM competition scenario - recreation management',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2017_district_event_1.pdf',
  },
  {
    id: 'sem-10',
    eventCode: 'SEM',
    cluster: 'marketing',
    title: '2018 District SEM',
    topic: 'Sporting Goods Retail',
    description: '2018 District SEM competition scenario - sporting goods retail',
    pdfUrl: 'https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2018_district_event_1.pdf',
  },
];

/**
 * Helper function to get roleplays by event code
 */
export function getRoleplaysByEvent(eventCode: DecaEvent): DecaRoleplay[] {
  return DECA_ROLEPLAYS.filter(rp => rp.eventCode === eventCode);
}

/**
 * Helper function to get roleplays by cluster
 */
export function getRoleplaysByCluster(cluster: DecaDrillCluster): DecaRoleplay[] {
  return DECA_ROLEPLAYS.filter(rp => rp.cluster === cluster);
}

/**
 * Helper function to search roleplays by title
 */
export function searchRoleplays(query: string, eventCode?: DecaEvent): DecaRoleplay[] {
  const normalizedQuery = query.toLowerCase().trim();
  let results = DECA_ROLEPLAYS;

  if (eventCode) {
    results = results.filter(rp => rp.eventCode === eventCode);
  }

  if (normalizedQuery) {
    results = results.filter(rp =>
      rp.title.toLowerCase().includes(normalizedQuery) ||
      rp.topic.toLowerCase().includes(normalizedQuery) ||
      rp.description.toLowerCase().includes(normalizedQuery)
    );
  }

  return results;
}
```

**Step 2: Verify data is correct**

Run: `grep -c "id:" frontend/src/lib/data/deca-roleplays.ts`
Expected: 170 (10 roleplays x 17 events)

**Step 3: Commit**

```bash
git add frontend/src/lib/data/deca-roleplays.ts
git commit -m "feat(drills): add DECA roleplay data with 170 practice scenarios"
```

---

## Task 3: Create Interview Scenario Data

**Files:**
- Create: `frontend/src/lib/data/interview-scenarios.ts`

**Step 1: Create interview scenario data file**

This file will contain all 48 interview scenarios from the job_interview_questions.md document. Due to space constraints in this plan, I'll show the structure and first few scenarios:

```typescript
// frontend/src/lib/data/interview-scenarios.ts

import type { InterviewScenario, InterviewCategory } from '../types/drills';

/**
 * Job Interview Practice Scenarios
 * 12 scenarios per category, 4 categories = 48 total scenarios
 * 4 with 3 questions, 4 with 5 questions, 4 with 7 questions per category
 */

export const INTERVIEW_SCENARIOS: InterviewScenario[] = [
  // ============================================================================
  // CONSULTING
  // ============================================================================

  // 3-Question Scenarios
  {
    id: 'c1',
    category: 'consulting',
    title: 'Strategy Consultant - Client Engagement',
    description: 'Quick assessment of consulting aptitude focusing on learning agility, client management, and problem-solving frameworks',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time you had to quickly learn about an industry or topic you knew nothing about. How did you approach it?',
        type: 'behavioral',
      },
      {
        text: "A client disagrees with your team's recommendation despite strong data supporting it. How would you handle this?",
        type: 'situational',
      },
      {
        text: 'What frameworks do you typically use when approaching an ambiguous business problem?',
        type: 'industry-specific',
      },
    ],
  },
  // ... (remaining 47 scenarios following same structure)
];

/**
 * Helper function to get scenarios by category
 */
export function getScenariosByCategory(category: InterviewCategory): InterviewScenario[] {
  return INTERVIEW_SCENARIOS.filter(s => s.category === category);
}

/**
 * Helper function to get scenarios by question count
 */
export function getScenariosByQuestionCount(count: 3 | 5 | 7, category?: InterviewCategory): InterviewScenario[] {
  let results = INTERVIEW_SCENARIOS.filter(s => s.questionCount === count);
  if (category) {
    results = results.filter(s => s.category === category);
  }
  return results;
}

/**
 * Helper function to search scenarios
 */
export function searchScenarios(query: string, category?: InterviewCategory): InterviewScenario[] {
  const normalizedQuery = query.toLowerCase().trim();
  let results = INTERVIEW_SCENARIOS;

  if (category) {
    results = results.filter(s => s.category === category);
  }

  if (normalizedQuery) {
    results = results.filter(s =>
      s.title.toLowerCase().includes(normalizedQuery) ||
      s.description.toLowerCase().includes(normalizedQuery)
    );
  }

  return results;
}
```

**Note:** The full file should contain all 48 scenarios from job_interview_questions.md, following the same structure shown above.

**Step 2: Verify data is correct**

Run: `grep -c "id:" frontend/src/lib/data/interview-scenarios.ts`
Expected: 48 (12 scenarios x 4 categories)

**Step 3: Commit**

```bash
git add frontend/src/lib/data/interview-scenarios.ts
git commit -m "feat(drills): add interview scenario data with 48 practice scenarios"
```

---

## Task 4: Create UI Components - Drill Modal

**Files:**
- Create: `frontend/src/components/ui/drill-modal.tsx`

**Step 1: Write the drill modal component**

```typescript
// frontend/src/components/ui/drill-modal.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { X, Clock, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useOnClickOutside } from "usehooks-ts";

interface DrillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (prepTimeMinutes: number) => void;
  title: string;
  subtitle?: string;
  badges: { label: string; color?: string }[];
  description: string;
  children?: React.ReactNode;
}

const PREP_TIME_OPTIONS = [5, 10, 15, 20];

export default function DrillModal({
  isOpen,
  onClose,
  onStart,
  title,
  subtitle,
  badges,
  description,
  children,
}: DrillModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null) as React.RefObject<HTMLDivElement>;
  const [prepTime, setPrepTime] = useState(10);
  const [showTimeDropdown, setShowTimeDropdown] = useState(false);

  useOnClickOutside(modalRef, () => onClose());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            ref={overlayRef}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === overlayRef.current) {
                onClose();
              }
            }}
          />

          {/* Modal */}
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4 py-6 sm:p-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              ref={modalRef}
              className="relative mx-auto w-full max-w-lg rounded-2xl border border-[var(--pp-border)] bg-[var(--pp-surface)] p-6 shadow-2xl"
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{
                scale: 0.95,
                y: 10,
                opacity: 0,
                transition: { duration: 0.15 },
              }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
            >
              {/* Close Button */}
              <motion.button
                className="absolute right-4 top-4 rounded-full p-1.5 text-[var(--pp-text-muted)] transition-colors hover:bg-[var(--pp-bg-subtle)] hover:text-[var(--pp-text)]"
                onClick={onClose}
                whileHover={{ rotate: 90 }}
                transition={{ duration: 0.2 }}
              >
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </motion.button>

              {/* Header */}
              <div className="mb-4 pr-8">
                {subtitle && (
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[var(--pp-accent-2)]">
                    {subtitle}
                  </p>
                )}
                <h3 className="font-display text-xl font-bold tracking-tight text-[var(--pp-text)]">
                  {title}
                </h3>
              </div>

              {/* Badges */}
              {badges.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {badges.map((badge, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
                      style={{
                        backgroundColor: badge.color ? `${badge.color}15` : "rgba(116, 192, 68, 0.1)",
                        color: badge.color || "var(--pp-accent-2)",
                        border: `1px solid ${badge.color ? `${badge.color}30` : "rgba(116, 192, 68, 0.2)"}`,
                      }}
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}

              {/* Description */}
              <p className="mb-6 text-sm leading-relaxed text-[var(--pp-text-muted)]">
                {description}
              </p>

              {/* Additional Content */}
              {children && <div className="mb-6">{children}</div>}

              {/* Prep Time Selector */}
              <div className="mb-6">
                <label className="mb-2 block text-sm font-semibold text-[var(--pp-text)]">
                  Preparation Time
                </label>
                <div className="relative">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-xl border-2 border-[var(--pp-border)] bg-[var(--pp-bg-subtle)] px-4 py-3 text-left transition-colors hover:border-[var(--pp-accent)] focus:border-[var(--pp-accent)] focus:outline-none"
                    onClick={() => setShowTimeDropdown(!showTimeDropdown)}
                  >
                    <span className="flex items-center gap-2 text-[var(--pp-text)]">
                      <Clock className="h-4 w-4 text-[var(--pp-accent)]" />
                      {prepTime} minutes
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--pp-text-muted)] transition-transform ${
                        showTimeDropdown ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {showTimeDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute left-0 right-0 top-full z-10 mt-2 overflow-hidden rounded-xl border border-[var(--pp-border)] bg-[var(--pp-surface)] shadow-lg"
                      >
                        {PREP_TIME_OPTIONS.map((time) => (
                          <button
                            key={time}
                            type="button"
                            className={`w-full px-4 py-3 text-left text-sm transition-colors hover:bg-[var(--pp-bg-subtle)] ${
                              prepTime === time
                                ? "bg-[rgba(116,192,68,0.1)] font-semibold text-[var(--pp-accent-2)]"
                                : "text-[var(--pp-text)]"
                            }`}
                            onClick={() => {
                              setPrepTime(time);
                              setShowTimeDropdown(false);
                            }}
                          >
                            {time} minutes
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  type="button"
                  className="flex-1 rounded-full border border-[var(--pp-border)] bg-[var(--pp-surface)] px-6 py-3 text-sm font-bold text-[var(--pp-text-muted)] transition-colors hover:border-[var(--pp-text-muted)] hover:text-[var(--pp-text)]"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-full bg-[var(--pp-accent)] px-6 py-3 text-sm font-bold text-white shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl"
                  style={{ boxShadow: "0 8px 24px rgba(116, 192, 68, 0.30)" }}
                  onClick={() => onStart(prepTime)}
                >
                  Start Practice
                </button>
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
```

**Step 2: Verify component renders**

Run: `cd frontend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/components/ui/drill-modal.tsx
git commit -m "feat(drills): add drill modal component with prep time selector"
```

---

## Task 5: Create UI Components - Card Hover Effect

**Files:**
- Create: `frontend/src/components/ui/card-hover-effect.tsx`

**Step 1: Write the card hover effect component**

```typescript
// frontend/src/components/ui/card-hover-effect.tsx
"use client";

import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

export interface HoverEffectItem {
  id: string;
  title: string;
  description: string;
  badges?: { label: string; color?: string }[];
  onClick?: () => void;
}

interface HoverEffectProps {
  items: HoverEffectItem[];
  className?: string;
}

export function HoverEffect({ items, className }: HoverEffectProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3",
        className
      )}
    >
      {items.map((item, idx) => (
        <div
          key={item.id}
          className="group relative block h-full w-full cursor-pointer p-2"
          onMouseEnter={() => setHoveredIndex(idx)}
          onMouseLeave={() => setHoveredIndex(null)}
          onClick={item.onClick}
        >
          <AnimatePresence>
            {hoveredIndex === idx && (
              <motion.span
                className="absolute inset-0 block h-full w-full rounded-2xl bg-[var(--pp-accent)]"
                layoutId="hoverBackground"
                initial={{ opacity: 0 }}
                animate={{
                  opacity: 0.08,
                  transition: { duration: 0.15 },
                }}
                exit={{
                  opacity: 0,
                  transition: { duration: 0.15, delay: 0.2 },
                }}
              />
            )}
          </AnimatePresence>
          <HoverCard>
            {item.badges && item.badges.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {item.badges.map((badge, bidx) => (
                  <span
                    key={bidx}
                    className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                    style={{
                      backgroundColor: badge.color ? `${badge.color}15` : "rgba(116, 192, 68, 0.1)",
                      color: badge.color || "var(--pp-accent-2)",
                    }}
                  >
                    {badge.label}
                  </span>
                ))}
              </div>
            )}
            <HoverCardTitle>{item.title}</HoverCardTitle>
            <HoverCardDescription>{item.description}</HoverCardDescription>
          </HoverCard>
        </div>
      ))}
    </div>
  );
}

export function HoverCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative z-20 h-full w-full overflow-hidden rounded-2xl border border-[var(--pp-border)] bg-[var(--pp-surface)] p-5 transition-all duration-200 group-hover:border-[var(--pp-accent)]",
        className
      )}
    >
      <div className="relative z-50">{children}</div>
    </div>
  );
}

export function HoverCardTitle({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <h4
      className={cn(
        "font-display text-base font-bold tracking-tight text-[var(--pp-text)]",
        className
      )}
    >
      {children}
    </h4>
  );
}

export function HoverCardDescription({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "mt-2 text-sm leading-relaxed text-[var(--pp-text-muted)]",
        className
      )}
    >
      {children}
    </p>
  );
}
```

**Step 2: Verify component renders**

Run: `cd frontend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/components/ui/card-hover-effect.tsx
git commit -m "feat(drills): add card hover effect component with floating animation"
```

---

## Task 6: Create Search Input Component

**Files:**
- Create: `frontend/src/components/ui/search-input.tsx`

**Step 1: Write the search input component**

```typescript
// frontend/src/components/ui/search-input.tsx
"use client";

import { Search, X } from "lucide-react";
import { useRef, useEffect } from "react";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
}

export default function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  autoFocus = false,
  className = "",
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  return (
    <div className={`relative ${className}`}>
      <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pp-text-muted)]" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border-2 border-[var(--pp-border)] bg-[var(--pp-bg-subtle)] py-3 pl-11 pr-10 text-sm text-[var(--pp-text)] placeholder-[var(--pp-text-muted)] transition-colors focus:border-[var(--pp-accent)] focus:bg-[var(--pp-surface)] focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--pp-text-muted)] transition-colors hover:bg-[var(--pp-bg-subtle)] hover:text-[var(--pp-text)]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
```

**Step 2: Verify component renders**

Run: `cd frontend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/components/ui/search-input.tsx
git commit -m "feat(drills): add search input component"
```

---

## Task 7: Create Drills Landing Page

**Files:**
- Create: `frontend/src/app/app/drills/page.tsx`
- Create: `frontend/src/app/app/drills/drills.module.css`

**Step 1: Write the drills landing page**

```typescript
// frontend/src/app/app/drills/page.tsx
"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BookOpen, Briefcase, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import styles from "./drills.module.css";

const DRILL_OPTIONS = [
  {
    id: "deca",
    title: "DECA Drills",
    description: "Practice with 170 official DECA solo roleplay scenarios across 17 events",
    icon: BookOpen,
    href: "/app/drills/deca",
    color: "#74c044",
    count: "170 scenarios",
  },
  {
    id: "interview",
    title: "Job Interview Practice",
    description: "Prepare for consulting, finance, tech, and general interviews",
    icon: Briefcase,
    href: "/app/drills/job-interview",
    color: "#3b82f6",
    count: "48 scenarios",
  },
  {
    id: "ai",
    title: "AI Generated Scenarios",
    description: "Get personalized practice scenarios tailored to your needs",
    icon: Sparkles,
    href: "/app/drills/ai-scenarios",
    color: "#8b5cf6",
    count: "Coming soon",
    disabled: true,
  },
];

export default function DrillsPage() {
  const router = useRouter();

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <Link href="/app" className={styles.backLink}>
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <div className={styles.badge}>
          <span className={styles.badgeDot} />
          Practice Drills
        </div>
        <h1 className={styles.title}>Choose Your Practice</h1>
        <p className={styles.subtitle}>
          Select a drill type to start practicing with structured scenarios
        </p>
      </div>

      {/* Options Grid */}
      <div className={styles.grid}>
        {DRILL_OPTIONS.map((option, idx) => (
          <motion.div
            key={option.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
          >
            <button
              type="button"
              className={`${styles.card} ${option.disabled ? styles.cardDisabled : ""}`}
              onClick={() => !option.disabled && router.push(option.href)}
              disabled={option.disabled}
            >
              <div
                className={styles.iconWrap}
                style={{ backgroundColor: `${option.color}15`, color: option.color }}
              >
                <option.icon className="h-6 w-6" />
              </div>
              <div className={styles.cardContent}>
                <h3 className={styles.cardTitle}>{option.title}</h3>
                <p className={styles.cardDesc}>{option.description}</p>
                <span
                  className={styles.cardCount}
                  style={{ color: option.disabled ? "var(--pp-text-muted)" : option.color }}
                >
                  {option.count}
                </span>
              </div>
              {!option.disabled && (
                <div className={styles.cardArrow}>
                  <ArrowLeft className="h-5 w-5 rotate-180" />
                </div>
              )}
            </button>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Write the CSS module**

```css
/* frontend/src/app/app/drills/drills.module.css */
.container {
  min-height: calc(100vh - 200px);
  padding: 48px 24px;
  max-width: 800px;
  margin: 0 auto;
}

.header {
  text-align: center;
  margin-bottom: 48px;
}

.backLink {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pp-text-muted);
  margin-bottom: 24px;
  transition: color 0.2s ease;
}

.backLink:hover {
  color: var(--pp-accent-2);
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(116, 192, 68, 0.10);
  border: 1px solid rgba(116, 192, 68, 0.18);
  color: var(--pp-text);
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 16px;
}

.badgeDot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--pp-accent);
}

.title {
  margin: 0;
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.1;
  font-size: 36px;
  color: var(--pp-text);
}

.subtitle {
  margin: 12px 0 0 0;
  color: var(--pp-text-muted);
  font-size: 15px;
  max-width: 42ch;
  margin-left: auto;
  margin-right: auto;
}

.grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 24px;
  border-radius: var(--pp-radius);
  border: 2px solid var(--pp-border);
  background: var(--pp-surface);
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: left;
}

.card:hover:not(.cardDisabled) {
  border-color: var(--pp-accent);
  transform: translateY(-2px);
  box-shadow: var(--pp-shadow);
}

.cardDisabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.iconWrap {
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: grid;
  place-items: center;
}

.cardContent {
  flex: 1;
  min-width: 0;
}

.cardTitle {
  margin: 0 0 4px 0;
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-weight: 800;
  font-size: 18px;
  letter-spacing: -0.02em;
  color: var(--pp-text);
}

.cardDesc {
  margin: 0 0 8px 0;
  font-size: 14px;
  color: var(--pp-text-muted);
  line-height: 1.4;
}

.cardCount {
  font-size: 12px;
  font-weight: 700;
}

.cardArrow {
  flex-shrink: 0;
  color: var(--pp-text-muted);
  transition: transform 0.2s ease, color 0.2s ease;
}

.card:hover:not(.cardDisabled) .cardArrow {
  transform: translateX(4px);
  color: var(--pp-accent);
}

@media (max-width: 600px) {
  .container {
    padding: 24px 16px;
  }

  .title {
    font-size: 28px;
  }

  .card {
    padding: 20px;
  }

  .iconWrap {
    width: 48px;
    height: 48px;
  }
}
```

**Step 3: Verify page loads**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/app/app/drills/page.tsx frontend/src/app/app/drills/drills.module.css
git commit -m "feat(drills): add drills landing page with three practice options"
```

---

## Task 8: Create Backend OCR Endpoint

**Files:**
- Create: `backend/src/routes/ocr.ts`
- Modify: `backend/src/routes/index.ts`

**Step 1: Write the OCR endpoint**

```typescript
// backend/src/routes/ocr.ts
import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { pdfLimiter } from '../middleware/rateLimit.js';
import { env } from '../env.js';

export const ocrRouter = Router();

const OcrRequestSchema = z.object({
  pdfUrl: z.string().url(),
});

/**
 * Extract text from a PDF URL using OCR.space API (Engine 2)
 * This is used for DECA drill PDFs that are hosted externally
 */
ocrRouter.post(
  '/',
  authMiddleware,
  pdfLimiter,
  async (req, res, next) => {
    try {
      const e = env();
      const apiKey = e.OCR_API_KEY;

      if (!apiKey) {
        res.status(500).json({ error: 'OCR API key not configured' });
        return;
      }

      const parsed = OcrRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
        return;
      }

      const { pdfUrl } = parsed.data;

      // Call OCR.space API with Engine 2 for better PDF handling
      const formData = new URLSearchParams();
      formData.append('url', pdfUrl);
      formData.append('apikey', apiKey);
      formData.append('OCREngine', '2'); // Engine 2 for better PDF text extraction
      formData.append('isTable', 'true'); // Better handling of formatted text
      formData.append('scale', 'true'); // Scale image for better OCR

      const ocrResponse = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        body: formData,
      });

      if (!ocrResponse.ok) {
        console.error('[OCR] API request failed:', ocrResponse.status, ocrResponse.statusText);
        res.status(502).json({ error: 'OCR service unavailable' });
        return;
      }

      const ocrResult = await ocrResponse.json();

      if (ocrResult.IsErroredOnProcessing) {
        console.error('[OCR] Processing error:', ocrResult.ErrorMessage);
        res.status(422).json({
          error: 'Failed to extract text from PDF',
          details: ocrResult.ErrorMessage
        });
        return;
      }

      // Combine text from all parsed results (multiple pages)
      const extractedText = ocrResult.ParsedResults
        ?.map((result: { ParsedText?: string }) => result.ParsedText || '')
        .join('\n\n')
        .trim() || '';

      if (!extractedText) {
        res.status(422).json({
          error: 'No text could be extracted from the PDF. The file may contain only images.',
        });
        return;
      }

      const wordCount = extractedText.split(/\s+/).filter((w: string) => w.length > 0).length;

      res.json({
        text: extractedText,
        wordCount,
        source: 'ocr.space',
      });
    } catch (error) {
      console.error('[OCR] Error:', error);
      next(error);
    }
  }
);
```

**Step 2: Add OCR_API_KEY to env.ts**

Modify `backend/src/env.ts` to include `OCR_API_KEY`:

```typescript
// Add to the env schema
OCR_API_KEY: z.string().optional(),
```

**Step 3: Mount the router**

Modify `backend/src/routes/index.ts`:

```typescript
import { ocrRouter } from './ocr.js';

// Add after existing routes
v1Router.use('/ocr-extract', ocrRouter);
```

**Step 4: Run backend tests**

Run: `cd backend && npm test`
Expected: All tests pass

**Step 5: Commit**

```bash
git add backend/src/routes/ocr.ts backend/src/routes/index.ts backend/src/env.ts
git commit -m "feat(api): add OCR endpoint for extracting text from PDF URLs"
```

---

## Task 9: Add OCR API Function to Frontend

**Files:**
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Add the OCR extract function**

Add to `frontend/src/lib/services/api.ts`:

```typescript
/**
 * Response from OCR extraction endpoint
 */
export interface OcrExtractResponse {
  text: string;
  wordCount: number;
  source: string;
}

/**
 * Extract text from a PDF URL using OCR
 */
export async function extractPdfFromUrl(pdfUrl: string): Promise<OcrExtractResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/ocr-extract`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ pdfUrl }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to extract PDF text' }));
    throw new Error(error.error || 'Failed to extract PDF text');
  }

  return response.json();
}
```

**Step 2: Verify types**

Run: `cd frontend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat(api): add frontend function for OCR PDF extraction"
```

---

## Task 10: Create DECA Event Selection Page

**Files:**
- Create: `frontend/src/app/app/drills/deca/page.tsx`
- Create: `frontend/src/app/app/drills/deca/deca.module.css`

**Step 1: Write the DECA selection page**

```typescript
// frontend/src/app/app/drills/deca/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Search } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DECA_CLUSTERS, type DecaDrillCluster, type DecaEventInfo } from "@/lib/types/drills";
import styles from "./deca.module.css";

export default function DecaSelectionPage() {
  const router = useRouter();
  const [selectedCluster, setSelectedCluster] = useState<DecaDrillCluster | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const selectedClusterData = selectedCluster
    ? DECA_CLUSTERS.find(c => c.id === selectedCluster)
    : null;

  // Filter events based on search
  const filteredEvents = selectedClusterData?.events.filter(event =>
    event.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    event.shortName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEventSelect = (event: DecaEventInfo) => {
    router.push(`/app/drills/deca/${event.code.toLowerCase()}`);
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <Link href="/app/drills" className={styles.backLink}>
          <ArrowLeft className="h-4 w-4" />
          Back to Drills
        </Link>
        <div className={styles.badge}>
          <span className={styles.badgeDot} />
          DECA Practice
        </div>
        <h1 className={styles.title}>
          {selectedCluster ? "Select Your Event" : "Select Your Cluster"}
        </h1>
        <p className={styles.subtitle}>
          {selectedCluster
            ? `Choose an event from ${selectedClusterData?.name}`
            : "Choose your DECA career cluster to see available events"}
        </p>
      </div>

      {/* Back to clusters button */}
      {selectedCluster && (
        <button
          type="button"
          className={styles.backToCluster}
          onClick={() => {
            setSelectedCluster(null);
            setSearchQuery("");
          }}
        >
          <ArrowLeft className="h-4 w-4" />
          Change Cluster
        </button>
      )}

      {/* Search (only when cluster is selected) */}
      {selectedCluster && (
        <div className={styles.searchWrap}>
          <Search className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
          />
        </div>
      )}

      {/* Cluster Selection */}
      <AnimatePresence mode="wait">
        {!selectedCluster ? (
          <motion.div
            key="clusters"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={styles.grid}
          >
            {DECA_CLUSTERS.map((cluster, idx) => (
              <motion.button
                key={cluster.id}
                type="button"
                className={styles.clusterCard}
                onClick={() => setSelectedCluster(cluster.id)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <div className={styles.clusterContent}>
                  <h3 className={styles.clusterTitle}>{cluster.name}</h3>
                  <p className={styles.clusterDesc}>{cluster.description}</p>
                  <span className={styles.clusterCount}>
                    {cluster.events.length} events
                  </span>
                </div>
                <ChevronRight className={styles.clusterArrow} />
              </motion.button>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="events"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={styles.eventGrid}
          >
            {filteredEvents?.map((event, idx) => (
              <motion.button
                key={event.code}
                type="button"
                className={styles.eventCard}
                onClick={() => handleEventSelect(event)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
              >
                <span className={styles.eventCode}>{event.shortName}</span>
                <span className={styles.eventName}>{event.name}</span>
                <ChevronRight className={styles.eventArrow} />
              </motion.button>
            ))}
            {filteredEvents?.length === 0 && (
              <p className={styles.noResults}>No events match your search</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

**Step 2: Write the CSS module**

```css
/* frontend/src/app/app/drills/deca/deca.module.css */
.container {
  min-height: calc(100vh - 200px);
  padding: 48px 24px;
  max-width: 700px;
  margin: 0 auto;
}

.header {
  text-align: center;
  margin-bottom: 32px;
}

.backLink {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pp-text-muted);
  margin-bottom: 24px;
  transition: color 0.2s ease;
}

.backLink:hover {
  color: var(--pp-accent-2);
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(116, 192, 68, 0.10);
  border: 1px solid rgba(116, 192, 68, 0.18);
  color: var(--pp-text);
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 16px;
}

.badgeDot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--pp-accent);
}

.title {
  margin: 0;
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.1;
  font-size: 32px;
  color: var(--pp-text);
}

.subtitle {
  margin: 12px 0 0 0;
  color: var(--pp-text-muted);
  font-size: 15px;
}

.backToCluster {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  border-radius: 999px;
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  font-size: 13px;
  font-weight: 600;
  color: var(--pp-text-muted);
  cursor: pointer;
  transition: all 0.2s ease;
  margin-bottom: 20px;
}

.backToCluster:hover {
  border-color: var(--pp-text-muted);
  color: var(--pp-text);
}

.searchWrap {
  position: relative;
  margin-bottom: 24px;
}

.searchIcon {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  width: 18px;
  height: 18px;
  color: var(--pp-text-muted);
}

.searchInput {
  width: 100%;
  padding: 14px 16px 14px 48px;
  border-radius: var(--pp-radius-sm);
  border: 2px solid var(--pp-border);
  background: var(--pp-bg-subtle);
  font-size: 15px;
  color: var(--pp-text);
  transition: all 0.2s ease;
}

.searchInput:focus {
  outline: none;
  border-color: var(--pp-accent);
  background: var(--pp-surface);
}

.searchInput::placeholder {
  color: var(--pp-text-muted);
}

.grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.clusterCard {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  border-radius: var(--pp-radius);
  border: 2px solid var(--pp-border);
  background: var(--pp-surface);
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: left;
  width: 100%;
}

.clusterCard:hover {
  border-color: var(--pp-accent);
  transform: translateY(-2px);
  box-shadow: var(--pp-shadow-soft);
}

.clusterContent {
  flex: 1;
  min-width: 0;
}

.clusterTitle {
  margin: 0 0 4px 0;
  font-family: var(--pp-font-display), ui-sans-serif, system-ui, sans-serif;
  font-weight: 700;
  font-size: 16px;
  color: var(--pp-text);
}

.clusterDesc {
  margin: 0 0 6px 0;
  font-size: 13px;
  color: var(--pp-text-muted);
}

.clusterCount {
  font-size: 12px;
  font-weight: 700;
  color: var(--pp-accent-2);
}

.clusterArrow {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  color: var(--pp-text-muted);
  transition: transform 0.2s ease, color 0.2s ease;
}

.clusterCard:hover .clusterArrow {
  transform: translateX(4px);
  color: var(--pp-accent);
}

.eventGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}

.eventCard {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-radius: var(--pp-radius-sm);
  border: 2px solid var(--pp-border);
  background: var(--pp-surface);
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: left;
}

.eventCard:hover {
  border-color: var(--pp-accent);
  background: rgba(116, 192, 68, 0.05);
}

.eventCode {
  flex-shrink: 0;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(116, 192, 68, 0.1);
  font-size: 12px;
  font-weight: 800;
  color: var(--pp-accent-2);
}

.eventName {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  color: var(--pp-text);
}

.eventArrow {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  color: var(--pp-text-muted);
  transition: transform 0.2s ease, color 0.2s ease;
}

.eventCard:hover .eventArrow {
  transform: translateX(4px);
  color: var(--pp-accent);
}

.noResults {
  grid-column: 1 / -1;
  text-align: center;
  color: var(--pp-text-muted);
  font-size: 14px;
  padding: 40px 20px;
}

@media (max-width: 600px) {
  .container {
    padding: 24px 16px;
  }

  .title {
    font-size: 26px;
  }

  .eventGrid {
    grid-template-columns: 1fr;
  }
}
```

**Step 3: Verify page loads**

Run: `cd frontend && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/app/app/drills/deca/page.tsx frontend/src/app/app/drills/deca/deca.module.css
git commit -m "feat(drills): add DECA cluster and event selection page"
```

---

## Tasks 11-18: Remaining Implementation

Due to the length of this plan, I'll summarize the remaining tasks. Each follows the same pattern as above:

### Task 11: Create DECA Roleplay List Page
- Path: `frontend/src/app/app/drills/deca/[eventCode]/page.tsx`
- Displays all 10 roleplays for selected event with HoverEffect cards
- Search filtering by title/topic
- Opens DrillModal on card click

### Task 12: Create Job Interview Category Selection Page
- Path: `frontend/src/app/app/drills/job-interview/page.tsx`
- Shows 4 category cards (general, finance, consulting, technical)
- Routes to category-specific scenario list

### Task 13: Create Job Interview Scenario List Page
- Path: `frontend/src/app/app/drills/job-interview/[category]/page.tsx`
- Displays 12 scenarios for selected category
- Groups by question count (3, 5, 7)
- Opens DrillModal with questions preview

### Task 14: Create Preparation Page
- Path: `frontend/src/app/app/drills/prepare/page.tsx`
- Receives drill config via URL params/localStorage
- For DECA: Fetches PDF via OCR, displays extracted text
- For Interviews: Displays scenario questions
- Countdown timer (default 10 min, configurable)
- "Continue" button redirects to session with prompt

### Task 15: Create Drill Storage Utility
- Path: `frontend/src/lib/storage/drillStorage.ts`
- Functions: `saveDrillPrep()`, `getDrillPrep()`, `clearDrillPrep()`
- Stores drill config with 1-hour TTL

### Task 16: Integrate with Session Flow
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`
- Add route detection for drill mode
- Skip setup if coming from drill prep page

### Task 17: Create AI Scenarios Placeholder
- Path: `frontend/src/app/app/drills/ai-scenarios/page.tsx`
- Coming soon placeholder with email signup

### Task 18: Add Tests
- Backend OCR endpoint tests
- Frontend component tests for modal, hover cards

---

## Summary

This plan creates a comprehensive Drills page with:

1. **Landing page** with 3 options (DECA, Job Interview, AI)
2. **DECA flow**: Cluster → Event → Roleplay list → Modal → Prep → Session
3. **Interview flow**: Category → Scenario list → Modal → Prep → Session
4. **New components**: DrillModal, HoverEffect cards, SearchInput
5. **Backend OCR**: PDF text extraction via OCR.space API
6. **170 DECA roleplays** across 17 events
7. **48 interview scenarios** across 4 categories
8. **Preparation page** with timer and PDF viewer

Total files: ~20 new files, ~3 modified files
Estimated commits: 18
