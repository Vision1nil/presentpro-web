import { Suspense } from 'react';
import { createPageMetadata } from '@/lib/seo/metadata';
import ContactPageClient from './ContactPageClient';

export const metadata = createPageMetadata({
  title: 'Contact PresentPro',
  description: 'Contact PresentPro for feedback, recommendations, questions, support, and partnership inquiries.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <Suspense>
      <ContactPageClient />
    </Suspense>
  );
}
