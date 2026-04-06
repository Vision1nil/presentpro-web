import { DECA_EVENT_METADATA, type DecaEvent } from './decaRoleplaySeeds.js';
import type { DecaCluster } from '../prompts/types.js';

const MARKETING_INSTRUCTIONAL_AREAS = [
  'Business Law',
  'Channel Management',
  'Communications',
  'Customer Relations',
  'Economics',
  'Emotional Intelligence',
  'Entrepreneurship',
  'Financial Analysis',
  'Human Resources Management',
  'Information Management',
  'Market Planning',
  'Marketing',
  'Marketing-Information Management',
  'Operations',
  'Pricing',
  'Product/Service Management',
  'Professional Development',
  'Promotion',
  'Selling',
  'Strategic Management',
] as const;

const BUSINESS_MANAGEMENT_ADMIN_INSTRUCTIONAL_AREAS = [
  'Business Law',
  'Communications',
  'Compliance',
  'Customer Relations',
  'Economics',
  'Emotional Intelligence',
  'Entrepreneurship',
  'Financial Analysis',
  'Human Resources Management',
  'Information Management',
  'Knowledge Management',
  'Marketing',
  'Operations',
  'Professional Development',
  'Project Management',
  'Quality Management',
  'Risk Management',
  'Strategic Management',
] as const;

const FINANCE_INSTRUCTIONAL_AREAS = [
  'Business Law',
  'Communications',
  'Customer Relations',
  'Economics',
  'Emotional Intelligence',
  'Entrepreneurship',
  'Financial Analysis',
  'Financial-Information Management',
  'Human Resources Management',
  'Information Management',
  'Marketing',
  'Operations',
  'Professional Development',
  'Risk Management',
  'Strategic Management',
] as const;

const HOSPITALITY_TOURISM_INSTRUCTIONAL_AREAS = [
  'Business Law',
  'Communications',
  'Customer Relations',
  'Economics',
  'Emotional Intelligence',
  'Entrepreneurship',
  'Financial Analysis',
  'Human Resources Management',
  'Information Management',
  'Knowledge Management',
  'Marketing',
  'Market Planning',
  'Operations',
  'Pricing',
  'Product/Service Management',
  'Professional Development',
  'Promotion',
  'Quality Management',
  'Risk Management',
  'Selling',
  'Strategic Management',
] as const;

const ENTREPRENEURSHIP_INSTRUCTIONAL_AREAS = [
  'Business Law',
  'Channel Management',
  'Communications',
  'Customer Relations',
  'Economics',
  'Emotional Intelligence',
  'Entrepreneurship',
  'Financial Analysis',
  'Human Resources Management',
  'Information Management',
  'Market Planning',
  'Marketing',
  'Marketing-Information Management',
  'Operations',
  'Pricing',
  'Product/Service Management',
  'Professional Development',
  'Promotion',
  'Quality Management',
  'Risk Management',
  'Selling',
  'Strategic Management',
] as const;

const PERSONAL_FINANCIAL_LITERACY_INSTRUCTIONAL_AREAS = [
  'Earning Income',
  'Investing',
  'Managing Credit',
  'Managing Risk',
  'Saving',
  'Spending',
] as const;

const CLUSTER_INSTRUCTIONAL_AREAS: Record<DecaCluster, readonly string[]> = {
  businessManagementAdmin: BUSINESS_MANAGEMENT_ADMIN_INSTRUCTIONAL_AREAS,
  entrepreneurship: ENTREPRENEURSHIP_INSTRUCTIONAL_AREAS,
  finance: FINANCE_INSTRUCTIONAL_AREAS,
  hospitalityTourism: HOSPITALITY_TOURISM_INSTRUCTIONAL_AREAS,
  marketing: MARKETING_INSTRUCTIONAL_AREAS,
};

const EVENT_INSTRUCTIONAL_AREA_OVERRIDES: Partial<Record<DecaEvent, readonly string[]>> = {
  PFL: PERSONAL_FINANCIAL_LITERACY_INSTRUCTIONAL_AREAS,
};

export function getDecaInstructionalAreas(eventCode: DecaEvent): string[] {
  const override = EVENT_INSTRUCTIONAL_AREA_OVERRIDES[eventCode];
  if (override) {
    return [...override];
  }

  const metadata = DECA_EVENT_METADATA[eventCode];
  return metadata ? [...CLUSTER_INSTRUCTIONAL_AREAS[metadata.cluster]] : [];
}
