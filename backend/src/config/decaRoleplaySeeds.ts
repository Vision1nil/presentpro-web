import type { DecaCluster } from '../prompts/types.js';

export interface DecaRoleplaySeed {
  id: string;
  eventCode: DecaEvent;
  cluster: DecaCluster;
  title: string;
  topic: string;
  description: string;
  pdfUrl: string;
}

export interface DecaSeedEventMetadata {
  eventCode: string;
  eventName: string;
  cluster: DecaCluster;
}

export interface DecaSupportedSeedEvent extends DecaSeedEventMetadata {
  seedCount: number;
}

export const DECA_EVENT_METADATA = {
  "PBM": {
    "eventCode": "PBM",
    "eventName": "Principles of Business Management & Administration",
    "cluster": "businessManagementAdmin"
  },
  "HRM": {
    "eventCode": "HRM",
    "eventName": "Human Resources Management",
    "cluster": "businessManagementAdmin"
  },
  "BSM": {
    "eventCode": "BSM",
    "eventName": "Business Services Marketing",
    "cluster": "businessManagementAdmin"
  },
  "ACT": {
    "eventCode": "ACT",
    "eventName": "Accounting Applications",
    "cluster": "finance"
  },
  "BFS": {
    "eventCode": "BFS",
    "eventName": "Business Finance",
    "cluster": "finance"
  },
  "PFL": {
    "eventCode": "PFL",
    "eventName": "Personal Financial Literacy",
    "cluster": "finance"
  },
  "HLM": {
    "eventCode": "HLM",
    "eventName": "Hotel & Lodging Management",
    "cluster": "hospitalityTourism"
  },
  "QSR": {
    "eventCode": "QSR",
    "eventName": "Quick Serve Restaurant Management",
    "cluster": "hospitalityTourism"
  },
  "RFSM": {
    "eventCode": "RFSM",
    "eventName": "Restaurant & Food Service Management",
    "cluster": "hospitalityTourism"
  },
  "AAM": {
    "eventCode": "AAM",
    "eventName": "Apparel & Accessories Marketing",
    "cluster": "marketing"
  },
  "ASM": {
    "eventCode": "ASM",
    "eventName": "Automotive Services Marketing",
    "cluster": "marketing"
  },
  "FMS": {
    "eventCode": "FMS",
    "eventName": "Food Marketing",
    "cluster": "marketing"
  },
  "MCS": {
    "eventCode": "MCS",
    "eventName": "Marketing Communications",
    "cluster": "marketing"
  },
  "RMS": {
    "eventCode": "RMS",
    "eventName": "Retail Merchandising",
    "cluster": "marketing"
  },
  "SEM": {
    "eventCode": "SEM",
    "eventName": "Sports & Entertainment Marketing",
    "cluster": "marketing"
  },
  "PFN": {
    "eventCode": "PFN",
    "eventName": "Principles of Finance",
    "cluster": "finance"
  },
  "PHT": {
    "eventCode": "PHT",
    "eventName": "Principles of Hospitality & Tourism",
    "cluster": "hospitalityTourism"
  },
  "PMK": {
    "eventCode": "PMK",
    "eventName": "Principles of Marketing",
    "cluster": "marketing"
  },
  "PEN": {
    "eventCode": "PEN",
    "eventName": "Principles of Entrepreneurship",
    "cluster": "entrepreneurship"
  },
  "ENT": {
    "eventCode": "ENT",
    "eventName": "Entrepreneurship Series",
    "cluster": "entrepreneurship"
  },
  "BLTDM": {
    "eventCode": "BLTDM",
    "eventName": "Business Law and Ethics Team Decision Making",
    "cluster": "businessManagementAdmin"
  },
  "BTDM": {
    "eventCode": "BTDM",
    "eventName": "Buying and Merchandising Team Decision Making",
    "cluster": "marketing"
  },
  "ETDM": {
    "eventCode": "ETDM",
    "eventName": "Entrepreneurship Team Decision Making",
    "cluster": "entrepreneurship"
  },
  "FTDM": {
    "eventCode": "FTDM",
    "eventName": "Financial Services Team Decision Making",
    "cluster": "finance"
  },
  "HTDM": {
    "eventCode": "HTDM",
    "eventName": "Hospitality Services Team Decision Making",
    "cluster": "hospitalityTourism"
  },
  "MTDM": {
    "eventCode": "MTDM",
    "eventName": "Marketing Management Team Decision Making",
    "cluster": "marketing"
  },
  "STDM": {
    "eventCode": "STDM",
    "eventName": "Sports and Entertainment Marketing Team Decision Making",
    "cluster": "marketing"
  },
  "TTDM": {
    "eventCode": "TTDM",
    "eventName": "Travel and Tourism Team Decision Making",
    "cluster": "hospitalityTourism"
  }
} as const satisfies Record<string, DecaSeedEventMetadata>;

export type DecaEvent = keyof typeof DECA_EVENT_METADATA;

export const DECA_ROLEPLAY_SEEDS = [
  {
    "id": "pbm-1",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "Lucky Customer Service HR Interview",
    "topic": "Human Resources Interview",
    "description": "Human resources position interview focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_pbm_web_sample__2_.pdf"
  },
  {
    "id": "pbm-2",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "Effective Communication Skills Training",
    "topic": "Professional Development",
    "description": "Communication and professional development focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_pbm_web_sample.pdf"
  },
  {
    "id": "pbm-3",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "Green Water Treatment Answering Phones",
    "topic": "Customer Relations",
    "description": "Customer relations focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_PBM_CustomerRelations_Sample_RP.pdf"
  },
  {
    "id": "pbm-4",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "Clean Up Green Policies Cost Analysis",
    "topic": "Operations & Environmental Savings",
    "description": "Operations and environmental savings focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/616384cfb54c8e44168a0eb7_DECA_PBM_2021_ICDC_Preliminary.pdf"
  },
  {
    "id": "pbm-5",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2017 District Business Operations",
    "topic": "Business Operations Management",
    "description": "Business operations management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2017_district_event_1.pdf"
  },
  {
    "id": "pbm-6",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2017 District Business Administration",
    "topic": "Business Administration",
    "description": "Business administration focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2017_district_event_2.pdf"
  },
  {
    "id": "pbm-7",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2018 District Business Operations",
    "topic": "Management Principles",
    "description": "Management principles focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2018_district_event_1.pdf"
  },
  {
    "id": "pbm-8",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2018 District Second Event",
    "topic": "Business Administration",
    "description": "Business administration focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/pbm_2018_district_event_2.pdf"
  },
  {
    "id": "pbm-9",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2018 Business Management Roleplay",
    "topic": "Business Management Principles",
    "description": "Business management principles focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_principle_business_mgt_and_admin_roleplay1.pdf"
  },
  {
    "id": "pbm-10",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "Communications Skills Explanation Sample",
    "topic": "Effective Communication",
    "description": "Effective communication skills focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_pbm_web_sample.pdf"
  },
  {
    "id": "hrm-1",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "Unlimited Advertising Generational Issues",
    "topic": "Team Management",
    "description": "Team management and generational workforce focused scenario",
    "pdfUrl": "https://www.nedeca.org/wp-content/uploads/2018/10/HS_HRM_Web_Sample.pdf"
  },
  {
    "id": "hrm-2",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "Dental Technician Benefits Analysis",
    "topic": "Employee Benefits",
    "description": "Employee benefits and full-time status focused scenario",
    "pdfUrl": "http://novideca.weebly.com/uploads/1/3/8/7/13870728/human_resources_management.pdf"
  },
  {
    "id": "hrm-3",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "Hotel Clancy Post-Pandemic Training",
    "topic": "Organizational Development",
    "description": "Organizational development and customer relations focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/61638695be7a5b34bcc68c48_DECA_HRM_2021_ICDC_Preliminary_1.pdf"
  },
  {
    "id": "hrm-4",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "Middle Town Hospital Employee Feedback",
    "topic": "Employee Feedback & Turnover",
    "description": "Employee feedback and turnover reduction focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a3b2fd81fbfe2875615e9_DECA_HRM_2020_District_Event_1.pdf"
  },
  {
    "id": "hrm-5",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "2018 HR Roleplay Practice One",
    "topic": "Human Resources Management",
    "description": "Human resources management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hrm_roleplay1.pdf"
  },
  {
    "id": "hrm-6",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "2018 HR Roleplay Practice Two",
    "topic": "Employee Relations",
    "description": "Employee relations focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hrm_roleplay2.pdf"
  },
  {
    "id": "hrm-7",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "2018 HR Roleplay Practice Three",
    "topic": "Professional Development",
    "description": "Professional development focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hrm_roleplay3.pdf"
  },
  {
    "id": "hrm-8",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "2017 District HR Scenario One",
    "topic": "Human Resources Policy",
    "description": "Human resources policy focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hrm_2017_district_event_1.pdf"
  },
  {
    "id": "hrm-9",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "2017 District HR Scenario Two",
    "topic": "Staffing & Recruitment",
    "description": "Staffing and recruitment focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hrm_2017_district_event_2.pdf"
  },
  {
    "id": "hrm-10",
    "eventCode": "HRM",
    "cluster": "businessManagementAdmin",
    "title": "2018 District HR Event",
    "topic": "HR Management Practices",
    "description": "HR management practices focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hrm_2018_district_event_1.pdf"
  },
  {
    "id": "bsm-1",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "Infobox Customer Service Wait Times",
    "topic": "Customer Relations",
    "description": "Customer relations and service improvement focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_BSM_CustomerRelations_Sample_RP.pdf"
  },
  {
    "id": "bsm-2",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "Professional Affairs Social Media Planning",
    "topic": "Social Media Marketing",
    "description": "Social media promotional marketing focused scenario",
    "pdfUrl": "http://hhsdecachapter.weebly.com/uploads/5/6/2/4/5624009/hs_bsm_web_sample.pdf"
  },
  {
    "id": "bsm-3",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "Solutions IT Market Research Survey",
    "topic": "Client Retention & Research",
    "description": "Client retention and marketing research focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_bsm_web_sample.pdf"
  },
  {
    "id": "bsm-4",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "Upright Business Solutions Airport Marketing",
    "topic": "Business Traveler Marketing",
    "description": "Business traveler marketing focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b6ec3bfe85ae3702993a2_DECA_BSM_2020_District_Event_1.pdf"
  },
  {
    "id": "bsm-5",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "City Chamber of Commerce Membership",
    "topic": "New Business Outreach",
    "description": "New business outreach and membership focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fce87f7074e17434686e49_DECA_BSM_2023_District_Event_2_CR.pdf"
  },
  {
    "id": "bsm-6",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "Foreign Market Business Expansion",
    "topic": "International Business",
    "description": "International business and global markets focused scenario",
    "pdfUrl": "https://www.missouricareereducation.org/doc/advmarketing/Global_InstrActivity4_BSM.pdf"
  },
  {
    "id": "bsm-7",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "Carter Business Renaming Promotion",
    "topic": "Business Rebranding",
    "description": "Business rebranding and promotional plan focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dcdc7e938604335892b6fe_DECA_BSM_2024_District_Event_1.pdf"
  },
  {
    "id": "bsm-8",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "2018 BSM Roleplay Scenario One",
    "topic": "Business Services Marketing",
    "description": "Business services marketing focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_bsm_roleplay1.pdf"
  },
  {
    "id": "bsm-9",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "2018 BSM Roleplay Scenario Two",
    "topic": "Marketing Strategy",
    "description": "Marketing strategy focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_bsm_roleplay2.pdf"
  },
  {
    "id": "bsm-10",
    "eventCode": "BSM",
    "cluster": "businessManagementAdmin",
    "title": "2017 District BSM Event One",
    "topic": "Business Marketing",
    "description": "Business marketing focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/bsm_2017_district_event_1.pdf"
  },
  {
    "id": "act-1",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Piper's Pets Year-End Statements",
    "topic": "Accounts Receivable/Payable",
    "description": "Accounts receivable/payable focused scenario",
    "pdfUrl": "https://hsedeca.weebly.com/uploads/2/8/6/2/2862338/accounting.pdf"
  },
  {
    "id": "act-2",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Monaco Company Correcting Entries",
    "topic": "Journal Entry Errors",
    "description": "Journal entry errors focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dce381c54fb417604c9c8a_DECA_ACT_2024_District_Event_2.pdf"
  },
  {
    "id": "act-3",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Dene Company Inventory Costing Methods",
    "topic": "FIFO/LIFO Inventory",
    "description": "FIFO/LIFO inventory focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dce3dce7bd1f052a6a2877_DECA_ACT_2024_District_Event_1.pdf"
  },
  {
    "id": "act-4",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "New Gym Account Classification Setup",
    "topic": "Chart of Accounts",
    "description": "Chart of accounts focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fce3cf72e9c30b2c6405f3_DECA_ACT_2023_District_Event_2_CR.pdf"
  },
  {
    "id": "act-5",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Tasty Dairy Delight GAAP Auditing",
    "topic": "Accounting Standards",
    "description": "Accounting standards focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd8ead8f1c62ff2a6401a_DECA_ACT_2023_District_Event_1_CR.pdf"
  },
  {
    "id": "act-6",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Photos Yourway Bank Reconciliation",
    "topic": "Bank Reconciliation",
    "description": "Bank reconciliation focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053be46612d074949de84_DECA_ACT_2022_Association_Event_2.pdf"
  },
  {
    "id": "act-7",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Studio Closing Entries Expansion",
    "topic": "Closing Entries",
    "description": "Closing entries focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053ba407b6b88121f9d71_DECA_ACT_2022_Association_Event_1.pdf"
  },
  {
    "id": "act-8",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Sneaker Reseller Inventory Valuation",
    "topic": "Cost of Goods Sold",
    "description": "Cost of goods sold focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053c210ae18d619bb373d_DECA_ACT_2022_ICDC_Preliminary_1_CR.pdf"
  },
  {
    "id": "act-9",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Matrix Wholesale Purchase Budget",
    "topic": "Budgeting",
    "description": "Budgeting focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/6163879da49c8f84e73a3d9a_DECA_ACT_2021_ICDC_Preliminary_1.pdf"
  },
  {
    "id": "act-10",
    "eventCode": "ACT",
    "cluster": "finance",
    "title": "Rocking Ribs Restaurant Cost Accounting",
    "topic": "CVP/Breakeven Analysis",
    "description": "CVP/breakeven analysis focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_act_web_sample.pdf"
  },
  {
    "id": "bfs-1",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Photo Designs Financial Planning",
    "topic": "Insurance & Investments",
    "description": "Insurance/investments focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_BFS_FinancialAnalysis_Sample_RP.pdf"
  },
  {
    "id": "bfs-2",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Gem Pagoda Depreciation Expense",
    "topic": "Financial Statement Analysis",
    "description": "Financial statement analysis focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_bfs_web_sample__1_.pdf"
  },
  {
    "id": "bfs-3",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Working Capital and Cash Flow",
    "topic": "Cash Flow/Credit Policy",
    "description": "Cash flow/credit policy focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_bfs_web_sample.pdf"
  },
  {
    "id": "bfs-4",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Bottle Distributors Stocks Bonds",
    "topic": "Capital Markets/Stock Valuation",
    "description": "Capital markets/stock valuation focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c21a0c153f128ea565c080_DECA_BFS_2025_District_Event_2.pdf"
  },
  {
    "id": "bfs-5",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Fisher Industries Investment NPV",
    "topic": "Capital Budgeting/NPV",
    "description": "Capital budgeting/NPV focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dce2373cdc6ae12ee1ac29_DECA_BFS_2024_District_Event_1.pdf"
  },
  {
    "id": "bfs-6",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Electronics Company Region Elimination",
    "topic": "Contribution Margin/Budgeting",
    "description": "Contribution margin/budgeting focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/64b19d87ef97825e0d3b2f13_DECA_BFS_2023_ICDC_Preliminary_1.pdf"
  },
  {
    "id": "bfs-7",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Amarama Robots Productivity Cost",
    "topic": "ROI/Automation Analysis",
    "description": "ROI/automation analysis focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/616387443580b536002b6514_DECA_BFS_2021_ICDC_Preliminary_1.pdf"
  },
  {
    "id": "bfs-8",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Client Financial Status Team Decision",
    "topic": "Financial Counseling/Planning",
    "description": "Financial counseling/planning focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_FTDM_FinancialAnalysis_Sample_RP.pdf"
  },
  {
    "id": "bfs-9",
    "eventCode": "BFS",
    "cluster": "finance",
    "title": "Travel Change Currency Exchange",
    "topic": "Banking Operations",
    "description": "Banking operations focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_PFN_CommunicationSkills_Sample_RP.pdf"
  },
  {
    "id": "pfl-1",
    "eventCode": "PFL",
    "cluster": "finance",
    "title": "2020 PFL Credit Counseling Investing",
    "topic": "Credit/Debt & Investing",
    "description": "Credit/debt and investing focused scenario",
    "pdfUrl": "https://nilesnorthbusiness.weebly.com/uploads/3/7/2/1/37215033/pfl_-_2020_test_materials.pdf"
  },
  {
    "id": "pfl-2",
    "eventCode": "PFL",
    "cluster": "finance",
    "title": "College Student Checking Accounts",
    "topic": "Banking/Checking Accounts",
    "description": "Banking/checking accounts focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e051de10ae1841f2b82e2a_DECA_PFL_2022_Asso_Event_1.pdf"
  },
  {
    "id": "pfl-3",
    "eventCode": "PFL",
    "cluster": "finance",
    "title": "Bank Loan Credit Report Guidance",
    "topic": "Credit Reports/Borrowing",
    "description": "Credit reports/borrowing focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399ea14ca2be2713508e12f_DECA_PFL_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "pfl-4",
    "eventCode": "PFL",
    "cluster": "finance",
    "title": "Flower Power Shop Safety Security",
    "topic": "Operations & Safety",
    "description": "Operations and safety focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d991fcf029f05b70642d_DECA_PMK_2025_District_Event.pdf"
  },
  {
    "id": "pfl-5",
    "eventCode": "PFL",
    "cluster": "finance",
    "title": "Souvenir Town Ethics Scenario",
    "topic": "Ethical Decision-Making",
    "description": "Ethical decision-making focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd0d9e3fd0ecfe30477bd_DECA_PMK_2023_District_Event_CR.pdf"
  },
  {
    "id": "hlm-1",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "Cityscape Hotel Room Pricing Dispute",
    "topic": "Guest Complaint/Pricing",
    "description": "Guest complaint about pricing focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a40982269b97eede0e4fd_DECA_HLM_2022_District_Event_1.pdf"
  },
  {
    "id": "hlm-2",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "Milestone Hotel Business Transient",
    "topic": "Marketing Campaign",
    "description": "Marketing campaign focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e054649dcb9b77d4d70707_DECA_HLM_2022_Association_Event_2.pdf"
  },
  {
    "id": "hlm-3",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "Hotel Virtual District Event",
    "topic": "Operations Management",
    "description": "Operations management focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a3fa4cb3f553438b9124c_DECA_HLM_2021_District_Event_1_Virtual.pdf"
  },
  {
    "id": "hlm-4",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "2018 HLM Practice Roleplay One",
    "topic": "Hospitality Operations",
    "description": "Hospitality operations focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hlm_roleplay1.pdf"
  },
  {
    "id": "hlm-5",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "2018 HLM Practice Roleplay Two",
    "topic": "Hotel Management",
    "description": "Hotel management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hlm_roleplay2.pdf"
  },
  {
    "id": "hlm-6",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "2018 HLM Practice Roleplay Three",
    "topic": "Guest Services",
    "description": "Guest services focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_hlm_roleplay3.pdf"
  },
  {
    "id": "hlm-7",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "2018 HLM District Event One",
    "topic": "Operations Scenario",
    "description": "Operations scenario focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2018_district_event_1.pdf"
  },
  {
    "id": "hlm-8",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "2018 HLM District Event Two",
    "topic": "Marketing Management",
    "description": "Marketing management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2018_district_event_2.pdf"
  },
  {
    "id": "hlm-9",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "2017 HLM District Event One",
    "topic": "Lodging Services",
    "description": "Lodging services focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2017_district_event_1.pdf"
  },
  {
    "id": "hlm-10",
    "eventCode": "HLM",
    "cluster": "hospitalityTourism",
    "title": "2016 HLM District Event One",
    "topic": "Hotel Operations",
    "description": "Hotel operations focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hlm_2016_district_event_1.pdf"
  },
  {
    "id": "qsr-1",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "Burger Country Fixings Bar Operations",
    "topic": "Operational Efficiency",
    "description": "Operational efficiency focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2617266e1c3dc35becc7_DECA_QSRM_2020_District_Event_1.pdf"
  },
  {
    "id": "qsr-2",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "Taco City New Breakfast Promotion",
    "topic": "Promotional Campaign",
    "description": "Promotional campaign focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/61638666f0f33efcba51b7f9_DECA_QSRM_2021_ICDC_Preliminary_1.pdf"
  },
  {
    "id": "qsr-3",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "World Restaurant Customer Loyalty",
    "topic": "Customer Retention",
    "description": "Customer retention focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_QSRM_Marketing_Sample_RP.pdf"
  },
  {
    "id": "qsr-4",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "Coffee Break Chain Marketing",
    "topic": "Brand Marketing",
    "description": "Brand marketing focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_qsrm_web_sample.pdf"
  },
  {
    "id": "qsr-5",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "2018 QSRM Practice Roleplay One",
    "topic": "Quick Serve Operations",
    "description": "Quick serve operations focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_qsrm_roleplay1.pdf"
  },
  {
    "id": "qsr-6",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "2018 QSRM Practice Roleplay Two",
    "topic": "Restaurant Management",
    "description": "Restaurant management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_qsrm_roleplay2.pdf"
  },
  {
    "id": "qsr-7",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "2018 QSRM Practice Roleplay Three",
    "topic": "Customer Service",
    "description": "Customer service focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_qsrm_roleplay3.pdf"
  },
  {
    "id": "qsr-8",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "2018 QSRM District Event One",
    "topic": "Operations Scenario",
    "description": "Operations scenario focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/qsrm_2018_district_event_1.pdf"
  },
  {
    "id": "qsr-9",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "2017 QSRM District Event One",
    "topic": "Restaurant Marketing",
    "description": "Restaurant marketing focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/qsrm_2017_district_event_1.pdf"
  },
  {
    "id": "qsr-10",
    "eventCode": "QSR",
    "cluster": "hospitalityTourism",
    "title": "2016 QSRM District Event One",
    "topic": "Quick Serve Management",
    "description": "Quick serve management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/qsrm_2016_district_event_1.pdf"
  },
  {
    "id": "rfsm-1",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "Fun Time Restaurant Loyalty Program",
    "topic": "Customer Loyalty Program",
    "description": "Customer loyalty program focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a1c1e7f9e3140b3508c6a_DECA_RFSM_2022_District_Event_1.pdf"
  },
  {
    "id": "rfsm-2",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "Rooster Restaurant Chicken Menu",
    "topic": "Menu Marketing",
    "description": "Menu marketing focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/6163864789877d4e36d75ead_DECA_RFSM_2021_ICDC_Preliminary_1.pdf"
  },
  {
    "id": "rfsm-3",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "Sushi Place Table Service Changes",
    "topic": "Operational Risk Assessment",
    "description": "Operational risk assessment focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e054b6830d4f0ef98e9d86_DECA_RFSM_2022_ICDC_Preliminary_1_CR.pdf"
  },
  {
    "id": "rfsm-4",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "Clayton's Blueberry Menu Addition",
    "topic": "Menu Item Marketing",
    "description": "Menu item marketing focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_RFSM_Marketing_Sample_RP.pdf"
  },
  {
    "id": "rfsm-5",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "RFSM Web Sample Selling Scenario",
    "topic": "Sales & Selling",
    "description": "Sales and selling focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_rfsm_web_sample.pdf"
  },
  {
    "id": "rfsm-6",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "2024 RFSM District Event Scenario",
    "topic": "Restaurant Management",
    "description": "Restaurant management focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/65dcaf011111214f2eabec73_DECA_RFSM_2024_District_Event_1.pdf"
  },
  {
    "id": "rfsm-7",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "2018 RFSM District Event Scenario",
    "topic": "Restaurant Operations",
    "description": "Restaurant operations focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/rfsm_2018_district_event_1.pdf"
  },
  {
    "id": "rfsm-8",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "2017 RFSM District Event Scenario",
    "topic": "Food Service Marketing",
    "description": "Food service marketing focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/rfsm_2017_district_event_1.pdf"
  },
  {
    "id": "rfsm-9",
    "eventCode": "RFSM",
    "cluster": "hospitalityTourism",
    "title": "2016 RFSM District Event Scenario",
    "topic": "Restaurant Management",
    "description": "Restaurant management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/rfsm_2016_district_event_1.pdf"
  },
  {
    "id": "aam-1",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Marketing Plan Post-Pandemic Clothing",
    "topic": "Market Planning",
    "description": "Market planning focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/63992f8431c4d868c3576424_DECA_AAM_2022_District_Event_1.pdf"
  },
  {
    "id": "aam-2",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Fashion Certified Children Apparel",
    "topic": "Promotion",
    "description": "Promotion focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/hs_aam_web_sample__1_.pdf"
  },
  {
    "id": "aam-3",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Superior Looks Fast Fashion Partnership",
    "topic": "Product Management",
    "description": "Product management focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dcd9229386043358902d6c_DECA_AAM_2024_District_Event_2.pdf"
  },
  {
    "id": "aam-4",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Hot Shot Plus-Sized Apparel Distribution",
    "topic": "Channel Management",
    "description": "Channel management focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fce18a7c3ddc48d54c493e_DECA_AAM_2023_District_Event_2_CR.pdf"
  },
  {
    "id": "aam-5",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Apparel Marketing District Event 2017",
    "topic": "Marketing Management",
    "description": "Marketing management focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399277d80d7b2c56fc8bf29_DECA_AAM_2017_District_Event_1.pdf"
  },
  {
    "id": "aam-6",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Cloth Denim Back-to-School Promotional",
    "topic": "Promotion",
    "description": "Promotion focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63992ec3f94995327aed3993_DECA_AAM_2020_District_Event_2.pdf"
  },
  {
    "id": "aam-7",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Design+ Older Demographic Marketing Plan",
    "topic": "Selling",
    "description": "Selling focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053d5266baf77be0d9613_DECA_AAM_2022_ICDC_Preliminary_1-CR.pdf"
  },
  {
    "id": "aam-8",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Apparel Retailer 2018 District Scenario",
    "topic": "Marketing",
    "description": "Marketing focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/deca_aam_2018_district_event_1.pdf"
  },
  {
    "id": "aam-9",
    "eventCode": "AAM",
    "cluster": "marketing",
    "title": "Apparel Marketing 2014 Promotional Plan",
    "topic": "Promotion",
    "description": "Promotion focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/aam_2014_district_event_2.pdf"
  },
  {
    "id": "asm-1",
    "eventCode": "ASM",
    "cluster": "marketing",
    "title": "Presti Auto Supply Battery Sales",
    "topic": "Selling",
    "description": "Selling focused scenario",
    "pdfUrl": "http://hhsdecachapter.weebly.com/uploads/5/6/2/4/5624009/hs_asm_web_sample.pdf"
  },
  {
    "id": "asm-2",
    "eventCode": "ASM",
    "cluster": "marketing",
    "title": "Auto Dealership Service Center",
    "topic": "Customer Relations",
    "description": "Customer relations focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/61638769f0f33e38ba528f4e_DECA_ASM_2021_ICDC_Preliminary_1.pdf"
  },
  {
    "id": "asm-3",
    "eventCode": "ASM",
    "cluster": "marketing",
    "title": "Top Ride Auto Repair Referral",
    "topic": "Customer Relations",
    "description": "Customer relations focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_asm_web_sample__1_.pdf"
  },
  {
    "id": "asm-4",
    "eventCode": "ASM",
    "cluster": "marketing",
    "title": "Johnson Family Elite Sunday Operations",
    "topic": "Economics",
    "description": "Economics focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_ASM_Economics_Sample_RP.pdf"
  },
  {
    "id": "asm-5",
    "eventCode": "ASM",
    "cluster": "marketing",
    "title": "Used Car Sales Business Models",
    "topic": "Communications",
    "description": "Communications focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e053f5489e5c3074547028_DECA_ASM_2022_Association_Event_1.pdf"
  },
  {
    "id": "asm-6",
    "eventCode": "ASM",
    "cluster": "marketing",
    "title": "Central City Raven Upselling Benefits",
    "topic": "Selling",
    "description": "Selling focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd47fbeb0e42007ff0620_DECA_ASM_2023_District_Event_1_CR.pdf"
  },
  {
    "id": "asm-7",
    "eventCode": "ASM",
    "cluster": "marketing",
    "title": "Auto Services 2021 District Virtual",
    "topic": "Marketing",
    "description": "Marketing focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b79b7559724f6b4adf149_DECA_ASM_2021_District_Event_1_Virtual.pdf"
  },
  {
    "id": "fms-1",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "Big Time Foods Premium Private Label",
    "topic": "Product Management",
    "description": "Product management focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_fms_web_sample.pdf"
  },
  {
    "id": "fms-2",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "Bright Foods Local Products Spotlight",
    "topic": "Community Relations",
    "description": "Community relations focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e0544da744ecc415cc3565_DECA_FMS_2022_Association_Event_1.pdf"
  },
  {
    "id": "fms-3",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "Food Marketing 2023 District Scenario",
    "topic": "Marketing",
    "description": "Marketing focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/635c470cc81318fc3e9c1e0e/63fcdc3043dc8271607e1b03_DECA_FMS_2023_District_Event_1_CR.pdf"
  },
  {
    "id": "fms-4",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "Go Foods Soup Packaging Rebrand",
    "topic": "Product Management",
    "description": "Product management focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1dcd7afb79f04adead5c5_DECA_FMS_2025_District_Event_1.pdf"
  },
  {
    "id": "fms-5",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "Clover Foods Floral to Meals",
    "topic": "Operations",
    "description": "Operations focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b646d55e1689f33d7b556_DECA_FMS_2021_District_Event_1_Virtual.pdf"
  },
  {
    "id": "fms-6",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "Food Marketing 2018 Roleplay Scenario",
    "topic": "Selling",
    "description": "Selling focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_fms_roleplay1.pdf"
  },
  {
    "id": "fms-7",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "FMS 2018 District Event Scenario",
    "topic": "Marketing",
    "description": "Marketing focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/fms_2018_district_event_1.pdf"
  },
  {
    "id": "fms-8",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "FMS 2017 District Event Practice",
    "topic": "Merchandising",
    "description": "Merchandising focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/fms_2017_district_event_1.pdf"
  },
  {
    "id": "fms-9",
    "eventCode": "FMS",
    "cluster": "marketing",
    "title": "FMS 2016 District Grocery Marketing",
    "topic": "Promotion",
    "description": "Promotion focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/fms_2016_district_event_1.pdf"
  },
  {
    "id": "mcs-1",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "LUXE Chocolates Premium Advertising",
    "topic": "Premium Brand Image",
    "description": "Premium brand image focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e05490640c3e7c192bd902_DECA_MCS_2022_ICDC_Preliminary_1_CR.pdf"
  },
  {
    "id": "mcs-2",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "House of Vitamins Instagram Strategy",
    "topic": "Social Media Engagement",
    "description": "Social media engagement focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_MCS_Marketing_Sample_RP.pdf"
  },
  {
    "id": "mcs-3",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "ITCH Salons Lice Treatment Launch",
    "topic": "Brand Perception Management",
    "description": "Brand perception management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/mcs_roleplay1.pdf"
  },
  {
    "id": "mcs-4",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "ITCH Salons Market Positioning Strategy",
    "topic": "Negative Perception Marketing",
    "description": "Negative perception marketing focused scenario",
    "pdfUrl": "https://ihs-business.weebly.com/uploads/1/2/9/6/12961725/hs_mcs_web_sample.pdf"
  },
  {
    "id": "mcs-5",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "2018 MCS District Event Scenario",
    "topic": "Marketing Communications",
    "description": "Marketing communications focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/mcs_2018_district_event_1.pdf"
  },
  {
    "id": "mcs-6",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "2017 MCS District Event Scenario",
    "topic": "Advertising Campaign",
    "description": "Advertising campaign focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/mcs_2017_district_event_1.pdf"
  },
  {
    "id": "mcs-7",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "GREEN'S GROCERY Battery Surplus Promotion",
    "topic": "Promotional Marketing",
    "description": "Promotional marketing focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/6163847c717d20310856230d_DECA_PMK_2021_ICDC_Preliminary.pdf"
  },
  {
    "id": "mcs-8",
    "eventCode": "MCS",
    "cluster": "marketing",
    "title": "Marketing Career Development Interview",
    "topic": "Professional Skills",
    "description": "Professional skills focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_PMK_ProfessionalDevelopment_Sample_RP.pdf"
  },
  {
    "id": "rms-1",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "BULLSEYE Gen Z Teen Products",
    "topic": "Product Development Targeting",
    "description": "Product development targeting focused scenario",
    "pdfUrl": "https://teachdeca.org/wp-content/uploads/2019/08/Teach_DECA_RMS_ProductServiceMgmt_Sample_RP.pdf"
  },
  {
    "id": "rms-2",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "FORWARD Credit Card Data Breach",
    "topic": "Crisis Management Response",
    "description": "Crisis management response focused scenario",
    "pdfUrl": "https://www.nedeca.org/wp-content/uploads/2018/10/HS_RMS_Web_Sample.pdf"
  },
  {
    "id": "rms-3",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "HEALTH ARENA Preferred Shopper Program",
    "topic": "Customer Loyalty Management",
    "description": "Customer loyalty management focused scenario",
    "pdfUrl": "http://willsouthdeca.weebly.com/uploads/3/9/6/2/39625563/marketing-retail_merchandising_role_play.pdf"
  },
  {
    "id": "rms-4",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "MARKET PLACE Seasonal Merchandise",
    "topic": "Inventory Timing Strategy",
    "description": "Inventory timing strategy focused scenario",
    "pdfUrl": "https://assets-global.website-files.com/614e10e1200f163424ddb67c/62e054cb10ae188e1ebcff2b_DECA_RMS_2022_ICDC_Preliminary_1_CR.pdf"
  },
  {
    "id": "rms-5",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "CARE MORE Drugstore Diaper Pricing",
    "topic": "Ethical Pricing Decision",
    "description": "Ethical pricing decision focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcf21e835e8677303fd12f_DECA_RMS_2023_District_Event_2_CR.pdf"
  },
  {
    "id": "rms-6",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "2018 DECA RMS Roleplay Scenario One",
    "topic": "Retail Merchandising Practice",
    "description": "Retail merchandising practice focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_rms_roleplay1.pdf"
  },
  {
    "id": "rms-7",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "2018 DECA RMS Roleplay Scenario Two",
    "topic": "Merchandise Management Practice",
    "description": "Merchandise management practice focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_rms_roleplay2.pdf"
  },
  {
    "id": "rms-8",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "2016 District RMS Competition Scenario",
    "topic": "Retail Operations",
    "description": "Retail operations focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/rms_2016_district_event_1.pdf"
  },
  {
    "id": "rms-9",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "2017 District RMS Competition Scenario",
    "topic": "Merchandising Strategy",
    "description": "Merchandising strategy focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/rms_2017_district_event_1.pdf"
  },
  {
    "id": "rms-10",
    "eventCode": "RMS",
    "cluster": "marketing",
    "title": "2018 District RMS Competition Scenario",
    "topic": "Store Management",
    "description": "Store management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/rms_2018_district_event_1.pdf"
  },
  {
    "id": "sem-1",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "TOURNAMENT SPORTING GOODS Hours Extension",
    "topic": "Store Operations Economics",
    "description": "Store operations economics focused scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f9cc11dd59595d821cb5_DECA_SEM_2022_District_Event_1.pdf"
  },
  {
    "id": "sem-2",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2018 SEM Selling Instructional Roleplay",
    "topic": "Customer Building Strategy",
    "description": "Customer building strategy focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_sem_roleplay1.pdf"
  },
  {
    "id": "sem-3",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2018 SEM Market Planning Roleplay",
    "topic": "Entertainment Marketing Plan",
    "description": "Entertainment marketing plan focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_sem_roleplay2.pdf"
  },
  {
    "id": "sem-4",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2018 SEM Promotion Roleplay Scenario",
    "topic": "Sports Event Promotion",
    "description": "Sports event promotion focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/2018_sem_roleplay3.pdf"
  },
  {
    "id": "sem-5",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2015 District SEM Competition Scenario",
    "topic": "Sports Marketing Practice",
    "description": "Sports marketing practice focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2015_district_event_1.pdf"
  },
  {
    "id": "sem-6",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2015 District SEM Entertainment Venue",
    "topic": "Entertainment Venue",
    "description": "Entertainment venue focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2015_district_event_2.pdf"
  },
  {
    "id": "sem-7",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2016 District SEM Competition Scenario",
    "topic": "Sports Facility Marketing",
    "description": "Sports facility marketing focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2016_district_event_1.pdf"
  },
  {
    "id": "sem-8",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2017 District SEM Competition Scenario",
    "topic": "Recreation Management",
    "description": "Recreation management focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2017_district_event_1.pdf"
  },
  {
    "id": "sem-9",
    "eventCode": "SEM",
    "cluster": "marketing",
    "title": "2018 District SEM Competition Scenario",
    "topic": "Sporting Goods Retail",
    "description": "Sporting goods retail focused scenario",
    "pdfUrl": "https://novideca.weebly.com/uploads/1/3/8/7/13870728/sem_2018_district_event_1.pdf"
  },
  {
    "id": "pbm-11",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2025 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d8f5a3a1584d23e2c785_DECA_PBM_2025_District_Event.pdf"
  },
  {
    "id": "pbm-12",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2024 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65e2139d190a5c9517f35782_DECA_PBM_2024_District_Event.pdf"
  },
  {
    "id": "pbm-13",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2023 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65e2177f1ffe398fdc4c9aa0_DECA_PBM_2023_District_Event_CR.pdf"
  },
  {
    "id": "pbm-14",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2022 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65e217664959f33db5a63595_DECA_PBM_2022_District_Event.pdf"
  },
  {
    "id": "pbm-15",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2021 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65e21739e8e889bbff4217cc_DECA_PBM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "pbm-16",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2020 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65e2171c949e727be7a8fb3e_DECA_PBM_2020_District_Event.pdf"
  },
  {
    "id": "pbm-17",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2019 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2ea56d00202bdb667190_DECA_PBM_2019_District_Event.pdf"
  },
  {
    "id": "pbm-18",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2018 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2e4749a1f8373679cd3f_DECA_PBM_2018_District_Event.pdf"
  },
  {
    "id": "pbm-19",
    "eventCode": "PBM",
    "cluster": "businessManagementAdmin",
    "title": "2017 District Principles of Business Management & Administration",
    "topic": "Principles of Business Management",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2e12f9da25863463a49f_DECA_PBM_2017_District_Event.pdf"
  },
  {
    "id": "pfn-1",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2025 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d9700d134dc43d1081a7_DECA_PFN_2025_District_Event.pdf"
  },
  {
    "id": "pfn-2",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2024 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca888517b1fd383e5e6f2_DECA_PFN_2024_District_Event.pdf"
  },
  {
    "id": "pfn-3",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2023 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd0a2bea10034c5f7f16d_DECA_PFN_2023_District_Event_CR.pdf"
  },
  {
    "id": "pfn-4",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2022 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2d9f0fcf13129e777905_DECA_PFN_2022_District_Event.pdf"
  },
  {
    "id": "pfn-5",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2021 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2d5f7bebaf459bdd90c2_DECA_PFN_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "pfn-6",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2020 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2d1f45c69f969bf35a45_DECA_PFN_2020_District_Event.pdf"
  },
  {
    "id": "pfn-7",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2019 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2cc8aa264638f15489b9_DECA_PFN_2019_District_Event.pdf"
  },
  {
    "id": "pfn-8",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2018 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2c886d00208204646665_DECA_PFN_2018_District_Event.pdf"
  },
  {
    "id": "pfn-9",
    "eventCode": "PFN",
    "cluster": "finance",
    "title": "2017 District Principles of Finance",
    "topic": "Principles of Finance",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2c468e73b36fd3950cb6_DECA_PFN_2017_District_Event.pdf"
  },
  {
    "id": "pht-1",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2025 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d948392150566d076ac7_DECA_PHT_2025_District_Event.pdf"
  },
  {
    "id": "pht-2",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2024 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca85382f4a53d97fe8596_DECA_PHT_2024_District_Event.pdf"
  },
  {
    "id": "pht-3",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2023 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd130856fc3912c5760ef_DECA_PHT_2023_District_Event-CR.pdf"
  },
  {
    "id": "pht-4",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2022 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2bd4503657c807083c0f_DECA_PHT_2022_District_Event.pdf"
  },
  {
    "id": "pht-5",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2021 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2b97c220ef64547d2731_DECA_PHT_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "pht-6",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2020 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2b53748f9095f2794338_DECA_PHT_2020_District_Event.pdf"
  },
  {
    "id": "pht-7",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2019 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2afb0fcf13850774dba0_DECA_PHT_2019_District_Event.pdf"
  },
  {
    "id": "pht-8",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2018 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2a5e49a1f8071176c60a_DECA_PHT_2018_District_Event.pdf"
  },
  {
    "id": "pht-9",
    "eventCode": "PHT",
    "cluster": "hospitalityTourism",
    "title": "2017 District Principles of Hospitality & Tourism",
    "topic": "Principles of Hospitality",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2a01b6227daca76001bb_DECA_PHT_2017_District_Event.pdf"
  },
  {
    "id": "pmk-1",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2025 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d991fcf029f05b70642d_DECA_PMK_2025_District_Event.pdf"
  },
  {
    "id": "pmk-2",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2024 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca80cf994dab11531e448_DECA_PMK_2024_District_Event.pdf"
  },
  {
    "id": "pmk-3",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2023 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd0d9e3fd0ecfe30477bd_DECA_PMK_2023_District_Event_CR.pdf"
  },
  {
    "id": "pmk-4",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2022 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a29960fcf1364b773343f_DECA_PMK_2022_District_Event.pdf"
  },
  {
    "id": "pmk-5",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2021 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2957da7321b848f1d42e_DECA_PMK_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "pmk-6",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2020 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2920eeb41b633eb3c61c_DECA_PMK_2020_District_Event.pdf"
  },
  {
    "id": "pmk-7",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2019 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a28ead37f86cda25f0f6f_DECA_PMK_2019_District_Event.pdf"
  },
  {
    "id": "pmk-8",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2018 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a28b0f593420e7c4d0df9_DECA_PMK_2018_District_Event.pdf"
  },
  {
    "id": "pmk-9",
    "eventCode": "PMK",
    "cluster": "marketing",
    "title": "2017 District Principles of Marketing",
    "topic": "Principles of Marketing",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639a2802aea6a7128f44a9cc_DECA_PMK_2017_District_Event.pdf"
  },
  {
    "id": "pen-1",
    "eventCode": "PEN",
    "cluster": "entrepreneurship",
    "title": "2025 District Principles of Entrepreneurship",
    "topic": "Principles of Entrepreneurship",
    "description": "Official DECA district principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d922c9f93d5716d0affe_DECA_PEN_2025_District_Event.pdf"
  },
  {
    "id": "pen-2",
    "eventCode": "PEN",
    "cluster": "entrepreneurship",
    "title": "Sample Principles of Entrepreneurship Event",
    "topic": "Principles of Entrepreneurship",
    "description": "Official DECA sample principles roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/66351527008c44d45e7bcf9a_DECA_PEN_Sample_Event.pdf"
  },
  {
    "id": "ent-1",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2025 District Entrepreneurship Series Event 1",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1dcb04763a03406c18472_DECA_ENT_2025_District_Event_1.pdf"
  },
  {
    "id": "ent-2",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2025 District Entrepreneurship Series Event 2",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c22109b25be1787190e24f_DECA_ENT_2025_District_Event_2.pdf"
  },
  {
    "id": "ent-3",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2024 District Entrepreneurship Series Event 1",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dcdc39f0df8b7a80fd8a04_DECA_ENT_2024_District_Event_1.pdf"
  },
  {
    "id": "ent-4",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2024 District Entrepreneurship Series Event 2",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dcdbdc9386043358922a77_DECA_ENT_2024_District_Event_2.pdf"
  },
  {
    "id": "ent-5",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2023 District Entrepreneurship Series Event 1",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd50caedbd8a6030647b6_DECA_ENT_2023_District_Event_1-CR.pdf"
  },
  {
    "id": "ent-6",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2023 District Entrepreneurship Series Event 2",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fce9ab7074e163de698ee4_DECA_ENT_2023_District_Event_2_CR.pdf"
  },
  {
    "id": "ent-7",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2022 District Entrepreneurship Series Event 1",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b69719f12d86dbe356f3f_DECA_ENT_2022_District_Event_1.pdf"
  },
  {
    "id": "ent-8",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2021 District Entrepreneurship Series Event 1",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b68f378511f34a01a14a9_DECA_ENT_2021_District_Event_1_Virtual.pdf"
  },
  {
    "id": "ent-9",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2021 District Entrepreneurship Series Event 2",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b693b54a2654f79d63d2c_DECA_ENT_2021_District_Event_2_Virtual.pdf"
  },
  {
    "id": "ent-10",
    "eventCode": "ENT",
    "cluster": "entrepreneurship",
    "title": "2020 District Entrepreneurship Series Event 1",
    "topic": "Entrepreneurship Series",
    "description": "Official DECA entrepreneurship series roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b684697a28147be62d70c_DECA_ENT_2020_District_Event_1.pdf"
  },
  {
    "id": "bltdm-1",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2026 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1edf5d70a4e2b3dc50e8c_DECA_BLTDM_2026_District_Event.pdf"
  },
  {
    "id": "bltdm-2",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2025 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d9b437877f221a6536c8_DECA_BLTDM_2025_District_Event.pdf"
  },
  {
    "id": "bltdm-3",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2024 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca740622fb7dc57b6d180_DECA_BLTDM_2024_District_Event.pdf"
  },
  {
    "id": "bltdm-4",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2023 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd06a18da851ad5a59293_DECA_BLTDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "bltdm-5",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2022 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b7205473911ab31a4641c_DECA_BLTDM_2022_District_Event.pdf"
  },
  {
    "id": "bltdm-6",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2021 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b71dccf86475208e94f76_DECA_BLTDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "bltdm-7",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2020 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b71b3f30634713d8f7f2d_DECA_BLTDM_2020_District_Event.pdf"
  },
  {
    "id": "bltdm-8",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2019 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b713ed95a03488fd8853c_DECA_BLTDM_2019_District_Event.pdf"
  },
  {
    "id": "bltdm-9",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2018 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6397d4f06039a04dd66037f8_DECA_BLTDM_2018_District_Event.pdf"
  },
  {
    "id": "bltdm-10",
    "eventCode": "BLTDM",
    "cluster": "businessManagementAdmin",
    "title": "2017 District Business Law and Ethics Team Decision Making",
    "topic": "Business Law and Ethics Team Decision Making",
    "description": "Official DECA business law and ethics team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b70bf0b950978a9666bb5_DECA_BLTDM_2017_District_Event.pdf"
  },
  {
    "id": "btdm-1",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2026 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1eec41ee69c1e4b67596c_DECA_BTDM_2026_District_Event.pdf"
  },
  {
    "id": "btdm-2",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2025 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1dae3ce169ac2379f18d9_DECA_BTDM_2025_District_Event.pdf"
  },
  {
    "id": "btdm-3",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2024 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca6ff82f4a53d97fd400b_DECA_BTDM_2024_District_Event.pdf"
  },
  {
    "id": "btdm-4",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2023 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcdbdc1d261e84fb3e1150_DECA_BTDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "btdm-5",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2022 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b73f9f306349c408f972b_DECA_BTDM_2022_District_Event.pdf"
  },
  {
    "id": "btdm-6",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2021 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b73ce47391168f4a47514_DECA_BTDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "btdm-7",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2020 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b73ac97c263795109b3da_DECA_BTDM_2020_District_Event.pdf"
  },
  {
    "id": "btdm-8",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2019 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b737df95dcc0b331a9805_DECA_BTDM_2019_District_Event.pdf"
  },
  {
    "id": "btdm-9",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2018 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6397d511a767425f1906a51d_DECA_BTDM_2018_District_Event.pdf"
  },
  {
    "id": "btdm-10",
    "eventCode": "BTDM",
    "cluster": "marketing",
    "title": "2017 District Buying and Merchandising Team Decision Making",
    "topic": "Buying and Merchandising Team Decision Making",
    "description": "Official DECA buying and merchandising team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b73463ea9352e89f28004_DECA_BTDM_2017_District_Event.pdf"
  },
  {
    "id": "etdm-1",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2026 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1ee1fcc15ece18fb20ab2_DECA_ETDM_2026_District_Event.pdf"
  },
  {
    "id": "etdm-2",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2025 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1d9fc61c4a1f81e590af2_DECA_ETDM_2025_District_Event.pdf"
  },
  {
    "id": "etdm-3",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2024 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca6718bb551f553b7d6f4_DECA_ETDM_2024_District_Event.pdf"
  },
  {
    "id": "etdm-4",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2023 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd8c467801e3a419e70f0_DECA_ETDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "etdm-5",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2022 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b734896791986422f2549_DECA_ETDM_2022_District_Event.pdf"
  },
  {
    "id": "etdm-6",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2021 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b731f4739116e45a46e16_DECA_ETDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "etdm-7",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2020 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b7301c304d90f230752f2_DECA_ETDM_2020_District_Event.pdf"
  },
  {
    "id": "etdm-8",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2019 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b72d23c690559092490eb_DECA_ETDM_2019_District_Event.pdf"
  },
  {
    "id": "etdm-9",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2018 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6397d52a6039a04a50603be4_DECA_ETDM_2018_District_Event.pdf"
  },
  {
    "id": "etdm-10",
    "eventCode": "ETDM",
    "cluster": "entrepreneurship",
    "title": "2017 District Entrepreneurship Team Decision Making",
    "topic": "Entrepreneurship Team Decision Making",
    "description": "Official DECA entrepreneurship team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639b7274070a0972e259e8f4_DECA_ETDM_2017_District_Event.pdf"
  },
  {
    "id": "ftdm-1",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2026 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1ee4acc15ece18fb2114d_DECA_FTDM_2026_District_Event.pdf"
  },
  {
    "id": "ftdm-2",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2025 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1da2407cd78cbbbad5420_DECA_FTDM_2025_District_Event.pdf"
  },
  {
    "id": "ftdm-3",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2024 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca63bcb761d412507b2fe_DECA_FTDM_2024_District_Event.pdf"
  },
  {
    "id": "ftdm-4",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2023 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd3b8beb0e4db75fe2d6d_DECA_FTDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "ftdm-5",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2022 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f1c884ffaa0150e2155d_DECA_FTDM_2022_District_Event.pdf"
  },
  {
    "id": "ftdm-6",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2021 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f18cb461310c9d20e641_DECA_FTDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "ftdm-7",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2020 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f12eca2be2bf8b0fa2c0_DECA_FTDM_2020_District_Event.pdf"
  },
  {
    "id": "ftdm-8",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2019 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f0c35192790c495aa616_DECA_FTDM_2019_District_Event.pdf"
  },
  {
    "id": "ftdm-9",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2018 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6397d549a76742a78106ab73_DECA_FTDM_2018_District_Event.pdf"
  },
  {
    "id": "ftdm-10",
    "eventCode": "FTDM",
    "cluster": "finance",
    "title": "2017 District Financial Services Team Decision Making",
    "topic": "Financial Services Team Decision Making",
    "description": "Official DECA financial services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f061f18da8796ea3585d_DECA_FTDM_2017_District_Event.pdf"
  },
  {
    "id": "htdm-1",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2026 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1ee8c5f29d89953880470_DECA_HTDM_2026_District_Event.pdf"
  },
  {
    "id": "htdm-2",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2025 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1da8c61c4a1f81e5926ec_DECA_HTDM_2025_District_Event.pdf"
  },
  {
    "id": "htdm-3",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2024 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca5ed80c85b54ce17a3eb_DECA_HTDM_2024_District_Event.pdf"
  },
  {
    "id": "htdm-4",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2023 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd779f7be10da2929e71b_DECA_HTDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "htdm-5",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2022 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f430ca2be2b13c0fde8b_DECA_HTDM_2022_District_Event.pdf"
  },
  {
    "id": "htdm-6",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2021 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f3ff2626e252445e99f9_DECA_HTDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "htdm-7",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2020 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f3c7e7f7815340058b29_DECA_HTDM_2020_District_Event.pdf"
  },
  {
    "id": "htdm-8",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2019 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f368f30634629783f0cf_DECA_HTDM_2019_District_Event.pdf"
  },
  {
    "id": "htdm-9",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2018 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6397d5666039a06708603e87_DECA_HTDM_2018_District_Event.pdf"
  },
  {
    "id": "htdm-10",
    "eventCode": "HTDM",
    "cluster": "hospitalityTourism",
    "title": "2017 District Hospitality Services Team Decision Making",
    "topic": "Hospitality Services Team Decision Making",
    "description": "Official DECA hospitality services team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f3152626e203f55e94be_DECA_HTDM_2017_District_Event.pdf"
  },
  {
    "id": "mtdm-1",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2026 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1eec1d70a4e2b3dc5257c_DECA_MTDM_2026_District_Event.pdf"
  },
  {
    "id": "mtdm-2",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2025 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1dabec4b863777f98f12f_DECA_MTDM_2025_District_Event.pdf"
  },
  {
    "id": "mtdm-3",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2024 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca54399e52c8032049e7d_DECA_MTDM_2024_District_Event.pdf"
  },
  {
    "id": "mtdm-4",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2023 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd715520e58832a818cc6_DECA_MTDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "mtdm-5",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2022 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f57eb46131f496214150_DECA_MTDM_2022_District_Event.pdf"
  },
  {
    "id": "mtdm-6",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2021 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f5505192795e1e5b1585_DECA_MTDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "mtdm-7",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2020 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f518ca2be247b90fef93_DECA_MTDM_2020_District_Event.pdf"
  },
  {
    "id": "mtdm-8",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2019 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f4be6784d16854beec56_DECA_MTDM_2019_District_Event.pdf"
  },
  {
    "id": "mtdm-9",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2018 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6397d581a7674268e206b0d9_DECA_MTDM_2018_District_Event.pdf"
  },
  {
    "id": "mtdm-10",
    "eventCode": "MTDM",
    "cluster": "marketing",
    "title": "2017 District Marketing Management Team Decision Making",
    "topic": "Marketing Management Team Decision Making",
    "description": "Official DECA marketing management team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399f45625c27599c7590214_DECA_MTDM_2017_District_Event.pdf"
  },
  {
    "id": "stdm-1",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2026 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1ee88070a0972e26038e2_DECA_STDM_2026_District_Event.pdf"
  },
  {
    "id": "stdm-2",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2025 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1da518903c72b214f4e58_DECA_STDM_2025_District_Event.pdf"
  },
  {
    "id": "stdm-3",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2024 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca5208f448c5e636f7360_DECA_STDM_2024_District_Event.pdf"
  },
  {
    "id": "stdm-4",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2023 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd40d6c5df97c4132223c_DECA_STDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "stdm-5",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2022 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639943f9a941f6f6904c63cc_DECA_STDM_2022_District_Event.pdf"
  },
  {
    "id": "stdm-6",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2021 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639943cdf3063428987b7a7c_DECA_STDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "stdm-7",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2020 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399439cc7a1a7238258e92d_DECA_STDM_2020_District_Event.pdf"
  },
  {
    "id": "stdm-8",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2019 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399433d3ea93510e8ed327c_DECA_STDM_2019_District_Event.pdf"
  },
  {
    "id": "stdm-9",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2018 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6397d5986039a04f9b60408d_DECA_STDM_2018_District_Event.pdf"
  },
  {
    "id": "stdm-10",
    "eventCode": "STDM",
    "cluster": "marketing",
    "title": "2017 District Sports and Entertainment Marketing Team Decision Making",
    "topic": "Sports and Entertainment Marketing Team Decision Making",
    "description": "Official DECA sports and entertainment marketing team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639942d5473911f9fca034e4_DECA_STDM_2017_District_Event.pdf"
  },
  {
    "id": "ttdm-1",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2026 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/69a1ee78d70a4e2b3dc51b6a_DECA_TTDM_2026_District_Event.pdf"
  },
  {
    "id": "ttdm-2",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2025 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/67c1da24c304d9418e24c25d_DECA_TTDM_2025_District_Event.pdf"
  },
  {
    "id": "ttdm-3",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2024 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/65dca4cc64858b97b099f491_DECA_TTDM_2024_District_Event.pdf"
  },
  {
    "id": "ttdm-4",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2023 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63fcd2f228d94892c974950e_DECA_TTDM_2023_District_Event_CR.pdf"
  },
  {
    "id": "ttdm-5",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2022 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639945a684ffaa2730de15f8_DECA_TTDM_2022_District_Event.pdf"
  },
  {
    "id": "ttdm-6",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2021 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399458925c27552595679f2_DECA_TTDM_2021_District_Event_Virtual.pdf"
  },
  {
    "id": "ttdm-7",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2020 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639945657c9ff50650ecb79f_DECA_TTDM_2020_District_Event.pdf"
  },
  {
    "id": "ttdm-8",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2019 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/63994541519279589d58434d_DECA_TTDM_2019_District_Event.pdf"
  },
  {
    "id": "ttdm-9",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2018 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/6399451d19fc92017c96f87b_DECA_TTDM_2018_District_Event.pdf"
  },
  {
    "id": "ttdm-10",
    "eventCode": "TTDM",
    "cluster": "hospitalityTourism",
    "title": "2017 District Travel and Tourism Team Decision Making",
    "topic": "Travel and Tourism Team Decision Making",
    "description": "Official DECA travel and tourism team decision making roleplay scenario",
    "pdfUrl": "https://cdn.prod.website-files.com/635c470cc81318fc3e9c1e0e/639944a85e573533b13c1799_DECA_TTDM_2017_District_Event.pdf"
  }
] as const satisfies readonly DecaRoleplaySeed[];

export function getDecaEventMetadata(eventCode: DecaEvent): DecaSeedEventMetadata {
  return DECA_EVENT_METADATA[eventCode];
}

export function listDecaSeedsByEvent(eventCode: DecaEvent): DecaRoleplaySeed[] {
  return DECA_ROLEPLAY_SEEDS.filter((seed) => seed.eventCode === eventCode);
}

export function listSupportedDecaSeedEvents(): DecaSupportedSeedEvent[] {
  return Object.entries(DECA_EVENT_METADATA).map(([eventCode, event]) => ({
    eventCode,
    eventName: event.eventName,
    cluster: event.cluster,
    seedCount: listDecaSeedsByEvent(eventCode as DecaEvent).length,
  }));
}
