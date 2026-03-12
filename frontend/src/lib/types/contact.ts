export type ContactTopic =
  | 'feedback'
  | 'recommendation'
  | 'question'
  | 'support'
  | 'bug_report'
  | 'billing'
  | 'partnership'
  | 'other';

export type ContactPageContext =
  | 'landing'
  | 'pricing'
  | 'signup'
  | 'login'
  | 'other';

export interface PublicContactSubmissionRequest {
  name: string;
  email: string;
  topic: ContactTopic;
  pageContext?: ContactPageContext;
  subject?: string;
  message: string;
  desiredOutcome?: string;
  source?: string;
}

export interface PublicContactSubmissionResponse {
  ok: boolean;
}
