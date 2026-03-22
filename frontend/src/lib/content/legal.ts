export type LegalSection = {
  id: string;
  title: string;
  paragraphs: string[];
};

export const termsLastUpdated = "March 2026";
export const privacyLastUpdated = "March 2026";

export const termsIntro =
  "By creating an account or using PresentPro, you agree to these Terms and Conditions and the policies referenced on this page.";

export const privacyIntro =
  "PresentPro is designed to keep real-time coaching on-device and limit cloud processing to the parts of the product you explicitly use. This page explains what data we collect, why we collect it, and how billing, account, and support data are handled.";

export const termsSections: LegalSection[] = [
  {
    id: "agreement",
    title: "Agreement to Use PresentPro",
    paragraphs: [
      "These Terms and Conditions govern your access to and use of PresentPro. If you do not agree with these terms, do not use the service.",
      "You may use PresentPro only in compliance with these terms and all applicable laws. We may update these terms from time to time, and continued use of the service after an update means you accept the revised version."
    ]
  },
  {
    id: "eligibility",
    title: "Eligibility and Accounts",
    paragraphs: [
      "You are responsible for providing accurate signup information and for maintaining the security of your account credentials. You may not share your account with others or impersonate another person or organization.",
      "If we believe an account is being used fraudulently, abusively, or in violation of these terms, we may suspend or terminate access."
    ]
  },
  {
    id: "billing",
    title: "Billing, Plans, and Renewals",
    paragraphs: [
      "Paid plans renew automatically according to the billing interval you select unless you cancel before the next renewal date. You can manage or cancel your subscription from your billing settings.",
      "Lifetime access is a one-time purchase and does not renew. Plan pricing, plan structure, and included limits may change over time, but changes will not retroactively alter charges that have already been processed."
    ]
  },
  {
    id: "beta",
    title: "Feature Availability and Limited Release",
    paragraphs: [
      "Some parts of PresentPro may be released gradually or offered in limited availability while features are still being tested and expanded. Access may be delayed, capped, revoked, or modified during those periods.",
      "Limited-release features may change substantially before wider availability."
    ]
  },
  {
    id: "usage",
    title: "Usage Limits and Feature Availability",
    paragraphs: [
      "Your plan may include limits on minutes, sessions, chat usage, generated plans, or other feature allowances. Access to specific features depends on your current plan and the product configuration available at the time of use.",
      "We may enforce these limits automatically and may temporarily restrict access when plan capacity is exhausted."
    ]
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    paragraphs: [
      "You may not misuse the service, interfere with other users, attempt to reverse engineer the platform, scrape protected content, probe the system for vulnerabilities, or use the service to violate law or third-party rights.",
      "You may not use PresentPro to upload or generate harmful, abusive, infringing, fraudulent, or malicious material."
    ]
  },
  {
    id: "content-data",
    title: "Content, Recordings, and Analytics",
    paragraphs: [
      "If you choose to record sessions or upload content, you are responsible for ensuring that you have the rights and permissions necessary to do so. Uploaded recordings may be stored for a limited time to support playback and product functionality.",
      "We may use product analytics to understand usage, reliability, and feature performance. Analytics settings available inside the product may affect how usage data is collected."
    ]
  },
  {
    id: "ip",
    title: "Intellectual Property",
    paragraphs: [
      "PresentPro, including its software, design, branding, and underlying materials, is protected by intellectual property laws. These terms do not transfer ownership of the service or any of its rights to you.",
      "You retain rights to content you provide, subject to any permissions necessary for us to operate the service."
    ]
  },
  {
    id: "service-changes",
    title: "Service Changes and Availability",
    paragraphs: [
      "We may modify, suspend, or discontinue parts of the service at any time. Features, limits, availability, and user experience may change as the product evolves.",
      "We do not guarantee uninterrupted availability, error-free operation, or that every feature will remain permanently available."
    ]
  },
  {
    id: "liability",
    title: "Disclaimers and Limitation of Liability",
    paragraphs: [
      "To the fullest extent permitted by law, PresentPro is provided on an as-is and as-available basis without warranties of any kind, whether express or implied.",
      "We are not liable for indirect, incidental, special, consequential, or punitive damages, or for lost profits, lost data, or business interruption arising from your use of the service."
    ]
  },
  {
    id: "contact",
    title: "Contact",
    paragraphs: [
      "If you have questions about these Terms and Conditions, billing, or account use, contact PresentPro through the support channel made available to you in the product or through the website contact details when published."
    ]
  }
];

export const privacySections: LegalSection[] = [
  {
    id: "overview",
    title: "What This Policy Covers",
    paragraphs: [
      "This Privacy Policy explains how PresentPro collects, uses, stores, and shares information when you browse the website, create an account, run practice sessions, make a purchase, or contact support.",
      "If we materially change how we handle personal information, we may update this policy and change the published last-updated date on this page."
    ]
  },
  {
    id: "account-data",
    title: "Account and Billing Information",
    paragraphs: [
      "When you create an account, we store the account information needed to authenticate you and operate the service, such as your email address and basic profile preferences.",
      "If you purchase a paid plan, billing is processed by Stripe. We store subscription and entitlement records needed to activate access, enforce plan limits, respond to billing issues, and maintain purchase history. We do not store full payment card numbers on PresentPro servers."
    ]
  },
  {
    id: "practice-data",
    title: "Practice Sessions, Uploads, and Recordings",
    paragraphs: [
      "Real-time coaching is designed to remain on-device. If you choose to upload audio, video, transcripts, or related content for post-session features, that content may be processed by our backend and selected service providers to generate transcripts, notes, insights, and playback features.",
      "Temporary uploaded media may be retained for a limited time to support playback, transcription, and cleanup workflows. You are responsible for ensuring you have the rights and permissions necessary for any material you upload or record."
    ]
  },
  {
    id: "providers",
    title: "Service Providers and Processing",
    paragraphs: [
      "PresentPro uses third-party providers to deliver parts of the service, including Supabase for authentication and data storage, Stripe for billing, and AI or transcription providers for optional post-session processing.",
      "We share only the information reasonably necessary for those providers to perform the requested service. Their handling of data is subject to their own terms and privacy commitments."
    ]
  },
  {
    id: "analytics",
    title: "Analytics and Product Improvement",
    paragraphs: [
      "We may collect product analytics and operational telemetry to understand feature usage, improve reliability, detect abuse, and support product decisions.",
      "Where analytics controls are available inside the product, your settings may affect how that telemetry is collected."
    ]
  },
  {
    id: "retention",
    title: "Retention and Security",
    paragraphs: [
      "We retain information only for as long as reasonably necessary to operate the service, meet legal obligations, resolve disputes, and enforce agreements.",
      "We use administrative, technical, and organizational safeguards intended to protect account and product data, but no system can guarantee absolute security."
    ]
  },
  {
    id: "choices",
    title: "Your Choices",
    paragraphs: [
      "You can manage billing from your account settings, update certain profile information inside the product, and contact us about support or account questions through the channels we make available.",
      "If you want us to review or delete certain account data, contact support and we will review the request in light of our legal, security, and operational obligations."
    ]
  },
  {
    id: "contact",
    title: "Contact",
    paragraphs: [
      "If you have questions about this Privacy Policy or how PresentPro handles your information, contact us through the website contact page or the support channel made available inside the product."
    ]
  }
];

export const legalLastUpdated = termsLastUpdated;
export const legalIntro = termsIntro;
export const legalSections = termsSections;
