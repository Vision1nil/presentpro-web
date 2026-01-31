/**
 * DECA Cluster Packs Index
 */

import type { DecaCluster } from '../../types.js';
import { MARKETING_CLUSTER } from './marketing.js';
import { FINANCE_CLUSTER } from './finance.js';
import { HOSPITALITY_TOURISM_CLUSTER } from './hospitalityTourism.js';
import { BUSINESS_MANAGEMENT_ADMIN_CLUSTER } from './businessManagementAdmin.js';
import { ENTREPRENEURSHIP_CLUSTER } from './entrepreneurship.js';

export const CLUSTER_PACKS: Record<DecaCluster, string> = {
  marketing: MARKETING_CLUSTER,
  finance: FINANCE_CLUSTER,
  hospitalityTourism: HOSPITALITY_TOURISM_CLUSTER,
  businessManagementAdmin: BUSINESS_MANAGEMENT_ADMIN_CLUSTER,
  entrepreneurship: ENTREPRENEURSHIP_CLUSTER,
};

export function getClusterPack(cluster: DecaCluster): string {
  return CLUSTER_PACKS[cluster];
}
