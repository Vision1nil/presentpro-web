export type ResourceType = 'article' | 'video' | 'guide' | 'tool';

export interface Resource {
  title: string;
  url: string;
  type: ResourceType;
  description: string;
}

export interface ResourceCategory {
  name: string;
  resources: Resource[];
}

export const decaResources: ResourceCategory[] = [
  {
    name: 'Roleplay & Case Study Techniques',
    resources: [
      {
        title: 'DECA Direct Magazine',
        url: 'https://www.deca.org/decadirect/',
        type: 'article',
        description: 'Official DECA publication with competition tips and member success stories.',
      },
      {
        title: 'DECA Official YouTube Channel',
        url: 'https://www.youtube.com/@DECAInc',
        type: 'video',
        description: 'Sample roleplay videos and competition walkthroughs from past events.',
      },
      {
        title: 'Performance Indicators Guide',
        url: 'https://www.deca.org/high-school-programs/high-school-competitive-events/',
        type: 'guide',
        description: 'Official list of performance indicators by event cluster.',
      },
      {
        title: 'Case Study Analysis Framework',
        url: 'https://www.mindtools.com/ahx7130/case-study-analysis',
        type: 'article',
        description: 'Structured approach to analyzing business case studies effectively.',
      },
    ],
  },
  {
    name: 'Business Concepts & Math',
    resources: [
      {
        title: 'Khan Academy: Finance & Economics',
        url: 'https://www.khanacademy.org/economics-finance-domain',
        type: 'tool',
        description: 'Free lessons on microeconomics, macroeconomics, and financial literacy.',
      },
      {
        title: 'Business Math Fundamentals',
        url: 'https://www.khanacademy.org/math/arithmetic-home/arith-review-decimals/modal/v/percent-word-problems-intro',
        type: 'video',
        description: 'Percentages, markups, and profit calculations for business scenarios.',
      },
      {
        title: 'Marketing Principles Overview',
        url: 'https://www.coursera.org/learn/marketing-fundamentals',
        type: 'guide',
        description: 'Introduction to the 4 Ps, market segmentation, and consumer behavior.',
      },
      {
        title: 'Financial Statements Explained',
        url: 'https://www.investopedia.com/terms/f/financial-statements.asp',
        type: 'article',
        description: 'Understanding balance sheets, income statements, and cash flow.',
      },
    ],
  },
  {
    name: 'Professional Presentation',
    resources: [
      {
        title: 'Professional Dress Guidelines',
        url: 'https://www.deca.org/high-school-programs/icdc/',
        type: 'guide',
        description: 'DECA competition dress code and professional appearance standards.',
      },
      {
        title: 'Effective Business Communication',
        url: 'https://hbr.org/topic/subject/communication',
        type: 'article',
        description: 'Harvard Business Review articles on professional communication skills.',
      },
      {
        title: 'Body Language in Presentations',
        url: 'https://www.youtube.com/watch?v=Ks-_Mh1QhMc',
        type: 'video',
        description: 'TED talk on how body language shapes who you are and how others perceive you.',
      },
      {
        title: 'Confident Speaking Tips',
        url: 'https://www.toastmasters.org/resources/public-speaking-tips',
        type: 'guide',
        description: 'Practical tips from Toastmasters for building presentation confidence.',
      },
    ],
  },
];

export const interviewResources: ResourceCategory[] = [
  {
    name: 'Behavioral Interview Techniques',
    resources: [
      {
        title: 'The STAR Method Explained',
        url: 'https://www.themuse.com/advice/star-interview-method',
        type: 'article',
        description: 'Master the Situation-Task-Action-Result framework for behavioral questions.',
      },
      {
        title: 'Top Behavioral Questions & Answers',
        url: 'https://www.indeed.com/career-advice/interviewing/most-common-behavioral-interview-questions-and-answers',
        type: 'guide',
        description: 'Common behavioral questions with example responses and tips.',
      },
      {
        title: 'Storytelling in Interviews',
        url: 'https://www.linkedin.com/learning/job-interview-tips-for-students-and-graduates',
        type: 'video',
        description: 'How to structure compelling stories that showcase your skills.',
      },
      {
        title: 'Handling Tough Questions',
        url: 'https://hbr.org/2021/11/10-common-job-interview-questions-and-how-to-answer-them',
        type: 'article',
        description: 'Strategies for answering difficult interview questions with confidence.',
      },
    ],
  },
  {
    name: 'Communication Skills',
    resources: [
      {
        title: 'Harvard Public Speaking Tips',
        url: 'https://professional.dce.harvard.edu/blog/10-tips-for-improving-your-public-speaking-skills/',
        type: 'article',
        description: 'Ten practical tips for improving your public speaking abilities.',
      },
      {
        title: 'Virtual Interview Best Practices',
        url: 'https://www.indeed.com/career-advice/interviewing/virtual-interview',
        type: 'guide',
        description: 'Technical setup, lighting, and presentation tips for video interviews.',
      },
      {
        title: 'Active Listening Techniques',
        url: 'https://www.mindtools.com/az4e7zr/active-listening',
        type: 'article',
        description: 'How to demonstrate engagement and understanding during conversations.',
      },
      {
        title: 'Clear and Concise Speaking',
        url: 'https://www.youtube.com/watch?v=eIho2S0ZahI',
        type: 'video',
        description: 'TEDx talk on communicating with clarity and eliminating filler words.',
      },
    ],
  },
  {
    name: 'Practical Preparation',
    resources: [
      {
        title: 'Research the Company Guide',
        url: 'https://www.themuse.com/advice/the-ultimate-guide-to-researching-a-company-pre-interview',
        type: 'guide',
        description: 'How to research companies and prepare thoughtful questions.',
      },
      {
        title: 'Mock Interview Practice',
        url: 'https://www.pramp.com/',
        type: 'tool',
        description: 'Free platform for practicing interviews with peers.',
      },
      {
        title: 'Questions to Ask Interviewers',
        url: 'https://www.indeed.com/career-advice/interviewing/questions-to-ask-at-the-end-of-an-interview',
        type: 'article',
        description: 'Thoughtful questions that demonstrate genuine interest and preparation.',
      },
      {
        title: 'Interview Day Checklist',
        url: 'https://www.glassdoor.com/blog/guide/interview-checklist/',
        type: 'guide',
        description: 'Everything to prepare the day before and morning of your interview.',
      },
    ],
  },
];
