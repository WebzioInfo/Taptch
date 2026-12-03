export interface AdminCardRow {
  id: string;
  cardCode: string | null;
  productId: string | null;
  productName: string | null;
  variantName: string | null;
  material: string;
  status: string;
  statusChangedAt?: string | null;
  statusChangedBy?: string | null;
  statusReason?: string | null;
  profileId: string | null;
  profileName: string | null;
  profileSlug: string | null;
  profileType?: 'personal' | 'business' | null;
  ownerId: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerPhone?: string | null;
  organizationId?: string | null;
  ownerAccountType?: 'personal' | 'business' | string | null;
  ownerNfcUrlCode?: string | null;
  ownerPersonalNfcToken?: string | null;
  ownerActiveProfile?: {
    id: string;
    name: string | null;
    slug: string;
    type: 'personal' | 'business' | string;
    status: string;
  } | null;
  orderId: string | null;
  orderNumber: string | null;
  nfcUrl: string | null;
  redirectToken: string | null;
  tapCount: number;
  lastTappedAt: string | null;
  assignedAt: string | null;
  issuedAt?: string | null;
  createdAt: string;
}

export interface CardDetailResponse {
  card: AdminCardRow;
  tapStats?: {
    totalTaps: number;
    taps7d: number;
    taps30d: number;
    firstTapAt: string | null;
    lastTapAt: string | null;
    lastTapLocation: string | null;
    lastTapDevice: string | null;
    dailyTaps14d: Array<{ date: string; count: number }>;
  };
  tapHistory: Array<{
    id: string;
    eventType: string;
    deviceCategory: string | null;
    browser: string | null;
    os: string | null;
    city: string | null;
    country: string | null;
    createdAt: string;
  }>;
  blockedScans?: Array<{
    id: string;
    cardStatus: string;
    deviceCategory: string | null;
    city: string | null;
    country: string | null;
    createdAt: string;
  }>;
}

export interface AdminProductOption {
  id: string;
  name: string;
  material: string;
}

export interface AdminUserOption {
  id: string;
  name: string | null;
  email: string;
}

export interface AssignableProfileOption {
  id: string;
  slug: string;
  type: 'personal' | 'business';
  status: string;
  displayName: string;
  linkedCardId?: string | null;
}

export interface BulkIssueResult {
  issuedCount: number;
  failedCount: number;
  cards: Array<{ id: string; cardCode: string | null; nfcUrl: string | null }>;
  failed: Array<{ row: number; chipUid?: string; error: string }>;
}
