/**
 * Interview Scenarios Data
 * 96 job interview practice scenarios across 4 categories with prep-time and real-time modes
 */

import type { InterviewScenario, InterviewCategory, ScenarioMode } from '../types/drills';

/**
 * All interview scenarios organized by category and mode
 * - 4 categories: consulting, finance, technical, general
 * - 24 scenarios per category (12 prep-time + 12 real-time)
 * - Per mode: 4 scenarios with 3 questions, 4 with 5 questions, 4 with 7 questions
 */
export const INTERVIEW_SCENARIOS: InterviewScenario[] = [
  // ============================================================================
  // CONSULTING - PREP TIME SCENARIOS (consulting-prep-1 to consulting-prep-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'consulting-prep-1',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Leadership Experience',
    description: 'Demonstrate leadership through difficult situations, specific actions, and conflict resolution within teams.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time when you led a team through a difficult situation. What were the obstacles you faced and how did you overcome them?',
        type: 'behavioral',
      },
      {
        text: 'Describe your most significant leadership experience. Walk me through the specific actions you took and the quantifiable impact you achieved.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when someone on your team was in a conflict that kept you from achieving your team objective. How did you solve it?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'consulting-prep-2',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Case - Profitability Crisis',
    description: 'Diagnose profitability problems, structure training programs, and analyze revenue decline for retail clients.',
    questionCount: 3,
    questions: [
      {
        text: 'Your client is a major player in the retail industry and has seen a decline in profits over the past year. What steps would you take to diagnose the root cause of the problem?',
        type: 'technical',
      },
      {
        text: 'A retail bank needs to design a program to train bank tellers on new digital products. How would you structure your approach to this problem?',
        type: 'technical',
      },
      {
        text: "How would you structure this problem: Our client's revenue has declined while competitors are doing fine. What factors would you consider?",
        type: 'technical',
      },
    ],
  },
  {
    id: 'consulting-prep-3',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Personal Impact & Influence',
    description: 'Practice persuading resistant stakeholders and demonstrating professional impact on peers.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time when you had to convince someone to adopt your idea despite significant resistance. How did you approach the situation?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you had to persuade an uncooperative stakeholder to support a critical initiative.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a professional situation in which you impacted your peers. What was the result?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'consulting-prep-4',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Case - Market Entry',
    description: 'Analyze M&A recommendations, new location decisions, and business model comparisons.',
    questionCount: 3,
    questions: [
      {
        text: 'A private equity fund is considering acquiring a company in the UK market. What factors would you analyze for the M&A recommendation?',
        type: 'technical',
      },
      {
        text: 'How would you determine if a quick-service restaurant should open a new location in this market?',
        type: 'technical',
      },
      {
        text: 'COO wants to understand whether new entrants or supermarkets have a better business model than traditional gas stations in gas retail. How would you approach this?',
        type: 'technical',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'consulting-prep-5',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Entrepreneurial Drive & Innovation',
    description: 'Show initiative, creative problem-solving, and comfort working outside your scope.',
    questionCount: 5,
    questions: [
      {
        text: "Tell me about a time you had to adopt a new approach or think laterally about something when conventional methods weren't working.",
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you took the initiative to start something that was not originally in your scope of work.',
        type: 'behavioral',
      },
      {
        text: 'Talk about a time when you worked to achieve something that was outside of your comfort zone.',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you had to make an important business decision without consulting your manager. What was your thought process?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you came up with a simple solution for a complex issue. How did you arrive at that solution?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'consulting-prep-6',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Case - Market Sizing',
    description: 'Practice market sizing questions for various consumer products and estimate market data.',
    questionCount: 5,
    questions: [
      {
        text: 'Size the market for prams in the UK.',
        type: 'technical',
      },
      {
        text: 'How many new tires are bought in the United States each year?',
        type: 'technical',
      },
      {
        text: 'How much salsa is consumed in the US in a given year?',
        type: 'technical',
      },
      {
        text: 'Size the market for sliced bread in the United States.',
        type: 'technical',
      },
      {
        text: 'Size the market for snack bars in the US. What data points would you need to estimate this?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'consulting-prep-7',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Conflict Resolution & Team Dynamics',
    description: 'Handle workplace conflicts, disagreements with managers, and commit to group decisions.',
    questionCount: 5,
    questions: [
      {
        text: 'Share a story when you had conflict with someone at work. How did you resolve it and what was the outcome?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you had a professional disagreement with your manager. Who convinced who, and why?',
        type: 'behavioral',
      },
      {
        text: 'Describe a recent crisis you handled. What steps did you take and what was the result?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time in which you committed to a group decision even though you disagreed with it.',
        type: 'behavioral',
      },
      {
        text: 'Explain a challenging situation you encountered when working with someone with an opposing opinion.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'consulting-prep-8',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Case - Operations & Efficiency',
    description: 'Improve manufacturing margins, analyze market dynamics, and plan strategic initiatives.',
    questionCount: 5,
    questions: [
      {
        text: 'A manufacturing company needs to improve their margins. What areas would you investigate?',
        type: 'technical',
      },
      {
        text: 'Calculate how much oil was being used during the pandemic and what factors affected consumption.',
        type: 'technical',
      },
      {
        text: 'How will you start a neo-bank if given a blank sheet of paper? Walk me through the technology trends and considerations.',
        type: 'technical',
      },
      {
        text: 'A retail company needs to build a sustainable HQ. Make a plan considering operational, environmental and business factors.',
        type: 'technical',
      },
      {
        text: 'Guess the number of coffee sold by a major coffee chain in a business district daily. Show your reasoning.',
        type: 'technical',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'consulting-prep-9',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Comprehensive Leadership Assessment',
    description: 'Deep-dive into leadership capabilities, stress management, failures, and team motivation.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a project that you have led from start to finish. What was the biggest challenge?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you faced a stressful situation that demonstrated your coping skills.',
        type: 'behavioral',
      },
      {
        text: 'Describe the best or worst manager you have ever worked for, and which leadership principles did they embody?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time where you failed. What did you learn and what would you do differently?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you suffered shortage of something critical for a project (time, team, experience) and how you fixed it.',
        type: 'behavioral',
      },
      {
        text: 'Describe a role where you changed the direction of a team. How did you do it?',
        type: 'behavioral',
      },
      {
        text: 'What are some tactics you use to motivate people and boost their morale during challenging projects?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'consulting-prep-10',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Full Case - M&A Due Diligence',
    description: 'Complete M&A case covering acquisition evaluation, market share analysis, and synergy identification.',
    questionCount: 7,
    questions: [
      {
        text: 'Your client is a PE fund looking at acquiring a convenience store chain. Structure your approach to evaluating this acquisition.',
        type: 'technical',
      },
      {
        text: 'The target company is losing market share. How would you diagnose the root cause?',
        type: 'technical',
      },
      {
        text: 'Calculate the breakeven point for the acquisition given the following data...',
        type: 'technical',
      },
      {
        text: 'What synergies might exist between the acquirer and target? Brainstorm potential value creation levers.',
        type: 'technical',
      },
      {
        text: 'How would you assess the competitive landscape for this industry?',
        type: 'technical',
      },
      {
        text: 'What risks and mitigation strategies would you present to the PE fund partners?',
        type: 'technical',
      },
      {
        text: 'Synthesize your findings and provide a final recommendation with key next steps.',
        type: 'technical',
      },
    ],
  },
  {
    id: 'consulting-prep-11',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Growth & Achievement Stories',
    description: 'Demonstrate rapid learning, cross-cultural collaboration, adaptability, and career achievements.',
    questionCount: 7,
    questions: [
      {
        text: 'Revisit a time when you had to rapidly learn something new to tackle a challenging situation.',
        type: 'behavioral',
      },
      {
        text: 'Share an example where you effectively worked with people of different backgrounds.',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you had to adapt to a new circumstances and share the actions you took.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about your biggest career achievement to date and what made it significant.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you overcame a significant challenge at work. What was at stake?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about when you convinced a colleague to adopt a different viewpoint from one they initially held.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a tough piece of feedback you received. How did you respond?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'consulting-prep-12',
    category: 'consulting',
    mode: 'prep-time',
    title: 'Strategic Consulting Simulation',
    description: 'Practice non-profit strategy, growth analysis, sustainability frameworks, and digital transformation.',
    questionCount: 7,
    questions: [
      {
        text: 'A client in the NGO sector needs help with their strategy. How would you approach a non-profit case differently?',
        type: 'technical',
      },
      {
        text: 'Your PE client wants to understand growth opportunities in the consumer sector. How would you structure the analysis?',
        type: 'technical',
      },
      {
        text: "The client wants to know if they should invest in sustainability initiatives. What's your framework?",
        type: 'technical',
      },
      {
        text: 'Walk me through how you would approach a margin improvement case for a company with declining EBITDA.',
        type: 'technical',
      },
      {
        text: 'How would you build a framework to answer: should the client enter the Asian market?',
        type: 'technical',
      },
      {
        text: "Present a recommendation for the client's digital transformation strategy.",
        type: 'technical',
      },
      {
        text: 'The client is considering a cost reduction initiative. What are the risks of implementing aggressive cost cuts?',
        type: 'technical',
      },
    ],
  },

  // ============================================================================
  // CONSULTING - REAL-TIME SCENARIOS (consulting-realtime-1 to consulting-realtime-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'consulting-realtime-1',
    category: 'consulting',
    mode: 'real-time',
    title: 'Why Consulting?',
    description: 'Articulate your motivation for consulting and reasons for leaving your current role.',
    questionCount: 3,
    questions: [
      {
        text: 'Why consulting?',
        type: 'motivational',
      },
      {
        text: 'What do you know about our firm and what differentiates us from our competitors?',
        type: 'motivational',
      },
      {
        text: 'Why are you looking to leave your current job?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'consulting-realtime-2',
    category: 'consulting',
    mode: 'real-time',
    title: 'Why Our Firm?',
    description: 'Explain why you chose this specific firm over competitors.',
    questionCount: 3,
    questions: [
      {
        text: 'Why this firm specifically?',
        type: 'motivational',
      },
      {
        text: 'Why this firm and not competitors?',
        type: 'motivational',
      },
      {
        text: 'Why this firm? Why this location?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'consulting-realtime-3',
    category: 'consulting',
    mode: 'real-time',
    title: 'Quick Background Check',
    description: 'Introduce yourself concisely and walk through your resume.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about yourself in 1-2 minutes.',
        type: 'general',
      },
      {
        text: 'Walk me through your resume.',
        type: 'general',
      },
      {
        text: 'Give a brief introduction about yourself and why you want to join our firm.',
        type: 'general',
      },
    ],
  },
  {
    id: 'consulting-realtime-4',
    category: 'consulting',
    mode: 'real-time',
    title: 'Basic Fit Assessment',
    description: 'Answer basic fit questions about salary, questions for the interviewer, and day-to-day work.',
    questionCount: 3,
    questions: [
      {
        text: 'What are your salary expectations?',
        type: 'general',
      },
      {
        text: 'What questions do you have for me about the firm or role?',
        type: 'general',
      },
      {
        text: 'What do you know about the day-to-day work of a consultant?',
        type: 'general',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'consulting-realtime-5',
    category: 'consulting',
    mode: 'real-time',
    title: 'Motivational Deep Dive',
    description: 'Explore your career aspirations and motivation for strategy consulting.',
    questionCount: 5,
    questions: [
      {
        text: 'Why do you want to pursue a career in consulting?',
        type: 'motivational',
      },
      {
        text: 'What attracts you to strategy consulting versus other types of consulting?',
        type: 'motivational',
      },
      {
        text: 'How did you discover you wanted to pursue consulting?',
        type: 'motivational',
      },
      {
        text: 'What do you hope to learn in your first year as a consultant?',
        type: 'motivational',
      },
      {
        text: 'Where do you see yourself in 5 years?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'consulting-realtime-6',
    category: 'consulting',
    mode: 'real-time',
    title: 'Resume & Background',
    description: 'Discuss your educational and professional background choices.',
    questionCount: 5,
    questions: [
      {
        text: 'Why did you decide to study your major/minor?',
        type: 'general',
      },
      {
        text: 'Explain the thinking process that went into making a key decision on your CV.',
        type: 'general',
      },
      {
        text: 'How was your boss at your previous role? What did you like and dislike?',
        type: 'general',
      },
      {
        text: 'Why do you not want to continue to work for your current employer?',
        type: 'general',
      },
      {
        text: 'What skills did you develop in your previous experience that are relevant to consulting?',
        type: 'general',
      },
    ],
  },
  {
    id: 'consulting-realtime-7',
    category: 'consulting',
    mode: 'real-time',
    title: 'Personality & Working Style',
    description: 'Discuss your working preferences, strengths, weaknesses, and stress management.',
    questionCount: 5,
    questions: [
      {
        text: 'Do you rather work in a team or independently?',
        type: 'general',
      },
      {
        text: 'How do you define and evaluate successful work?',
        type: 'general',
      },
      {
        text: 'What is your biggest weakness?',
        type: 'general',
      },
      {
        text: 'How do you handle stress and tight deadlines?',
        type: 'situational',
      },
      {
        text: 'What books or films have you enjoyed recently and why?',
        type: 'general',
      },
    ],
  },
  {
    id: 'consulting-realtime-8',
    category: 'consulting',
    mode: 'real-time',
    title: 'Industry Knowledge',
    description: 'Demonstrate awareness of consulting industry trends and business news.',
    questionCount: 5,
    questions: [
      {
        text: 'What trends are you seeing in the consulting industry?',
        type: 'general',
      },
      {
        text: 'What business news have you been following recently?',
        type: 'general',
      },
      {
        text: 'What industry do you find most interesting and why?',
        type: 'general',
      },
      {
        text: 'What makes a good consultant in your opinion?',
        type: 'general',
      },
      {
        text: 'How do you stay current with business and industry developments?',
        type: 'general',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'consulting-realtime-9',
    category: 'consulting',
    mode: 'real-time',
    title: 'Complete Fit Interview',
    description: 'Comprehensive fit assessment covering background, strengths, and unique qualities.',
    questionCount: 7,
    questions: [
      {
        text: "Tell me something about your background that's not on your resume.",
        type: 'general',
      },
      {
        text: 'Why should we hire you over other candidates?',
        type: 'motivational',
      },
      {
        text: 'What did your boss or colleagues criticize about you?',
        type: 'general',
      },
      {
        text: "Have you convinced a team to work on a project they didn't like? How?",
        type: 'situational',
      },
      {
        text: 'What was your biggest accomplishment in your last role?',
        type: 'behavioral',
      },
      {
        text: 'What would your references say about you?',
        type: 'general',
      },
      {
        text: "Is there anything else you'd like us to know about you?",
        type: 'general',
      },
    ],
  },
  {
    id: 'consulting-realtime-10',
    category: 'consulting',
    mode: 'real-time',
    title: 'Team & Collaboration Basics',
    description: 'Demonstrate teamwork abilities, communication style, and collaboration skills.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time that demonstrates you work well in a team environment.',
        type: 'behavioral',
      },
      {
        text: 'How do you handle disagreements with team members?',
        type: 'situational',
      },
      {
        text: 'What role do you typically take in group settings?',
        type: 'general',
      },
      {
        text: 'How do you prioritize when you have multiple deadlines?',
        type: 'situational',
      },
      {
        text: 'Describe your communication style.',
        type: 'general',
      },
      {
        text: 'How do you give constructive feedback to colleagues?',
        type: 'situational',
      },
      {
        text: 'What makes an effective team in your experience?',
        type: 'general',
      },
    ],
  },
  {
    id: 'consulting-realtime-11',
    category: 'consulting',
    mode: 'real-time',
    title: 'Client Readiness',
    description: 'Handle client scenarios including uncooperative stakeholders and presenting to executives.',
    questionCount: 7,
    questions: [
      {
        text: 'As a consultant, how would you deal with an uncooperative client to get the data you need?',
        type: 'situational',
      },
      {
        text: 'What would you do if a client disagreed with your recommendation?',
        type: 'situational',
      },
      {
        text: "How would you handle a situation where you don't know the answer to a client's question?",
        type: 'situational',
      },
      {
        text: 'What qualities are important when presenting to C-level executives?',
        type: 'general',
      },
      {
        text: 'How would you build trust with a new client?',
        type: 'situational',
      },
      {
        text: 'What would you do if you realized your analysis contained an error after presenting to the client?',
        type: 'situational',
      },
      {
        text: 'How do you explain complex findings to non-technical stakeholders?',
        type: 'situational',
      },
    ],
  },
  {
    id: 'consulting-realtime-12',
    category: 'consulting',
    mode: 'real-time',
    title: 'Quick Thinking & Values',
    description: 'Answer creative and values-based questions that test quick thinking.',
    questionCount: 7,
    questions: [
      {
        text: 'How would you rate me as your interviewer?',
        type: 'general',
      },
      {
        text: 'If aliens came down to earth, what are three things you would give them?',
        type: 'general',
      },
      {
        text: 'Do you fear anything?',
        type: 'general',
      },
      {
        text: 'What is the worst thing that you have ever gotten away with?',
        type: 'general',
      },
      {
        text: 'Tell me about a time when you went above and beyond for someone.',
        type: 'behavioral',
      },
      {
        text: 'What motivates you to do your best work?',
        type: 'motivational',
      },
      {
        text: 'What questions do you have for me about life at this firm?',
        type: 'general',
      },
    ],
  },

  // ============================================================================
  // FINANCE - PREP TIME SCENARIOS (finance-prep-1 to finance-prep-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'finance-prep-1',
    category: 'finance',
    mode: 'prep-time',
    title: 'DCF Mastery',
    description: 'Master DCF modeling including terminal value, discount rates, and special situations.',
    questionCount: 3,
    questions: [
      {
        text: "Walk me through a complete DCF model from start to finish, including how you'd handle terminal value and select an appropriate discount rate.",
        type: 'technical',
      },
      {
        text: 'When would you NOT use a DCF to value a company? Give specific examples and explain your reasoning.',
        type: 'technical',
      },
      {
        text: 'How would a DCF change for a company in the biotechnology space with no current revenues?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-2',
    category: 'finance',
    mode: 'prep-time',
    title: 'Comparable Company Analysis',
    description: 'Compare companies with different capital structures and analyze valuation discrepancies.',
    questionCount: 3,
    questions: [
      {
        text: 'If you have two companies with nearly identical operations, but one is financed with 100% debt and the other with 100% equity, how would you compare them?',
        type: 'technical',
      },
      {
        text: 'Why might two companies in the same industry with similar financial profiles trade at different EV/EBITDA multiples?',
        type: 'technical',
      },
      {
        text: "How would you value a private company if you can't look at comparable companies and you can't use DCF?",
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-3',
    category: 'finance',
    mode: 'prep-time',
    title: 'Precedent Transactions',
    description: 'Select and adjust precedent transactions for M&A analysis.',
    questionCount: 3,
    questions: [
      {
        text: "Walk me through how you would select precedent transactions for a tech company M&A deal and what adjustments you'd make.",
        type: 'technical',
      },
      {
        text: 'Why do precedent transactions typically give a higher valuation than comparable company analysis?',
        type: 'technical',
      },
      {
        text: 'How would you adjust precedent transaction multiples for a deal that occurred during different market conditions?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-4',
    category: 'finance',
    mode: 'prep-time',
    title: 'Valuation Triangulation',
    description: 'Reconcile different valuation methodologies and present final recommendations.',
    questionCount: 3,
    questions: [
      {
        text: 'You get three different valuations from your DCF, comps, and precedents. How do you reconcile them to present a final valuation range to the client?',
        type: 'technical',
      },
      {
        text: 'When should you weight one valuation methodology more heavily than others? Walk me through your decision process.',
        type: 'technical',
      },
      {
        text: 'How does the choice of valuation methodology change for a distressed company versus a high-growth startup?',
        type: 'technical',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'finance-prep-5',
    category: 'finance',
    mode: 'prep-time',
    title: 'LBO Fundamentals',
    description: 'Understand leveraged buyout mechanics, target characteristics, and return drivers.',
    questionCount: 5,
    questions: [
      {
        text: 'Walk me through a leveraged buyout model from beginning to end.',
        type: 'technical',
      },
      {
        text: 'What are the key characteristics of a good LBO target? Walk me through your investment thesis framework.',
        type: 'technical',
      },
      {
        text: 'How does leverage impact returns in an LBO? Walk me through the math with a specific example.',
        type: 'technical',
      },
      {
        text: 'What are the primary ways a private equity firm can increase returns in an LBO?',
        type: 'technical',
      },
      {
        text: "If a company has EBITDA of $50M and you're using 8x leverage, walk me through how you'd structure the debt and calculate the equity check.",
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-6',
    category: 'finance',
    mode: 'prep-time',
    title: 'Paper LBO Exercise',
    description: 'Calculate IRR, structure sources and uses, and analyze equity returns.',
    questionCount: 5,
    questions: [
      {
        text: 'Given EBITDA of $100M, EV/EBITDA entry multiple of 10x, 5x debt/EBITDA, 5% annual debt paydown, and 5-year hold, calculate the IRR.',
        type: 'technical',
      },
      {
        text: 'Walk me through the sources and uses of funds for a $500M transaction with 60% debt financing.',
        type: 'technical',
      },
      {
        text: 'If your investment increased 20% and you now have $60, how much did you start with?',
        type: 'technical',
      },
      {
        text: 'EBITDA $50M, EV/EBITDA 12x, leverage 8x. If you were the debt investor, how many warrants would you need for a 1.5x MOIC?',
        type: 'technical',
      },
      {
        text: "Walk me through how you'd calculate the equity returns if a company doubles its EBITDA and exits at the same multiple.",
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-7',
    category: 'finance',
    mode: 'prep-time',
    title: 'M&A Technical Analysis',
    description: 'Analyze accretion/dilution, revenue synergies, and strategic vs. financial buyer dynamics.',
    questionCount: 5,
    questions: [
      {
        text: 'Walk me through the process of determining whether an acquisition is accretive or dilutive to EPS.',
        type: 'technical',
      },
      {
        text: 'Company A ($50M revenue) and Company B ($50M revenue) merge and have combined revenue of $150M. How is this possible without synergies?',
        type: 'technical',
      },
      {
        text: 'How does the consideration mix (cash vs. stock) impact accretion/dilution in an M&A deal?',
        type: 'technical',
      },
      {
        text: 'Walk me through the impact of a $100M acquisition on the three financial statements assuming 50% cash/50% stock consideration.',
        type: 'technical',
      },
      {
        text: 'What factors determine whether a strategic buyer can pay more than a financial buyer for the same target?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-8',
    category: 'finance',
    mode: 'prep-time',
    title: 'Complex Deal Scenarios',
    description: 'Handle hostile takeovers, spin-offs, and sell-side vs. buy-side advisory.',
    questionCount: 5,
    questions: [
      {
        text: 'You\'re advising a client on a hostile takeover defense. What strategies would you recommend and why?',
        type: 'technical',
      },
      {
        text: 'Walk me through a recent M&A transaction that interested you. What was the strategic rationale and what did you think of the valuation?',
        type: 'technical',
      },
      {
        text: 'How would you structure a spin-off transaction and what are the key considerations for shareholders?',
        type: 'technical',
      },
      {
        text: 'Describe the key differences between a sell-side and buy-side M&A process from an advisory perspective.',
        type: 'technical',
      },
      {
        text: 'Walk me through a deal you worked on in detail. What was your specific role and what did you learn?',
        type: 'technical',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'finance-prep-9',
    category: 'finance',
    mode: 'prep-time',
    title: 'Three Statement Linkages',
    description: 'Master the connections between income statement, balance sheet, and cash flow statement.',
    questionCount: 7,
    questions: [
      {
        text: 'Walk me through the three financial statements and explain exactly how they connect.',
        type: 'technical',
      },
      {
        text: 'A company buys a $300 machine with 50% debt at 10% interest, 10-year useful life, 20% tax rate. Walk me through all three statements after Year 1.',
        type: 'technical',
      },
      {
        text: 'How does a $10 increase in depreciation flow through all three financial statements? Assume 40% tax rate.',
        type: 'technical',
      },
      {
        text: 'Walk me through the impact of a $100 inventory write-down on all three financial statements.',
        type: 'technical',
      },
      {
        text: 'If accounts receivable increases by $50M year-over-year, what does that tell you about the business and how does it affect cash flow?',
        type: 'technical',
      },
      {
        text: 'What is the difference between free cash flow to firm (FCFF) and free cash flow to equity (FCFE)? When would you use each?',
        type: 'technical',
      },
      {
        text: 'How do you get from EBITDA to unlevered free cash flow? Walk me through each adjustment.',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-10',
    category: 'finance',
    mode: 'prep-time',
    title: 'Advanced Accounting',
    description: 'Handle operating vs. financial leverage, inventory accounting, and goodwill impairment.',
    questionCount: 7,
    questions: [
      {
        text: "How does operating leverage differ from financial leverage, and how would each impact a company's sensitivity to revenue changes?",
        type: 'technical',
      },
      {
        text: 'What is the impact of LIFO vs. FIFO accounting on the financial statements during periods of rising inventory costs?',
        type: 'technical',
      },
      {
        text: 'Explain goodwill impairment and walk me through how it flows through the three statements.',
        type: 'technical',
      },
      {
        text: 'How would a capital lease versus an operating lease impact the balance sheet and key credit ratios?',
        type: 'technical',
      },
      {
        text: 'Walk me through deferred revenue recognition and its impact on working capital.',
        type: 'technical',
      },
      {
        text: 'What adjustments would you make to EBITDA when normalizing for one-time items in a valuation?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-11',
    category: 'finance',
    mode: 'prep-time',
    title: 'Enterprise Value & Equity Value',
    description: 'Master the bridge between enterprise value and equity value including edge cases.',
    questionCount: 7,
    questions: [
      {
        text: 'What is the difference between enterprise value and equity value? Walk me through the bridge between them.',
        type: 'technical',
      },
      {
        text: 'Can enterprise value ever be negative? Can equity value ever be negative? Explain with examples.',
        type: 'technical',
      },
      {
        text: 'When calculating enterprise value, why do you add preferred stock and minority interest?',
        type: 'technical',
      },
      {
        text: 'How do convertible bonds affect the calculation of enterprise value and diluted shares outstanding?',
        type: 'technical',
      },
      {
        text: "Why can't you use Equity Value/EBITDA as a valuation multiple?",
        type: 'technical',
      },
      {
        text: 'If a company has negative net debt, what does that imply and how does it affect your valuation analysis?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-prep-12',
    category: 'finance',
    mode: 'prep-time',
    title: 'Situational Financial Analysis',
    description: 'Value banks, analyze credit risk, model SaaS revenue, and handle circular references.',
    questionCount: 7,
    questions: [
      {
        text: 'How would you value a bank differently from a regular industrial company?',
        type: 'technical',
      },
      {
        text: "What key metrics would you look at when analyzing a company's credit risk?",
        type: 'technical',
      },
      {
        text: "How would rising interest rates impact a company's WACC and consequently its DCF valuation?",
        type: 'technical',
      },
      {
        text: "Walk me through how you would calculate and interpret a company's working capital requirements.",
        type: 'technical',
      },
      {
        text: 'What is a circular reference in financial modeling and how do you handle it?',
        type: 'technical',
      },
      {
        text: "How does a dividend recapitalization work and what are the implications for the PE sponsor's returns?",
        type: 'technical',
      },
      {
        text: 'If you only had access to either the income statement or cash flow statement, which would you choose and why?',
        type: 'technical',
      },
    ],
  },

  // ============================================================================
  // FINANCE - REAL-TIME SCENARIOS (finance-realtime-1 to finance-realtime-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'finance-realtime-1',
    category: 'finance',
    mode: 'real-time',
    title: 'Why Banking',
    description: 'Articulate your motivation for investment banking and specific interest areas.',
    questionCount: 3,
    questions: [
      {
        text: 'Why investment banking?',
        type: 'motivational',
      },
      {
        text: 'Why this firm specifically over other bulge bracket banks?',
        type: 'motivational',
      },
      {
        text: 'What attracts you to M&A advisory versus capital markets?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'finance-realtime-2',
    category: 'finance',
    mode: 'real-time',
    title: 'Why This Firm',
    description: 'Explain why you chose this specific bank and demonstrate knowledge of their strategy.',
    questionCount: 3,
    questions: [
      {
        text: 'Why this firm over other investment banks?',
        type: 'motivational',
      },
      {
        text: 'Why this bank and why this specific division?',
        type: 'motivational',
      },
      {
        text: "What do you know about this firm's investment strategy across its different divisions?",
        type: 'motivational',
      },
    ],
  },
  {
    id: 'finance-realtime-3',
    category: 'finance',
    mode: 'real-time',
    title: 'Career Goals',
    description: 'Discuss your short and long-term career aspirations in finance.',
    questionCount: 3,
    questions: [
      {
        text: 'Where do you see yourself in five years?',
        type: 'motivational',
      },
      {
        text: "What's your career plan after investment banking?",
        type: 'motivational',
      },
      {
        text: 'Are you interested in private equity after banking, and if so, why?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'finance-realtime-4',
    category: 'finance',
    mode: 'real-time',
    title: 'Personal Fit',
    description: 'Articulate what makes you stand out and how colleagues perceive you.',
    questionCount: 3,
    questions: [
      {
        text: 'Why should we hire you over other candidates?',
        type: 'motivational',
      },
      {
        text: 'What unique perspective would you bring to our team?',
        type: 'motivational',
      },
      {
        text: 'What would your co-workers say about working with you?',
        type: 'motivational',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'finance-realtime-5',
    category: 'finance',
    mode: 'real-time',
    title: 'Core Definitions',
    description: 'Demonstrate understanding of fundamental finance concepts.',
    questionCount: 5,
    questions: [
      {
        text: 'What is WACC and what are its components?',
        type: 'technical',
      },
      {
        text: 'Define enterprise value.',
        type: 'technical',
      },
      {
        text: 'What is EBITDA and why is it important?',
        type: 'technical',
      },
      {
        text: 'What are the three main valuation methodologies?',
        type: 'technical',
      },
      {
        text: 'What is the difference between a credit and a debit?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-realtime-6',
    category: 'finance',
    mode: 'real-time',
    title: 'Financial Ratios',
    description: 'Explain key financial ratios and their interpretations.',
    questionCount: 5,
    questions: [
      {
        text: 'What is a P/E ratio and what does it tell you?',
        type: 'technical',
      },
      {
        text: "How do you calculate a company's beta?",
        type: 'technical',
      },
      {
        text: 'What is the current ratio and what does it indicate?',
        type: 'technical',
      },
      {
        text: 'Define operating margin versus net margin.',
        type: 'technical',
      },
      {
        text: 'What is the debt-to-equity ratio?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-realtime-7',
    category: 'finance',
    mode: 'real-time',
    title: 'Deal Terms',
    description: 'Explain basic deal structures and corporate actions.',
    questionCount: 5,
    questions: [
      {
        text: 'What is an IPO?',
        type: 'technical',
      },
      {
        text: 'What is a leveraged buyout in simple terms?',
        type: 'technical',
      },
      {
        text: 'What is a stock split and why would a company do it?',
        type: 'technical',
      },
      {
        text: 'What is the difference between a stock deal and a cash deal in M&A?',
        type: 'technical',
      },
      {
        text: 'What is a control premium?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'finance-realtime-8',
    category: 'finance',
    mode: 'real-time',
    title: 'Market Mechanics',
    description: 'Demonstrate understanding of market fundamentals and macroeconomics.',
    questionCount: 5,
    questions: [
      {
        text: 'What is the risk-free rate?',
        type: 'technical',
      },
      {
        text: 'What is the equity risk premium?',
        type: 'technical',
      },
      {
        text: 'How does inflation affect interest rates?',
        type: 'technical',
      },
      {
        text: "What is the Federal Reserve's role in the economy?",
        type: 'technical',
      },
      {
        text: 'What is quantitative easing?',
        type: 'technical',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'finance-realtime-9',
    category: 'finance',
    mode: 'real-time',
    title: 'Resume Walk-Through',
    description: 'Walk through your background and highlight relevant experiences.',
    questionCount: 7,
    questions: [
      {
        text: 'Walk me through your resume.',
        type: 'general',
      },
      {
        text: 'Tell me about yourself.',
        type: 'general',
      },
      {
        text: "What's your most significant professional achievement?",
        type: 'behavioral',
      },
      {
        text: 'Tell me about your previous internship experience and what you learned.',
        type: 'behavioral',
      },
      {
        text: 'What classes have you taken that prepared you for investment banking?',
        type: 'general',
      },
      {
        text: 'What was your favorite project during your internship and why?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time you led a team successfully.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'finance-realtime-10',
    category: 'finance',
    mode: 'real-time',
    title: 'Strengths & Weaknesses',
    description: 'Articulate your strengths, weaknesses, and self-awareness.',
    questionCount: 7,
    questions: [
      {
        text: 'What are your greatest strengths?',
        type: 'behavioral',
      },
      {
        text: 'What is your biggest weakness?',
        type: 'behavioral',
      },
      {
        text: 'What would your previous manager say about you?',
        type: 'behavioral',
      },
      {
        text: 'What quality would you choose if asked to rank against 30 peers?',
        type: 'behavioral',
      },
      {
        text: 'Are you more risk-averse or risk-seeking? Give examples.',
        type: 'behavioral',
      },
      {
        text: 'How do you handle constructive criticism?',
        type: 'behavioral',
      },
      {
        text: 'What motivates you professionally?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'finance-realtime-11',
    category: 'finance',
    mode: 'real-time',
    title: 'Teamwork & Challenges',
    description: 'Demonstrate teamwork abilities and problem-solving under pressure.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time you worked with a difficult teammate.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time you had to balance competing priorities.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you overcame a significant challenge.',
        type: 'behavioral',
      },
      {
        text: 'Give an example of when you had to make a quick decision without all the information.',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you had a positive impact on a project.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you handled conflict in a group setting.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you had to work under a tight deadline.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'finance-realtime-12',
    category: 'finance',
    mode: 'real-time',
    title: 'Market Awareness & Current Events',
    description: 'Demonstrate awareness of markets, deals, and economic trends.',
    questionCount: 7,
    questions: [
      {
        text: "What's happening in the markets right now?",
        type: 'situational',
      },
      {
        text: 'Tell me about a recent news story that interested you and why.',
        type: 'situational',
      },
      {
        text: 'What deal in the news has interested you recently?',
        type: 'situational',
      },
      {
        text: 'Where do you think the S&P 500 will be in 12 months?',
        type: 'situational',
      },
      {
        text: 'If you had $100 million to invest, where would you put it and why?',
        type: 'situational',
      },
      {
        text: 'What major technological trends do you expect in finance over the next year?',
        type: 'situational',
      },
      {
        text: 'What is the biggest challenge facing the financial industry in the next 5 years?',
        type: 'situational',
      },
    ],
  },

  // ============================================================================
  // TECHNOLOGY - PREP TIME SCENARIOS (technical-prep-1 to technical-prep-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'technical-prep-1',
    category: 'technical',
    mode: 'prep-time',
    title: 'System Design Fundamentals',
    description: 'Design scalable systems including photo-sharing, caching, and URL shortening.',
    questionCount: 3,
    questions: [
      {
        text: 'Design a photo-sharing application - how would you architect it to scale to millions of users?',
        type: 'technical',
      },
      {
        text: 'How would you design a distributed cache system that handles millions of requests per second?',
        type: 'technical',
      },
      {
        text: 'Design a URL shortening service. Walk through your high-level architecture and discuss trade-offs.',
        type: 'technical',
      },
    ],
  },
  {
    id: 'technical-prep-2',
    category: 'technical',
    mode: 'prep-time',
    title: 'Ownership & Deliver Results',
    description: 'Demonstrate ownership mentality and ability to deliver results under pressure.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time when you made an important business decision without consulting your manager. What was the outcome?',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you took on work outside of your comfort area and how you ensured you delivered results.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you had to deliver results in the face of significant challenges. How did you approach it?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'technical-prep-3',
    category: 'technical',
    mode: 'prep-time',
    title: 'Product Sense - Design',
    description: 'Design product features for social platforms and consumer applications.',
    questionCount: 3,
    questions: [
      {
        text: 'How would you design a new feature for online groups to increase engagement among community members?',
        type: 'situational',
      },
      {
        text: "You're a PM at a social media company. Design a product for gardening enthusiasts. Walk me through your approach.",
        type: 'situational',
      },
      {
        text: 'Design a better way to find roommates in a new city. Who are your users and what are their pain points?',
        type: 'situational',
      },
    ],
  },
  {
    id: 'technical-prep-4',
    category: 'technical',
    mode: 'prep-time',
    title: 'Technical Architecture - Scale',
    description: 'Design systems to handle massive scale including e-commerce and gaming.',
    questionCount: 3,
    questions: [
      {
        text: 'How would you design an e-commerce platform so it can handle 10x more traffic than today?',
        type: 'technical',
      },
      {
        text: 'Design a real-time ranking system for a multiplayer game. How do you handle concurrent updates?',
        type: 'technical',
      },
      {
        text: 'How would you build the software behind a package pickup location with lockers?',
        type: 'technical',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'technical-prep-5',
    category: 'technical',
    mode: 'prep-time',
    title: 'Customer Obsession & Dive Deep',
    description: 'Demonstrate customer focus, ownership, and ability to influence peers.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time when you strongly disagreed with your manager on something you considered very important to the business. What did you do?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you had to work with a difficult customer. What was the situation and how did you handle it?',
        type: 'behavioral',
      },
      {
        text: 'Give me two examples of when you did more than what was required in any job experience. How did you take ownership?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you needed to influence a peer who had a differing opinion about a shared goal. How did you earn their trust?',
        type: 'behavioral',
      },
      {
        text: "Tell me about a time when you didn't meet customer's needs. What happened and what did you learn?",
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'technical-prep-6',
    category: 'technical',
    mode: 'prep-time',
    title: 'System Design - Data & Infrastructure',
    description: 'Design messaging systems, file storage, CDNs, and notification systems.',
    questionCount: 5,
    questions: [
      {
        text: 'Design a chat system that supports real-time messaging, group chats, and message persistence.',
        type: 'technical',
      },
      {
        text: 'How would you design a file storage and synchronization service that scales to millions of users?',
        type: 'technical',
      },
      {
        text: 'Design a content delivery network (CDN) for video streaming at scale. Discuss caching strategies and geographic distribution.',
        type: 'technical',
      },
      {
        text: 'Design a notification system that can handle sending millions of push notifications with different priority levels.',
        type: 'technical',
      },
      {
        text: 'How would you design a web crawler that can index billions of web pages? Discuss your approach to distributed crawling.',
        type: 'technical',
      },
    ],
  },
  {
    id: 'technical-prep-7',
    category: 'technical',
    mode: 'prep-time',
    title: 'Have Backbone & Think Big',
    description: 'Stand up for beliefs, commit to group decisions, and encourage calculated risks.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time where you disagreed with a coworker or manager because you believed the decision they wanted to make was wrong for the customer.',
        type: 'behavioral',
      },
      {
        text: 'Often, we must make decisions as a group. Give me an example of a time you committed to a group decision even though you disagreed.',
        type: 'behavioral',
      },
      {
        text: 'Give an example of a creative idea you had that proved really difficult to implement. What was your approach?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you encouraged a team member or organization to take a big risk. What was the outcome?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you were dissatisfied with the quality of something at work and went out of your way to improve it.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'technical-prep-8',
    category: 'technical',
    mode: 'prep-time',
    title: 'Product Sense - Strategy & Metrics',
    description: 'Diagnose product problems, define success metrics, and develop strategic direction.',
    questionCount: 5,
    questions: [
      {
        text: 'Social media feed engagement is down 20%. How would you diagnose the problem and what metrics would you look at?',
        type: 'situational',
      },
      {
        text: 'How would you measure the success of an online marketplace? What are the key metrics you would track?',
        type: 'situational',
      },
      {
        text: 'How would you improve a peer-to-peer payments product on a messaging platform? What would you prioritize and why?',
        type: 'situational',
      },
      {
        text: 'You notice that ad revenue has dropped 20% this quarter. Walk me through how you would investigate and address this.',
        type: 'situational',
      },
      {
        text: 'What should a major social media company do next? Discuss a new strategic direction for the company.',
        type: 'situational',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'technical-prep-9',
    category: 'technical',
    mode: 'prep-time',
    title: 'System Design - Full Stack Architecture',
    description: 'Design complex systems including ride-sharing, video streaming, and e-commerce.',
    questionCount: 7,
    questions: [
      {
        text: 'Design a ride-sharing service with real-time driver matching and ETA calculations.',
        type: 'technical',
      },
      {
        text: 'Design a video streaming platform. How would you handle video upload, transcoding, and delivery?',
        type: 'technical',
      },
      {
        text: 'Design a social media platform - including the news feed algorithm, real-time updates, and trending topics.',
        type: 'technical',
      },
      {
        text: 'Design a recommendation system that suggests personalized content to users.',
        type: 'technical',
      },
      {
        text: 'Design a booking system for a hotel or flight reservation platform. How do you handle concurrent bookings?',
        type: 'technical',
      },
      {
        text: 'Design a search autocomplete system. Discuss data structures and latency requirements.',
        type: 'technical',
      },
      {
        text: 'Design an e-commerce warehouse management system. How do you optimize for fulfillment speed?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'technical-prep-10',
    category: 'technical',
    mode: 'prep-time',
    title: 'Learn & Be Curious, Hire Best',
    description: 'Demonstrate continuous learning, raising the bar, and developing talent.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time when you raised the bar for your team. How did you improve standards?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about the best hire you ever made. What made them exceptional?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you received negative feedback. How did you respond?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about an experience you went through that changed your way of thinking. What did you learn?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when your curiosity helped you make a smarter decision.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you improved morale and productivity on your team. What actions did you take?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you mentored someone. What was your approach and what was the outcome?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'technical-prep-11',
    category: 'technical',
    mode: 'prep-time',
    title: 'Leadership & Conflict Resolution',
    description: 'Handle team conflicts, failed projects, and decisions with incomplete information.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time you had a conflict with a team member. How did you resolve it?',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you had to make an unpopular decision. How did you get buy-in?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you led a project that failed. What did you learn?',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time you motivated a colleague or team during a difficult period.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you had to deliver difficult feedback to a direct report or peer.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you influenced leadership to change course on an established project.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you had to make a decision with incomplete information. How did you proceed?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'technical-prep-12',
    category: 'technical',
    mode: 'prep-time',
    title: 'Frugality, Bias for Action, Invent & Simplify',
    description: 'Demonstrate resourcefulness, quick action, and innovative problem-solving.',
    questionCount: 7,
    questions: [
      {
        text: 'Give me an example of how you have helped save costs or eliminate waste within your role or organization.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a calculated risk that you have taken where speed was critical.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a complex problem you solved with a simple solution.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time where you were the first one to take action on something. Why did you step up?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a strategic decision you had to make without clear data or benchmarks.',
        type: 'behavioral',
      },
      {
        text: 'To try to meet the high expectations of our customers, we sometimes promise more than we can deliver. Tell me about a time when you overcommitted.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you pushed back on a deadline. What was your reasoning and what happened?',
        type: 'behavioral',
      },
    ],
  },

  // ============================================================================
  // TECHNOLOGY - REAL-TIME SCENARIOS (technical-realtime-1 to technical-realtime-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'technical-realtime-1',
    category: 'technical',
    mode: 'real-time',
    title: 'Career Motivation - Why This Company',
    description: 'Articulate your motivation for joining a specific tech company.',
    questionCount: 3,
    questions: [
      {
        text: 'Why do you want to work at this company?',
        type: 'motivational',
      },
      {
        text: 'What attracts you to our culture?',
        type: 'motivational',
      },
      {
        text: 'What excites you about our mission?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'technical-realtime-2',
    category: 'technical',
    mode: 'real-time',
    title: 'Tell Me About Yourself',
    description: 'Introduce yourself and highlight key accomplishments.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about yourself and walk me through your background.',
        type: 'general',
      },
      {
        text: "What's the greatest accomplishment of your career so far?",
        type: 'general',
      },
      {
        text: "Describe a project you're most proud of and why.",
        type: 'general',
      },
    ],
  },
  {
    id: 'technical-realtime-3',
    category: 'technical',
    mode: 'real-time',
    title: 'Role Fit - Quick Assessment',
    description: 'Explain why this specific role matches your career goals.',
    questionCount: 3,
    questions: [
      {
        text: 'Why this role specifically? What makes it a good fit for you?',
        type: 'motivational',
      },
      {
        text: 'What are you looking for in your next role?',
        type: 'motivational',
      },
      {
        text: 'Where do you see yourself in 5 years?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'technical-realtime-4',
    category: 'technical',
    mode: 'real-time',
    title: 'Quick Technical Concepts',
    description: 'Explain fundamental technical concepts clearly.',
    questionCount: 3,
    questions: [
      {
        text: 'Explain the difference between a process and a thread.',
        type: 'technical',
      },
      {
        text: 'What is the difference between SQL and NoSQL databases? When would you use each?',
        type: 'technical',
      },
      {
        text: 'What is a RESTful API and what makes it RESTful?',
        type: 'technical',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'technical-realtime-5',
    category: 'technical',
    mode: 'real-time',
    title: 'Strengths & Weaknesses',
    description: 'Articulate your strengths, weaknesses, and how you are perceived.',
    questionCount: 5,
    questions: [
      {
        text: 'What are your top three strengths?',
        type: 'general',
      },
      {
        text: 'What is your biggest weakness and how are you working to improve it?',
        type: 'general',
      },
      {
        text: 'What do you do better than most people?',
        type: 'general',
      },
      {
        text: 'What feedback have you received most consistently throughout your career?',
        type: 'general',
      },
      {
        text: 'How would your previous manager describe you?',
        type: 'general',
      },
    ],
  },
  {
    id: 'technical-realtime-6',
    category: 'technical',
    mode: 'real-time',
    title: 'Company Culture Fit',
    description: 'Demonstrate understanding of company culture and your fit.',
    questionCount: 5,
    questions: [
      {
        text: 'What do you know about our company culture and does it appeal to you?',
        type: 'motivational',
      },
      {
        text: "What's your favorite product from this company and why?",
        type: 'motivational',
      },
      {
        text: 'How do you stay current with technology trends and developments?',
        type: 'general',
      },
      {
        text: 'What type of work environment do you thrive in?',
        type: 'general',
      },
      {
        text: 'How do you handle feedback, both giving and receiving?',
        type: 'general',
      },
    ],
  },
  {
    id: 'technical-realtime-7',
    category: 'technical',
    mode: 'real-time',
    title: 'Quick Behavioral - Work Style',
    description: 'Describe your approach to work, learning, and problem-solving.',
    questionCount: 5,
    questions: [
      {
        text: 'How do you prioritize when you have multiple competing deadlines?',
        type: 'behavioral',
      },
      {
        text: 'Describe your ideal day at work.',
        type: 'general',
      },
      {
        text: 'How do you approach learning a new technology or skill?',
        type: 'behavioral',
      },
      {
        text: "What do you do when you're stuck on a difficult problem?",
        type: 'behavioral',
      },
      {
        text: 'How do you handle pressure and tight deadlines?',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'technical-realtime-8',
    category: 'technical',
    mode: 'real-time',
    title: 'Team Collaboration',
    description: 'Demonstrate your ability to work effectively with diverse teams.',
    questionCount: 5,
    questions: [
      {
        text: 'How do you work with difficult coworkers?',
        type: 'behavioral',
      },
      {
        text: 'What role do you typically take in a team project?',
        type: 'general',
      },
      {
        text: 'How do you ensure effective communication with remote team members?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time you helped a teammate who was struggling.',
        type: 'behavioral',
      },
      {
        text: 'How do you handle disagreements with your manager?',
        type: 'behavioral',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'technical-realtime-9',
    category: 'technical',
    mode: 'real-time',
    title: 'Career Journey & Goals',
    description: 'Walk through your career trajectory and future aspirations.',
    questionCount: 7,
    questions: [
      {
        text: 'Walk me through your resume. Why did you make the career transitions you made?',
        type: 'general',
      },
      {
        text: 'What made you leave your last job? / Why are you looking to leave your current role?',
        type: 'motivational',
      },
      {
        text: "What's the most important thing you've learned in your career so far?",
        type: 'general',
      },
      {
        text: 'If you could go back, what would you do differently in your career?',
        type: 'general',
      },
      {
        text: 'What are you hoping to learn in this role?',
        type: 'motivational',
      },
      {
        text: 'What kind of projects are you most excited to work on?',
        type: 'motivational',
      },
      {
        text: 'How does this role fit into your long-term career goals?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'technical-realtime-10',
    category: 'technical',
    mode: 'real-time',
    title: 'Quick Technical Fundamentals',
    description: 'Explain core technical concepts including Big O, data structures, and networking.',
    questionCount: 7,
    questions: [
      {
        text: 'Explain Big O notation and why it matters.',
        type: 'technical',
      },
      {
        text: 'What is a hash table and when would you use one?',
        type: 'technical',
      },
      {
        text: 'Explain the difference between HTTP and HTTPS.',
        type: 'technical',
      },
      {
        text: 'What is caching and how does it improve performance?',
        type: 'technical',
      },
      {
        text: 'What is the difference between horizontal and vertical scaling?',
        type: 'technical',
      },
      {
        text: 'Explain what an API is to someone non-technical.',
        type: 'technical',
      },
      {
        text: 'What is a load balancer and why is it important?',
        type: 'technical',
      },
    ],
  },
  {
    id: 'technical-realtime-11',
    category: 'technical',
    mode: 'real-time',
    title: 'Working Style & Self-Awareness',
    description: 'Demonstrate self-awareness about your work habits and preferences.',
    questionCount: 7,
    questions: [
      {
        text: 'What motivates you to do your best work?',
        type: 'motivational',
      },
      {
        text: 'How do you maintain work-life balance?',
        type: 'general',
      },
      {
        text: 'What frustrates you at work?',
        type: 'general',
      },
      {
        text: 'How do you handle ambiguity in your work?',
        type: 'behavioral',
      },
      {
        text: 'What type of tasks do you procrastinate on?',
        type: 'general',
      },
      {
        text: 'How do you stay organized and manage your time?',
        type: 'behavioral',
      },
      {
        text: 'What energizes you at work? What drains you?',
        type: 'general',
      },
    ],
  },
  {
    id: 'technical-realtime-12',
    category: 'technical',
    mode: 'real-time',
    title: 'Closing Questions & Wrap-Up',
    description: 'Handle end-of-interview questions about the role and your candidacy.',
    questionCount: 7,
    questions: [
      {
        text: 'Do you have any questions for me about the role or team?',
        type: 'general',
      },
      {
        text: "Is there anything about your background you'd like to clarify or highlight?",
        type: 'general',
      },
      {
        text: 'What concerns, if any, do you have about this role?',
        type: 'general',
      },
      {
        text: 'When would you be available to start if offered the position?',
        type: 'general',
      },
      {
        text: 'What are your salary expectations for this role?',
        type: 'general',
      },
      {
        text: "Is there anything else you'd like us to know about you?",
        type: 'general',
      },
      {
        text: 'What would make you decline an offer from us?',
        type: 'motivational',
      },
    ],
  },

  // ============================================================================
  // GENERAL - PREP TIME SCENARIOS (general-prep-1 to general-prep-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'general-prep-1',
    category: 'general',
    mode: 'prep-time',
    title: 'Leadership & Influence',
    description: 'Demonstrate leadership through stepping up, persuading others, and motivating teams.',
    questionCount: 3,
    questions: [
      {
        text: 'Describe a time when you had to step up and demonstrate leadership skills.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you had to persuade others to see things your way.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time when you motivated others to achieve a goal.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'general-prep-2',
    category: 'general',
    mode: 'prep-time',
    title: 'Conflict Resolution',
    description: 'Handle workplace conflicts and difficult decisions with different personalities.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time when you faced a conflict with a coworker. How did you handle it?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you had to work with someone whose personality was very different from yours.',
        type: 'behavioral',
      },
      {
        text: "Tell me about a difficult decision you had to make at work where you didn't know the right answer.",
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'general-prep-3',
    category: 'general',
    mode: 'prep-time',
    title: 'Failure & Learning',
    description: 'Discuss failures, mistakes, and the lessons learned from them.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time you failed. How did you deal with the situation?',
        type: 'behavioral',
      },
      {
        text: 'Describe a decision you made that was a failure. What happened and why?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you made a mistake and what you did to fix it.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'general-prep-4',
    category: 'general',
    mode: 'prep-time',
    title: 'Problem-Solving Under Pressure',
    description: 'Handle pressure, think on your feet, and recover from unexpected problems.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about a time you were under a lot of pressure at work. How did you get through it?',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time when you had to think on your feet.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time an unexpected problem derailed your planning. How did you recover?',
        type: 'behavioral',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'general-prep-5',
    category: 'general',
    mode: 'prep-time',
    title: 'Teamwork & Collaboration',
    description: 'Demonstrate teamwork through project execution, conflict resolution, and adapting to change.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time when you worked as part of a team to successfully execute a project.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time you faced a conflict on a team. How did you resolve it?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when your team or company was undergoing change. How did you adapt?',
        type: 'behavioral',
      },
      {
        text: "Tell me about a time you needed to get information from someone who wasn't very responsive. What did you do?",
        type: 'behavioral',
      },
      {
        text: 'Share an example of a time when you had to work closely with a team to achieve a common goal.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'general-prep-6',
    category: 'general',
    mode: 'prep-time',
    title: 'Achievement & Initiative',
    description: 'Share accomplishments, initiative-taking, and going above and beyond.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about your proudest professional accomplishment.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you saw a problem and took the initiative to correct it.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you went above and beyond expectations.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time you set a goal and were able to meet or achieve it.',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you turned a negative into a positive.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'general-prep-7',
    category: 'general',
    mode: 'prep-time',
    title: 'Customer & Stakeholder Relations',
    description: 'Make good impressions on clients and handle difficult customer situations.',
    questionCount: 5,
    questions: [
      {
        text: 'Describe a time when it was especially important to make a good impression on a client. How did you approach it?',
        type: 'behavioral',
      },
      {
        text: "Give me an example of a time when you didn't meet a client's expectation. What happened?",
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you had to interact with a difficult client or customer.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you made sure a customer was pleased with your service.',
        type: 'behavioral',
      },
      {
        text: 'How would you handle a customer who remains unsatisfied despite your best efforts?',
        type: 'situational',
      },
    ],
  },
  {
    id: 'general-prep-8',
    category: 'general',
    mode: 'prep-time',
    title: 'Decision-Making & Judgment',
    description: 'Make unpopular decisions, quick decisions, and use good judgment under pressure.',
    questionCount: 5,
    questions: [
      {
        text: 'Tell me about a time when you had to make an unpopular decision. How did you handle it?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you were forced to make a quick decision with limited information.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you had to be very strategic to meet all of your responsibilities under a tight deadline.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time when you used good judgment and logic in solving a problem.',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you felt you were right about something and everybody else was wrong.',
        type: 'behavioral',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'general-prep-9',
    category: 'general',
    mode: 'prep-time',
    title: 'Adaptability & Change Management',
    description: 'Adapt to new jobs, changing priorities, and different supervision styles.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about settling into your last job. What did you do to learn the ropes?',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when the priorities for a project you were working on suddenly changed.',
        type: 'behavioral',
      },
      {
        text: 'How would you handle it if your team resisted a new idea or policy you introduced?',
        type: 'situational',
      },
      {
        text: 'Tell me about a time you had to quickly adapt to a major change at work.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of when you had to pivot part of the way through a project.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you worked under either extremely close supervision or extremely loose supervision. How did you handle that?',
        type: 'behavioral',
      },
      {
        text: 'What would you do if you made a strong recommendation in a meeting, but your colleagues decided against it?',
        type: 'situational',
      },
    ],
  },
  {
    id: 'general-prep-10',
    category: 'general',
    mode: 'prep-time',
    title: 'Communication & Influence',
    description: 'Use written communication, persuade colleagues, and have difficult conversations.',
    questionCount: 7,
    questions: [
      {
        text: 'Tell me about a time when you had to rely on written communication to get your ideas across.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time when you were able to successfully persuade someone at work to see things your way.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when you were the resident technical expert. How did you make sure everyone understood you?',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time when you had to have a difficult conversation with a frustrated client or colleague.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a successful presentation you gave and why you think it was a hit.',
        type: 'behavioral',
      },
      {
        text: 'Describe a situation where you had to explain a complex process or task to another person.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when your communication skills improved a situation.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'general-prep-11',
    category: 'general',
    mode: 'prep-time',
    title: 'Time Management & Organization',
    description: 'Manage multiple responsibilities, long-term projects, and overwhelming workloads.',
    questionCount: 7,
    questions: [
      {
        text: 'Give me an example of a time you managed numerous responsibilities. How did you handle that?',
        type: 'behavioral',
      },
      {
        text: 'Describe a long-term project that you kept on track. How did you keep everything moving?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time your responsibilities got a little overwhelming. What did you do?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you set a goal for yourself. How did you ensure you would meet your objective?',
        type: 'behavioral',
      },
      {
        text: 'How do you accomplish tasks under a tight deadline? Give me an example.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time when you had to establish priorities for yourself.',
        type: 'behavioral',
      },
      {
        text: 'Describe a time when being organized helped you with a tight deadline.',
        type: 'behavioral',
      },
    ],
  },
  {
    id: 'general-prep-12',
    category: 'general',
    mode: 'prep-time',
    title: 'Ethics, Values & Integrity',
    description: 'Handle policy disagreements, difficult feedback, and ethical dilemmas.',
    questionCount: 7,
    questions: [
      {
        text: 'If your supervisor gives you a direct order that you know is against company policy, how would you handle the situation?',
        type: 'situational',
      },
      {
        text: 'Describe a time when you had to conform to a policy with which you did not agree.',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you had to fire or deliver difficult feedback to someone.',
        type: 'behavioral',
      },
      {
        text: 'Give me an example of a time when something you tried to accomplish failed. How did you handle it?',
        type: 'behavioral',
      },
      {
        text: 'Did you ever over-promise to a customer? How did you handle that situation?',
        type: 'behavioral',
      },
      {
        text: 'Tell me about a time you noticed an error that nobody else caught. What did you do?',
        type: 'behavioral',
      },
      {
        text: 'Describe a challenging work situation that you had to deal with. What were the primary concerns? How did you respond?',
        type: 'behavioral',
      },
    ],
  },

  // ============================================================================
  // GENERAL - REAL-TIME SCENARIOS (general-realtime-1 to general-realtime-12)
  // ============================================================================

  // 3-Question Scenarios (4 scenarios)
  {
    id: 'general-realtime-1',
    category: 'general',
    mode: 'real-time',
    title: 'Self-Introduction',
    description: 'Introduce yourself and highlight key resume points.',
    questionCount: 3,
    questions: [
      {
        text: 'Tell me about yourself.',
        type: 'general',
      },
      {
        text: 'Walk me through your resume.',
        type: 'general',
      },
      {
        text: "What's the most interesting thing on your resume?",
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-2',
    category: 'general',
    mode: 'real-time',
    title: 'Motivation for Role',
    description: 'Explain why you want this specific job at this company.',
    questionCount: 3,
    questions: [
      {
        text: 'Why do you want to work at this company?',
        type: 'motivational',
      },
      {
        text: 'What interests you about this position?',
        type: 'motivational',
      },
      {
        text: 'How did you hear about this job?',
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-3',
    category: 'general',
    mode: 'real-time',
    title: 'Personal Strengths',
    description: 'Articulate your greatest strengths and achievements.',
    questionCount: 3,
    questions: [
      {
        text: 'What are your greatest strengths?',
        type: 'general',
      },
      {
        text: 'What is your greatest professional achievement?',
        type: 'general',
      },
      {
        text: 'What makes you unique?',
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-4',
    category: 'general',
    mode: 'real-time',
    title: 'Career Goals',
    description: 'Discuss your short and long-term career aspirations.',
    questionCount: 3,
    questions: [
      {
        text: 'Where do you see yourself in five years?',
        type: 'motivational',
      },
      {
        text: 'What are you looking to accomplish in your career?',
        type: 'motivational',
      },
      {
        text: 'What are your career goals?',
        type: 'motivational',
      },
    ],
  },

  // 5-Question Scenarios (4 scenarios)
  {
    id: 'general-realtime-5',
    category: 'general',
    mode: 'real-time',
    title: 'Self-Assessment & Improvement',
    description: 'Discuss weaknesses, areas for improvement, and how you handle criticism.',
    questionCount: 5,
    questions: [
      {
        text: 'What do you consider to be your weaknesses?',
        type: 'general',
      },
      {
        text: "What are some areas where you're looking to improve?",
        type: 'general',
      },
      {
        text: 'What work habits would you like to change or develop?',
        type: 'general',
      },
      {
        text: 'How do you handle criticism?',
        type: 'general',
      },
      {
        text: 'What would your best friend/parents say about you?',
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-6',
    category: 'general',
    mode: 'real-time',
    title: 'Work Style & Preferences',
    description: 'Describe your work style, environment preferences, and stress management.',
    questionCount: 5,
    questions: [
      {
        text: 'How would you describe your work style?',
        type: 'general',
      },
      {
        text: 'Do you prefer working independently or as part of a team?',
        type: 'general',
      },
      {
        text: 'How do you handle stress and pressure?',
        type: 'general',
      },
      {
        text: 'What type of work environment do you prefer?',
        type: 'general',
      },
      {
        text: 'Describe your ideal manager or supervisor.',
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-7',
    category: 'general',
    mode: 'real-time',
    title: 'Value Proposition',
    description: 'Articulate why you should be hired and what value you bring.',
    questionCount: 5,
    questions: [
      {
        text: 'Why should we hire you?',
        type: 'motivational',
      },
      {
        text: 'What can you contribute to this company?',
        type: 'motivational',
      },
      {
        text: 'What value would you bring to our team?',
        type: 'motivational',
      },
      {
        text: 'What skills and experience make you qualified for this position?',
        type: 'general',
      },
      {
        text: 'How do your qualifications match this role?',
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-8',
    category: 'general',
    mode: 'real-time',
    title: 'Professional Background',
    description: 'Discuss your current/previous roles and career transitions.',
    questionCount: 5,
    questions: [
      {
        text: 'Why are you leaving your current job?',
        type: 'general',
      },
      {
        text: 'What do you like most about your current/previous position?',
        type: 'general',
      },
      {
        text: 'What do you like least about your current/previous position?',
        type: 'general',
      },
      {
        text: 'Tell me about your experience in a specific area relevant to this role.',
        type: 'general',
      },
      {
        text: 'How has your career prepared you for this role?',
        type: 'general',
      },
    ],
  },

  // 7-Question Scenarios (4 scenarios)
  {
    id: 'general-realtime-9',
    category: 'general',
    mode: 'real-time',
    title: 'Company & Role Interest',
    description: 'Demonstrate knowledge of the company and alignment with their mission.',
    questionCount: 7,
    questions: [
      {
        text: 'What do you know about our company?',
        type: 'general',
      },
      {
        text: "How do your personal values align with our company's core values?",
        type: 'motivational',
      },
      {
        text: "What is our company's mission and how does it resonate with you?",
        type: 'motivational',
      },
      {
        text: 'What gets you most excited about this opportunity?',
        type: 'motivational',
      },
      {
        text: 'Based on what you know about the role, what is the most exciting thing you believe you will get to do?',
        type: 'motivational',
      },
      {
        text: 'What attracted you to this industry?',
        type: 'motivational',
      },
      {
        text: 'How does this position fit into your long-term career plans?',
        type: 'motivational',
      },
    ],
  },
  {
    id: 'general-realtime-10',
    category: 'general',
    mode: 'real-time',
    title: 'Interpersonal Skills',
    description: 'Demonstrate ability to work with others and build relationships.',
    questionCount: 7,
    questions: [
      {
        text: 'How do you work with others?',
        type: 'general',
      },
      {
        text: 'How do you build relationships with colleagues?',
        type: 'general',
      },
      {
        text: 'How do you handle disagreements with coworkers?',
        type: 'general',
      },
      {
        text: 'Describe your favorite supervisor and your least favorite supervisor - and why.',
        type: 'general',
      },
      {
        text: 'How would your previous colleagues describe you?',
        type: 'general',
      },
      {
        text: 'How do you maintain good working relationships?',
        type: 'general',
      },
      {
        text: 'What role do you typically play in team settings?',
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-11',
    category: 'general',
    mode: 'real-time',
    title: 'Work Ethic & Reliability',
    description: 'Demonstrate prioritization, organization, and professional development.',
    questionCount: 7,
    questions: [
      {
        text: 'How do you prioritize your work?',
        type: 'general',
      },
      {
        text: 'How do you stay organized?',
        type: 'general',
      },
      {
        text: 'How do you handle multiple deadlines?',
        type: 'general',
      },
      {
        text: 'What motivates you to do your best work?',
        type: 'motivational',
      },
      {
        text: 'How do you stay current with industry trends?',
        type: 'general',
      },
      {
        text: 'What professional development activities do you pursue?',
        type: 'general',
      },
      {
        text: 'How do you measure success in your work?',
        type: 'general',
      },
    ],
  },
  {
    id: 'general-realtime-12',
    category: 'general',
    mode: 'real-time',
    title: 'Closing & Final Questions',
    description: 'Handle end-of-interview questions about logistics and next steps.',
    questionCount: 7,
    questions: [
      {
        text: 'Do you have any questions for me?',
        type: 'general',
      },
      {
        text: "Is there anything else you'd like us to know about you?",
        type: 'general',
      },
      {
        text: 'What is your salary expectation?',
        type: 'general',
      },
      {
        text: 'When would you be available to start?',
        type: 'general',
      },
      {
        text: 'Are you interviewing with other companies?',
        type: 'general',
      },
      {
        text: 'What other positions are you considering?',
        type: 'general',
      },
      {
        text: 'Is there any other information I can provide you with?',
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
 * Get scenarios by category and mode
 */
export function getScenariosByCategoryAndMode(
  category: InterviewCategory,
  mode: ScenarioMode
): InterviewScenario[] {
  return INTERVIEW_SCENARIOS.filter(
    scenario => scenario.category === category && scenario.mode === mode
  );
}

/**
 * Get scenario counts by mode for a specific category
 */
export function getScenarioCountsByMode(category: InterviewCategory): {
  prepTime: number;
  realTime: number;
} {
  const scenarios = INTERVIEW_SCENARIOS.filter(s => s.category === category);
  return {
    prepTime: scenarios.filter(s => s.mode === 'prep-time').length,
    realTime: scenarios.filter(s => s.mode === 'real-time').length,
  };
}

/**
 * Get a scenario by its ID
 */
export function getScenarioById(id: string): InterviewScenario | undefined {
  return INTERVIEW_SCENARIOS.find(scenario => scenario.id === id);
}

/**
 * Get scenarios by question count, optionally filtered by category and mode
 */
export function getScenariosByQuestionCount(
  count: 3 | 5 | 7,
  category?: InterviewCategory,
  mode?: ScenarioMode
): InterviewScenario[] {
  return INTERVIEW_SCENARIOS.filter(scenario => {
    const matchesCount = scenario.questionCount === count;
    const matchesCategory = category ? scenario.category === category : true;
    const matchesMode = mode ? scenario.mode === mode : true;
    return matchesCount && matchesCategory && matchesMode;
  });
}

/**
 * Search scenarios by query string (matches against title, description, and question text)
 * Optionally filter by category and mode
 */
export function searchScenarios(
  query: string,
  category?: InterviewCategory,
  mode?: ScenarioMode
): InterviewScenario[] {
  const normalizedQuery = query.toLowerCase().trim();

  return INTERVIEW_SCENARIOS.filter(scenario => {
    // Filter by category first if specified
    if (category && scenario.category !== category) {
      return false;
    }

    // Filter by mode if specified
    if (mode && scenario.mode !== mode) {
      return false;
    }

    // If no query, return all matching scenarios
    if (!normalizedQuery) {
      return true;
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
