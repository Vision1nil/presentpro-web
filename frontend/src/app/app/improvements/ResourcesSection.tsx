'use client';

import { useState } from 'react';
import type { ImprovementMode } from '@/lib/types/improvements';
import styles from './improvements.module.css';
import {
  decaResources,
  interviewResources,
  type ResourceCategory,
  type ResourceType,
} from './resourcesData';

interface ResourcesSectionProps {
  mode: ImprovementMode;
}

function ResourceTypeIcon({ type }: { type: ResourceType }) {
  switch (type) {
    case 'article':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      );
    case 'video':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      );
    case 'guide':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'tool':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
  }
}

function ExternalLinkIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={styles.externalIcon}
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function ChevronIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={`${styles.chevronIcon} ${expanded ? styles.chevronExpanded : ''}`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function ResourceCard({
  title,
  url,
  type,
  description,
}: {
  title: string;
  url: string;
  type: ResourceType;
  description: string;
}) {
  const typeLabels: Record<ResourceType, string> = {
    article: 'Article',
    video: 'Video',
    guide: 'Guide',
    tool: 'Tool',
  };

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.resourceCard}
      aria-label={`${title} (opens in new tab)`}
    >
      <div className={styles.resourceHeader}>
        <span className={styles.resourceTitle} aria-hidden="true">
          {title}
          <ExternalLinkIcon />
        </span>
        <span className={`${styles.resourceBadge} ${styles[`resourceBadge_${type}`]}`}>
          <ResourceTypeIcon type={type} />
          {typeLabels[type]}
        </span>
      </div>
      <p className={styles.resourceDescription}>{description}</p>
    </a>
  );
}

function CategorySection({ category }: { category: ResourceCategory }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className={styles.resourceCategory}>
      <button
        type="button"
        className={styles.categoryHeader}
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <span className={styles.categoryName}>{category.name}</span>
        <ChevronIcon expanded={expanded} />
      </button>
      {expanded && (
        <div className={styles.resourceGrid}>
          {category.resources.map((resource) => (
            <ResourceCard key={resource.url} {...resource} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ResourcesSection({ mode }: ResourcesSectionProps) {
  const resources = mode === 'deca' ? decaResources : interviewResources;

  return (
    <section className={styles.resourcesSection}>
      <h2 className={styles.resourcesSectionTitle}>Recommended Resources</h2>
      <div className={styles.categoriesList}>
        {resources.map((category) => (
          <CategorySection key={category.name} category={category} />
        ))}
      </div>
    </section>
  );
}
