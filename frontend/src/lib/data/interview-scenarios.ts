/**
 * Interview Scenarios Data
 * 48 job interview practice scenarios across 4 categories
 */

import type { InterviewScenario, InterviewCategory } from '../types/drills';

/**
 * All interview scenarios organized by category
 * - 4 categories: consulting, finance, technical, general
 * - 12 scenarios per category
 * - Per category: 4 scenarios with 3 questions, 4 with 5 questions, 4 with 7 questions
 */
export const INTERVIEW_SCENARIOS: InterviewScenario[] = [
  // ============================================================================
  // CONSULTING (c1-c12)
  // ============================================================================

  // 3-Question Scenarios (c1-c4)
  {
    id: 'c1',
    category: 'consulting',
    title: 'Strategy Consultant - Client Engagement',
    description: 'Practice handling client relationships, learning new industries quickly, and applying strategic frameworks to ambiguous problems.',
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
  {
    id: 'c2',
    category: 'consulting',
    title: 'Management Consultant - Team Dynamics',
    description: 'Navigate team challenges, adapt to different working styles, and articulate your motivation for consulting.',
    questionCount: 3,
    questions: [
      {
        text: 'Describe a situation where you had to work with a difficult team member. What was the outcome?',
        type: 'behavioral',
      },
      {
        text: 'You\'re staffed on a project where the manager has a completely different working style than you. How do you adapt?',
        type: 'situational',
      },
      {
        text: 'Why consulting over other industries like banking or tech?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'c3',
    category: 'consulting',
    title: 'Operations Consultant - Process Improvement',
    description: 'Demonstrate your ability to identify inefficiencies, manage client expectations, and prioritize competing demands.',
    questionCount: 3,
    questions: [
      {
        text: 'Walk me through a time you identified an inefficiency in a process and improved it.',
        type: 'behavioral',
      },
      {
        text: 'Your client\'s CEO wants results in 2 weeks, but your analysis suggests the timeline is unrealistic. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you prioritize competing demands when everything seems urgent?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'c4',
    category: 'consulting',
    title: 'Digital Transformation Consultant',
    description: 'Practice persuading stakeholders to adopt new technologies and staying current with digital trends.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time you had to persuade someone to adopt a new technology or process they were resistant to.',
        type: 'behavioral',
      },
      {
        text: 'A client\'s legacy system is failing but they have no budget for a full replacement. What approach would you recommend?',
        type: 'situational',
      },
      {
        text: 'How do you stay current with emerging technologies and digital trends?',
        type: 'industry-specific',
      },
    ],
  },

  // 5-Question Scenarios (c5-c8)
  {
    id: 'c5',
    category: 'consulting',
    title: 'Senior Consultant - Leadership & Delivery',
    description: 'Demonstrate stakeholder management, hypothesis-driven problem solving, and the ability to deliver difficult news.',
    questionCount: 5,
    questions: [
      {
        text: 'Describe a project where you had to manage multiple stakeholders with conflicting interests.',
        type: 'behavioral',
      },
      {
        text: 'You discover midway through a project that your initial hypothesis was completely wrong. Walk me through your next steps.',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to deliver difficult news to a client or senior leader.',
        type: 'behavioral',
      },
      {
        text: 'Your team is behind on a deliverable and morale is low. How do you turn things around?',
        type: 'situational',
      },
      {
        text: 'What makes a consulting recommendation actually get implemented versus sitting on a shelf?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'c6',
    category: 'consulting',
    title: 'Healthcare Consulting',
    description: 'Practice synthesizing complex data, navigating client constraints, and tailoring communication for diverse audiences.',
    questionCount: 5,
    questions: [
      {
        text: 'Give me an example of when you had to synthesize large amounts of complex data into a clear, actionable insight.',
        type: 'behavioral',
      },
      {
        text: 'A hospital client wants to cut costs but refuses to consider any staffing changes. How do you approach this engagement?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to adjust your communication style for different audiences.',
        type: 'behavioral',
      },
      {
        text: 'You\'re presenting findings to a board that includes both clinicians and finance executives. How do you tailor your message?',
        type: 'situational',
      },
      {
        text: 'What unique challenges does healthcare consulting present compared to other industries?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'c7',
    category: 'consulting',
    title: 'Financial Services Consulting',
    description: 'Navigate decision-making with incomplete information, regulatory pressures, and ethical considerations.',
    questionCount: 5,
    questions: [
      {
        text: 'Describe a time when you had to make a decision with incomplete information.',
        type: 'behavioral',
      },
      {
        text: 'Your client bank is facing regulatory pressure and wants a quick fix. You believe the real issue is cultural. How do you proceed?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you failed. What did you learn?',
        type: 'behavioral',
      },
      {
        text: 'A partner asks you to work on a proposal over the weekend for a client you have ethical concerns about. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you think AI and automation will change the consulting industry?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'c8',
    category: 'consulting',
    title: 'Supply Chain & Logistics Consulting',
    description: 'Demonstrate data-driven persuasion, balancing short-term and long-term solutions, and supply chain expertise.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time you had to convince a skeptical audience with data.',
        type: 'behavioral',
      },
      {
        text: 'Your client\'s supply chain was disrupted by an unforeseen global event. How do you help them build resilience?',
        type: 'situational',
      },
      {
        text: 'Describe a situation where you had to balance short-term fixes with long-term solutions.',
        type: 'behavioral',
      },
      {
        text: 'A manufacturer wants to reshore production but cost analysis shows it\'s 30% more expensive. How do you advise them?',
        type: 'situational',
      },
      {
        text: 'What metrics do you consider most important when evaluating supply chain performance?',
        type: 'industry-specific',
      },
    ],
  },

  // 7-Question Scenarios (c9-c12)
  {
    id: 'c9',
    category: 'consulting',
    title: 'Partner Track - Business Development',
    description: 'Practice leading complex projects, client retention, relationship building, mentoring, and strategic vision.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about the most complex project you\'ve ever led. What made it complex?',
        type: 'behavioral',
      },
      {
        text: 'A long-standing client is considering switching to a competitor. How do you retain them?',
        type: 'situational',
      },
      {
        text: 'Describe a time you built a relationship with a client that led to additional business.',
        type: 'behavioral',
      },
      {
        text: 'You\'re pitching to a prospect who has had bad experiences with consultants before. How do you earn their trust?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you mentored or developed someone junior. What was your approach?',
        type: 'behavioral',
      },
      {
        text: 'A client asks for a significant scope change mid-project without additional budget. How do you navigate this?',
        type: 'situational',
      },
      {
        text: 'What\'s your view on the future of management consulting, and how should firms adapt?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'c10',
    category: 'consulting',
    title: 'Boutique Strategy Firm',
    description: 'Handle ambiguous problems, work independently under pressure, manage disagreements, and deliver difficult messages.',
    questionCount: 7,
    questions: [
      {
        text: 'Walk me through a time you had to structure an ambiguous problem from scratch.',
        type: 'behavioral',
      },
      {
        text: 'You\'re the only consultant on-site with a demanding client. The partner is unavailable. A crisis emerges. What do you do?',
        type: 'situational',
      },
      {
        text: 'Describe a situation where you disagreed with your manager\'s approach. How did you handle it?',
        type: 'behavioral',
      },
      {
        text: 'A private equity firm hires you to evaluate an acquisition target. On day three, you find a major red flag. How do you proceed?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you went above and beyond for a client or project.',
        type: 'behavioral',
      },
      {
        text: 'Your analysis shows the client\'s pet project is not viable. The CEO is emotionally attached. How do you deliver this message?',
        type: 'situational',
      },
      {
        text: 'How do boutique firms differentiate themselves from MBB in your view?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'c11',
    category: 'consulting',
    title: 'Public Sector Consulting',
    description: 'Navigate bureaucracy, work within constraints, manage up, and articulate your motivation for public sector work.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time you navigated bureaucracy or slow decision-making processes.',
        type: 'behavioral',
      },
      {
        text: 'A government agency wants to modernize but faces union resistance and budget constraints. How do you approach this?',
        type: 'situational',
      },
      {
        text: 'Describe a project where you had to work within strict constraints or regulations.',
        type: 'behavioral',
      },
      {
        text: 'You discover that a public sector client\'s data is inaccurate, which affects your analysis. Leadership doesn\'t seem concerned. What do you do?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to manage up—influencing someone more senior than you.',
        type: 'behavioral',
      },
      {
        text: 'An elected official wants to announce results before your analysis is complete. How do you handle this pressure?',
        type: 'situational',
      },
      {
        text: 'What draws you to public sector work over private sector consulting?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'c12',
    category: 'consulting',
    title: 'Sustainability & ESG Consulting',
    description: 'Challenge conventional thinking, translate complex information, balance competing priorities, and measure ESG impact.',
    questionCount: 7,
    questions: [
      {
        text: 'Describe a time you had to challenge conventional thinking or the status quo.',
        type: 'behavioral',
      },
      {
        text: 'A manufacturing client wants to improve their ESG score but is unwilling to make operational changes. How do you advise them?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you translated technical or complex information for a non-expert audience.',
        type: 'behavioral',
      },
      {
        text: 'You\'re hired to help a company set net-zero targets, but leadership seems more interested in PR than real change. How do you proceed?',
        type: 'situational',
      },
      {
        text: 'Describe a situation where you had to balance competing priorities or trade-offs.',
        type: 'behavioral',
      },
      {
        text: 'A client asks you to help them with greenwashing—presenting misleading sustainability claims. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you measure the actual impact of ESG initiatives versus performative ones?',
        type: 'industry-specific',
      },
    ],
  },

  // ============================================================================
  // FINANCE (f1-f12)
  // ============================================================================

  // 3-Question Scenarios (f1-f4)
  {
    id: 'f1',
    category: 'finance',
    title: 'Investment Banking Analyst',
    description: 'Handle extreme time pressure, make critical decisions under tight deadlines, and demonstrate valuation expertise.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time you worked under extreme time pressure. How did you manage?',
        type: 'behavioral',
      },
      {
        text: 'You find an error in a model at 2 AM, hours before a client presentation. The fix will take significant time. What do you do?',
        type: 'situational',
      },
      {
        text: 'Walk me through how you would value a company with negative earnings.',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f2',
    category: 'finance',
    title: 'Private Equity Associate',
    description: 'Demonstrate attention to detail, handle integrity issues, and explain LBO investment criteria.',
    questionCount: 3,
    questions: [
      {
        text: 'Describe a time you had to dig deep into details to uncover something others missed.',
        type: 'behavioral',
      },
      {
        text: 'You\'re evaluating a portfolio company and discover the management team has been inflating metrics. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'What makes a company an attractive LBO candidate?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f3',
    category: 'finance',
    title: 'Wealth Management Advisor',
    description: 'Build trust with skeptical clients, manage risky client requests, and demonstrate retirement planning expertise.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time you built trust with someone who was initially skeptical of you.',
        type: 'behavioral',
      },
      {
        text: 'A client wants to put their entire portfolio into a single speculative stock. How do you advise them?',
        type: 'situational',
      },
      {
        text: 'How do you approach asset allocation for a client nearing retirement?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f4',
    category: 'finance',
    title: 'Commercial Banking Relationship Manager',
    description: 'Balance customer needs with policy, handle difficult loan requests, and explain credit evaluation criteria.',
    questionCount: 3,
    questions: [
      {
        text: 'Describe a situation where you had to balance customer needs with company policy or risk guidelines.',
        type: 'behavioral',
      },
      {
        text: 'A long-term business client asks for a loan that doesn\'t meet your credit criteria. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'What factors do you consider when evaluating a business loan application?',
        type: 'industry-specific',
      },
    ],
  },

  // 5-Question Scenarios (f5-f8)
  {
    id: 'f5',
    category: 'finance',
    title: 'Equity Research Analyst',
    description: 'Handle wrong recommendations, navigate conflicts of interest, defend positions, and differentiate your research.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time your analysis or recommendation turned out to be wrong. What did you learn?',
        type: 'behavioral',
      },
      {
        text: 'You have a buy rating on a stock, but new information suggests downside risk. Your firm has a banking relationship with the company. What do you do?',
        type: 'situational',
      },
      {
        text: 'Describe a time you had to defend your position against pushback.',
        type: 'behavioral',
      },
      {
        text: 'A portfolio manager is pressuring you to upgrade a stock you don\'t believe in. How do you respond?',
        type: 'situational',
      },
      {
        text: 'How do you differentiate your research in a market where information is commoditized?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f6',
    category: 'finance',
    title: 'Risk Management',
    description: 'Identify overlooked risks, navigate organizational hierarchy, communicate technical information, and balance risk vs. growth.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time you identified a risk that others had overlooked.',
        type: 'behavioral',
      },
      {
        text: 'A trading desk wants to exceed risk limits for a profitable opportunity. The head of trading outranks you. What do you do?',
        type: 'situational',
      },
      {
        text: 'Describe a situation where you had to communicate complex technical information to senior leadership.',
        type: 'behavioral',
      },
      {
        text: 'You discover that a risk model has a flaw that\'s been underestimating exposure. How do you escalate this?',
        type: 'situational',
      },
      {
        text: 'How do you think about the trade-off between risk management and business growth?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f7',
    category: 'finance',
    title: 'M&A Advisory',
    description: 'Walk through deal experience, navigate conflicts, handle failed negotiations, and share market perspectives.',
    questionCount: 5,
    questions: [
      {
        text: 'Walk me through a deal or transaction you worked on. What was your specific contribution?',
        type: 'behavioral',
      },
      {
        text: 'You\'re advising a seller, and partway through the process, you realize the buyer may be a better long-term client. How do you handle this conflict?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time negotiations broke down. What happened, and what did you learn?',
        type: 'behavioral',
      },
      {
        text: 'The target company\'s management is actively sabotaging due diligence. Your client wants to proceed anyway. How do you advise?',
        type: 'situational',
      },
      {
        text: 'What\'s your view on the current M&A environment, and what sectors do you find interesting?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f8',
    category: 'finance',
    title: 'Corporate Treasury',
    description: 'Make decisions under uncertainty, respond to market changes, improve financial processes, and manage FX risk.',
    questionCount: 5,
    questions: [
      {
        text: 'Describe a time you had to make a financial decision with significant uncertainty.',
        type: 'behavioral',
      },
      {
        text: 'Interest rates spike unexpectedly, and your company has significant floating-rate debt. What immediate actions do you consider?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you improved a financial process or system.',
        type: 'behavioral',
      },
      {
        text: 'Your CFO wants to invest excess cash in higher-yield instruments that carry more risk. How do you advise?',
        type: 'situational',
      },
      {
        text: 'How do you approach foreign exchange risk management for a multinational corporation?',
        type: 'industry-specific',
      },
    ],
  },

  // 7-Question Scenarios (f9-f12)
  {
    id: 'f9',
    category: 'finance',
    title: 'Hedge Fund Analyst',
    description: 'Present investment theses, manage losing positions, change views based on evidence, and generate differentiated ideas.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about your best investment idea. Walk me through your thesis.',
        type: 'behavioral',
      },
      {
        text: 'You have high conviction in a short position, but the stock keeps rising. At what point do you cut losses?',
        type: 'situational',
      },
      {
        text: 'Describe a time you changed your mind based on new evidence.',
        type: 'behavioral',
      },
      {
        text: 'Your PM wants to take a position you believe is fundamentally flawed. How do you push back?',
        type: 'situational',
      },
      {
        text: 'Tell me about an investment mistake you made. What did you learn?',
        type: 'behavioral',
      },
      {
        text: 'You discover that a sell-side analyst covering one of your positions has been feeding information to a competitor fund. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you generate differentiated investment ideas in an efficient market?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f10',
    category: 'finance',
    title: 'Venture Capital Associate',
    description: 'Evaluate startups, handle portfolio challenges, make decisions with limited data, and articulate what makes great VCs.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a company or startup you find exciting right now. Why?',
        type: 'behavioral',
      },
      {
        text: 'A portfolio company is running out of runway, and the founders are asking for bridge financing. The metrics don\'t justify it. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'Describe a time you had to evaluate something with very limited data or track record.',
        type: 'behavioral',
      },
      {
        text: 'You love a founder, but your partners are skeptical of the market. How do you advocate for the deal?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you built a relationship that led to an opportunity.',
        type: 'behavioral',
      },
      {
        text: 'A promising portfolio company has a toxic founder who is driving away talent. What\'s your approach?',
        type: 'situational',
      },
      {
        text: 'What do you think separates good VCs from great ones?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f11',
    category: 'finance',
    title: 'Credit Analyst',
    description: 'Make judgment calls on creditworthiness, handle covenant relief requests, deliver bad news, and assess industry risk.',
    questionCount: 7,
    questions: [
      {
        text: 'Walk me through a time you had to make a judgment call on creditworthiness without clear-cut data.',
        type: 'behavioral',
      },
      {
        text: 'A borrower\'s financials are deteriorating, but they\'ve been a reliable client for years. They\'re asking for covenant relief. How do you approach this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to deliver bad news to a client or stakeholder.',
        type: 'behavioral',
      },
      {
        text: 'Your manager wants to approve a loan you believe is too risky. How do you handle the disagreement?',
        type: 'situational',
      },
      {
        text: 'Describe a situation where you identified early warning signs of a problem.',
        type: 'behavioral',
      },
      {
        text: 'A client offers you gifts or entertainment that seem excessive. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you assess industry risk when analyzing a credit?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 'f12',
    category: 'finance',
    title: 'Financial Planning & Analysis',
    description: 'Handle forecast errors, resist pressure to manipulate numbers, find cost savings, and balance accuracy with speed.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time your forecast was significantly off. What happened, and how did you adjust?',
        type: 'behavioral',
      },
      {
        text: 'A business unit leader is pressuring you to adjust projections to make their targets look achievable. How do you respond?',
        type: 'situational',
      },
      {
        text: 'Describe a time you identified a cost-saving opportunity through analysis.',
        type: 'behavioral',
      },
      {
        text: 'The CEO wants a financial analysis by tomorrow that would normally take a week. What do you do?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to present financial data to a non-financial audience.',
        type: 'behavioral',
      },
      {
        text: 'You discover that a colleague has been manipulating budget numbers. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'How do you balance accuracy with speed when building financial models?',
        type: 'industry-specific',
      },
    ],
  },

  // ============================================================================
  // TECHNICAL (t1-t12)
  // ============================================================================

  // 3-Question Scenarios (t1-t4)
  {
    id: 't1',
    category: 'technical',
    title: 'Software Engineer - Problem Solving',
    description: 'Demonstrate technical problem-solving skills, manage technical debt trade-offs, and explain debugging approaches.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about the most challenging technical problem you\'ve solved. What was your approach?',
        type: 'behavioral',
      },
      {
        text: 'You\'re asked to ship a feature by end of week, but you realize it will create significant technical debt. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you approach debugging a production issue you\'ve never seen before?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't2',
    category: 'technical',
    title: 'Product Manager - Prioritization',
    description: 'Practice saying no to stakeholders, navigating timeline conflicts, and explaining prioritization frameworks.',
    questionCount: 3,
    questions: [
      {
        text: 'Describe a time you had to say no to a stakeholder or executive request.',
        type: 'behavioral',
      },
      {
        text: 'Engineering estimates a feature will take 3 months. Sales needs it in 6 weeks to close a deal. How do you navigate this?',
        type: 'situational',
      },
      {
        text: 'How do you decide what to build when you have more ideas than resources?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't3',
    category: 'technical',
    title: 'Data Scientist - Analytics',
    description: 'Show how analysis drives business decisions, handle stakeholder misalignment, and explain complex models simply.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time your analysis led to a business decision. What was the impact?',
        type: 'behavioral',
      },
      {
        text: 'A stakeholder wants you to run an analysis, but you believe the question they\'re asking is wrong. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'How do you explain a complex model to a non-technical executive?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't4',
    category: 'technical',
    title: 'UX Designer - User Advocacy',
    description: 'Advocate for users, present research that contradicts leadership assumptions, and balance competing constraints.',
    questionCount: 3,
    questions: [
      {
        text: 'Describe a time you advocated for the user against business or technical pushback.',
        type: 'behavioral',
      },
      {
        text: 'You conduct user research that contradicts what leadership believes. How do you present your findings?',
        type: 'situational',
      },
      {
        text: 'How do you balance user needs with business goals and technical constraints?',
        type: 'industry-specific',
      },
    ],
  },

  // 5-Question Scenarios (t5-t8)
  {
    id: 't5',
    category: 'technical',
    title: 'Engineering Manager - Leadership',
    description: 'Give difficult feedback, resolve team conflicts, make uncertain technical decisions, and balance technical vs. management work.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time you had to give difficult feedback to a direct report.',
        type: 'behavioral',
      },
      {
        text: 'Two engineers on your team have a conflict that\'s affecting productivity. How do you handle it?',
        type: 'situational',
      },
      {
        text: 'Describe a time you had to make a technical decision you weren\'t 100% confident about.',
        type: 'behavioral',
      },
      {
        text: 'A top performer on your team wants to work on a project that doesn\'t align with team priorities. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you balance being hands-on technically with your management responsibilities?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't6',
    category: 'technical',
    title: 'DevOps / Site Reliability Engineer',
    description: 'Manage production incidents, make risky decisions under pressure, improve reliability, and balance velocity vs. stability.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a production incident you managed. What was your role, and what did you learn?',
        type: 'behavioral',
      },
      {
        text: 'It\'s 3 AM, and there\'s a major outage. You\'ve identified a fix, but it\'s risky and could make things worse. What do you do?',
        type: 'situational',
      },
      {
        text: 'Describe a time you improved a system\'s reliability or performance significantly.',
        type: 'behavioral',
      },
      {
        text: 'Development teams are shipping code that keeps causing incidents. How do you address this without creating friction?',
        type: 'situational',
      },
      {
        text: 'How do you think about the trade-off between feature velocity and system stability?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't7',
    category: 'technical',
    title: 'Technical Program Manager',
    description: 'Manage complex cross-functional projects, resolve team conflicts, handle project failures, and manage dependencies.',
    questionCount: 5,
    questions: [
      {
        text: 'Walk me through a complex cross-functional project you managed. What made it successful?',
        type: 'behavioral',
      },
      {
        text: 'Two teams you\'re coordinating have conflicting priorities, and neither will budge. How do you resolve this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a project that failed or went off track. What happened, and what did you learn?',
        type: 'behavioral',
      },
      {
        text: 'An executive adds a major requirement mid-project. Engineering says it will delay launch by a month. How do you proceed?',
        type: 'situational',
      },
      {
        text: 'How do you manage dependencies across teams with different working styles and timelines?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't8',
    category: 'technical',
    title: 'Solutions Architect - Pre-Sales',
    description: 'Design solutions for complex requirements, handle feature gaps, translate business to technical needs, and stay current.',
    questionCount: 5,
    questions: [
      {
        text: 'Describe a time you designed a solution for a complex customer requirement.',
        type: 'behavioral',
      },
      {
        text: 'A customer wants a feature your platform doesn\'t support. They\'re a major prospect. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you translated business needs into technical requirements.',
        type: 'behavioral',
      },
      {
        text: 'You\'re in a competitive deal, and the prospect asks you to compare your solution to a competitor. How do you approach this?',
        type: 'situational',
      },
      {
        text: 'How do you stay current with your platform\'s capabilities and industry trends?',
        type: 'industry-specific',
      },
    ],
  },

  // 7-Question Scenarios (t9-t12)
  {
    id: 't9',
    category: 'technical',
    title: 'VP of Engineering - Executive Leadership',
    description: 'Make speed vs. quality trade-offs, manage burnout, transform culture, handle technical debt, and retain talent.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time you had to make a difficult trade-off between speed and quality.',
        type: 'behavioral',
      },
      {
        text: 'Your best engineering team is burning out, but there\'s pressure from the CEO to accelerate delivery. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'Describe a time you built or transformed an engineering culture.',
        type: 'behavioral',
      },
      {
        text: 'The board wants to see faster product velocity, but your technical debt is slowing everything down. How do you make the case for investment?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to rebuild trust after something went wrong.',
        type: 'behavioral',
      },
      {
        text: 'A competing offer is about to poach three of your senior engineers. What\'s your strategy?',
        type: 'situational',
      },
      {
        text: 'How do you think about build vs. buy decisions for core platform capabilities?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't10',
    category: 'technical',
    title: 'Startup CTO',
    description: 'Make consequential early decisions, balance growth vs. infrastructure, learn rapidly, and plan for scale.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a technical decision you made early that had significant long-term implications.',
        type: 'behavioral',
      },
      {
        text: 'You\'re running low on runway, and investors want to see faster growth. But your infrastructure can\'t scale. How do you prioritize?',
        type: 'situational',
      },
      {
        text: 'Describe a time you had to learn something completely new to solve a problem.',
        type: 'behavioral',
      },
      {
        text: 'Your co-founder/CEO wants to commit to a feature for a big customer that your team says is impossible. How do you navigate this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a hiring decision you made that didn\'t work out. What did you learn?',
        type: 'behavioral',
      },
      {
        text: 'A security vulnerability is discovered in production. It\'s not actively exploited, but fixing it would delay your launch. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you think about technical architecture for a company that might 10x in the next year?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't11',
    category: 'technical',
    title: 'Machine Learning Engineer',
    description: 'Walk through ML projects, diagnose production issues, explain model limitations, and approach model maintenance.',
    questionCount: 7,
    questions: [
      {
        text: 'Walk me through an ML project from problem definition to deployment. What challenges did you face?',
        type: 'behavioral',
      },
      {
        text: 'Your model performs well in testing but poorly in production. How do you diagnose and address this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to explain model limitations or uncertainty to a non-technical stakeholder.',
        type: 'behavioral',
      },
      {
        text: 'A PM wants to launch a feature using a model you believe is not ready. How do you push back?',
        type: 'situational',
      },
      {
        text: 'Describe a time you had to work with messy or incomplete data.',
        type: 'behavioral',
      },
      {
        text: 'Leadership wants to use ML for a use case where you believe a simpler rules-based approach would work better. How do you advise?',
        type: 'situational',
      },
      {
        text: 'How do you approach model monitoring and maintenance after deployment?',
        type: 'industry-specific',
      },
    ],
  },
  {
    id: 't12',
    category: 'technical',
    title: 'Cybersecurity Analyst',
    description: 'Investigate security incidents, make critical decisions under pressure, convince others of risks, and balance security vs. productivity.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a security incident you investigated. What was your process?',
        type: 'behavioral',
      },
      {
        text: 'You discover a vulnerability that\'s actively being exploited, but the fix requires taking a critical system offline. What do you do?',
        type: 'situational',
      },
      {
        text: 'Describe a time you had to convince others to take a security risk seriously.',
        type: 'behavioral',
      },
      {
        text: 'An executive wants an exception to security policy for convenience. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to learn about a new threat or attack vector quickly.',
        type: 'behavioral',
      },
      {
        text: 'You suspect an insider threat but don\'t have conclusive evidence. How do you proceed?',
        type: 'situational',
      },
      {
        text: 'How do you balance security with user experience and business productivity?',
        type: 'industry-specific',
      },
    ],
  },

  // ============================================================================
  // GENERAL (g1-g12)
  // ============================================================================

  // 3-Question Scenarios (g1-g4)
  {
    id: 'g1',
    category: 'general',
    title: 'Entry-Level / New Graduate',
    description: 'Introduce yourself, demonstrate learning ability, and articulate your career vision.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about yourself and what draws you to this field.',
        type: 'behavioral',
      },
      {
        text: 'You\'re assigned a task you\'ve never done before with minimal guidance. How do you approach it?',
        type: 'situational',
      },
      {
        text: 'Where do you see yourself in five years?',
        type: 'general',
      },
    ],
  },
  {
    id: 'g2',
    category: 'general',
    title: 'Career Changer',
    description: 'Explain your career transition, address experience concerns, and highlight transferable skills.',
    questionCount: 3,
    questions: [
      {
        text: 'Why are you looking to transition into this field?',
        type: 'behavioral',
      },
      {
        text: 'A hiring manager is concerned you lack direct experience. How do you address this?',
        type: 'situational',
      },
      {
        text: 'What transferable skills from your previous career make you a strong candidate?',
        type: 'general',
      },
    ],
  },
  {
    id: 'g3',
    category: 'general',
    title: 'Leadership Potential',
    description: 'Demonstrate initiative, help colleagues while managing your own work, and articulate your leadership philosophy.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time you took initiative without being asked.',
        type: 'behavioral',
      },
      {
        text: 'A peer is struggling with their workload. You have your own deadlines. What do you do?',
        type: 'situational',
      },
      {
        text: 'What does leadership mean to you?',
        type: 'general',
      },
    ],
  },
  {
    id: 'g4',
    category: 'general',
    title: 'Culture Fit',
    description: 'Describe your ideal environment, handle policy disagreements, and explain your interest in the company.',
    questionCount: 3,
    questions: [
      {
        text: 'Describe your ideal work environment.',
        type: 'behavioral',
      },
      {
        text: 'You disagree with a company policy but are expected to follow it. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'Why do you want to work here specifically?',
        type: 'general',
      },
    ],
  },

  // 5-Question Scenarios (g5-g8)
  {
    id: 'g5',
    category: 'general',
    title: 'Problem Solving & Critical Thinking',
    description: 'Demonstrate problem-solving approaches, handle conflicting instructions, make quick decisions, and show creativity.',
    questionCount: 5,
    questions: [
      {
        text: 'Walk me through how you approach solving a problem you\'ve never encountered before.',
        type: 'behavioral',
      },
      {
        text: 'You\'re given conflicting instructions from two managers. How do you resolve this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to make a decision quickly with limited information.',
        type: 'behavioral',
      },
      {
        text: 'Your proposed solution is rejected by your team. How do you respond?',
        type: 'situational',
      },
      {
        text: 'What\'s the most creative solution you\'ve ever come up with for a problem?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'g6',
    category: 'general',
    title: 'Communication & Collaboration',
    description: 'Explain complex topics simply, collaborate across time zones, handle miscommunication, and adapt your style.',
    questionCount: 5,
    questions: [
      {
        text: 'Describe a time you had to explain something complex to someone unfamiliar with the topic.',
        type: 'behavioral',
      },
      {
        text: 'You\'re working with a remote team across multiple time zones on a tight deadline. How do you ensure effective collaboration?',
        type: 'situational',
      },
      {
        text: 'Tell me about a miscommunication that led to a problem. How did you handle it?',
        type: 'behavioral',
      },
      {
        text: 'A colleague takes credit for your idea in a meeting. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you adapt your communication style for different audiences?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'g7',
    category: 'general',
    title: 'Work Ethic & Reliability',
    description: 'Meet tight deadlines, handle missed commitments, go above and beyond, and prioritize competing demands.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time you had to meet a tight deadline. How did you manage?',
        type: 'behavioral',
      },
      {
        text: 'You realize you won\'t be able to deliver on a commitment you made. How do you handle this?',
        type: 'situational',
      },
      {
        text: 'Describe a time you went above and beyond what was expected.',
        type: 'behavioral',
      },
      {
        text: 'Your manager is out, and an urgent issue arises that\'s outside your normal scope. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you prioritize when you have multiple competing demands?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'g8',
    category: 'general',
    title: 'Adaptability & Learning',
    description: 'Adapt to change, learn new tools quickly, receive critical feedback, and demonstrate continuous learning.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time you had to adapt to a significant change at work.',
        type: 'behavioral',
      },
      {
        text: 'You\'re asked to use a tool or technology you have no experience with. A project depends on it. How do you proceed?',
        type: 'situational',
      },
      {
        text: 'Describe a situation where you received critical feedback. How did you respond?',
        type: 'behavioral',
      },
      {
        text: 'Your project scope changes dramatically midway through. How do you adjust?',
        type: 'situational',
      },
      {
        text: 'What\'s the most recent skill you\'ve taught yourself, and how did you learn it?',
        type: 'behavioral',
      },
    ],
  },

  // 7-Question Scenarios (g9-g12)
  {
    id: 'g9',
    category: 'general',
    title: 'Senior Individual Contributor',
    description: 'Share achievements, handle being passed over, influence without authority, mentor others, and articulate motivation.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about your most significant professional achievement.',
        type: 'behavioral',
      },
      {
        text: 'A less experienced colleague is promoted above you. How do you react?',
        type: 'situational',
      },
      {
        text: 'Describe a time you influenced a decision without having formal authority.',
        type: 'behavioral',
      },
      {
        text: 'You disagree with the direction leadership is taking. What do you do?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you mentored someone. What was your approach?',
        type: 'behavioral',
      },
      {
        text: 'You\'re asked to do something that conflicts with your personal values but isn\'t illegal or unethical. How do you handle it?',
        type: 'situational',
      },
      {
        text: 'What motivates you to do your best work?',
        type: 'general',
      },
    ],
  },
  {
    id: 'g10',
    category: 'general',
    title: 'Management / People Leadership',
    description: 'Articulate management philosophy, address performance issues, build teams, handle conflicts, and balance results with development.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about your management philosophy. How do you lead?',
        type: 'behavioral',
      },
      {
        text: 'An employee\'s performance has declined significantly. How do you address it?',
        type: 'situational',
      },
      {
        text: 'Describe a time you built a high-performing team.',
        type: 'behavioral',
      },
      {
        text: 'Two of your direct reports have a conflict. One comes to you asking you to take sides. What do you do?',
        type: 'situational',
      },
      {
        text: 'Tell me about a difficult termination decision you had to make.',
        type: 'behavioral',
      },
      {
        text: 'Your team is resistant to a change mandated by leadership. How do you get buy-in?',
        type: 'situational',
      },
      {
        text: 'How do you balance achieving results with developing your people?',
        type: 'general',
      },
    ],
  },
  {
    id: 'g11',
    category: 'general',
    title: 'Executive / Director Level',
    description: 'Drive organizational change, inherit troubled teams, make strategic decisions, handle board disagreements, and stay connected.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time you drove significant organizational change.',
        type: 'behavioral',
      },
      {
        text: 'You inherit a team with low morale and poor performance. What\'s your 90-day plan?',
        type: 'situational',
      },
      {
        text: 'Describe a strategic decision you made that had company-wide impact.',
        type: 'behavioral',
      },
      {
        text: 'The board disagrees with your strategy. How do you respond?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to make an unpopular decision.',
        type: 'behavioral',
      },
      {
        text: 'You discover financial irregularities in a department you oversee. What steps do you take?',
        type: 'situational',
      },
      {
        text: 'How do you stay connected to front-line employees and customers as you become more senior?',
        type: 'general',
      },
    ],
  },
  {
    id: 'g12',
    category: 'general',
    title: 'Stress & Pressure Handling',
    description: 'Handle stressful situations, respond to unfair blame, perform under pressure, manage workload, and maintain work-life balance.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about the most stressful work situation you\'ve faced. How did you cope?',
        type: 'behavioral',
      },
      {
        text: 'You\'re publicly blamed for something that wasn\'t your fault. How do you respond?',
        type: 'situational',
      },
      {
        text: 'Describe a time you had to perform under significant pressure.',
        type: 'behavioral',
      },
      {
        text: 'You\'re overwhelmed with work and your manager keeps adding more. How do you address this?',
        type: 'situational',
      },
      {
        text: 'Tell me about a failure that affected you personally. How did you bounce back?',
        type: 'behavioral',
      },
      {
        text: 'A crisis hits during your vacation. You\'re the only one who can handle it. What do you do?',
        type: 'situational',
      },
      {
        text: 'How do you maintain work-life balance during demanding periods?',
        type: 'general',
      },
    ],
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get all scenarios for a specific category
 */
export function getScenariosByCategory(category: InterviewCategory): InterviewScenario[] {
  return INTERVIEW_SCENARIOS.filter(scenario => scenario.category === category);
}

/**
 * Get scenarios by question count, optionally filtered by category
 */
export function getScenariosByQuestionCount(
  count: 3 | 5 | 7,
  category?: InterviewCategory
): InterviewScenario[] {
  return INTERVIEW_SCENARIOS.filter(scenario => {
    const matchesCount = scenario.questionCount === count;
    const matchesCategory = category ? scenario.category === category : true;
    return matchesCount && matchesCategory;
  });
}

/**
 * Search scenarios by query string (matches against title, description, and question text)
 * Optionally filter by category
 */
export function searchScenarios(
  query: string,
  category?: InterviewCategory
): InterviewScenario[] {
  const normalizedQuery = query.toLowerCase().trim();

  if (!normalizedQuery) {
    return category ? getScenariosByCategory(category) : INTERVIEW_SCENARIOS;
  }

  return INTERVIEW_SCENARIOS.filter(scenario => {
    // Filter by category first if specified
    if (category && scenario.category !== category) {
      return false;
    }

    // Check title and description
    if (
      scenario.title.toLowerCase().includes(normalizedQuery) ||
      scenario.description.toLowerCase().includes(normalizedQuery)
    ) {
      return true;
    }

    // Check question texts
    return scenario.questions.some(question =>
      question.text.toLowerCase().includes(normalizedQuery)
    );
  });
}
