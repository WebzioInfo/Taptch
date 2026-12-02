export type CouponDerivedStatus = 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'USED_UP';

export interface AdminCouponRow {
  id: string;
  code: string;
  description: string | null;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number | null;
  usageType: 'SINGLE_USE' | 'MULTIPLE_USE';
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string;
  isActive: boolean;
  derivedStatus?: CouponDerivedStatus;
  createdAt?: string;
}

export interface CouponStats {
  totalCoupons: number;
  activeNow?: number;
  activeCoupons?: number;
  totalRedemptions: number;
  singleUseLeft?: number;
  singleUseRemaining?: number;
  expiredOrUsed: number;
}

export interface CouponsResponse {
  items?: AdminCouponRow[];
  coupons?: AdminCouponRow[];
  stats?: CouponStats;
  total?: number;
  pageSize?: number;
}

export interface CouponRedemptionRow {
  id: string;
  userId?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  orderId?: string | null;
  orderNumber?: string | null;
  discountApplied: number;
  redeemedAt: string;
}

export interface CouponFormValues {
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: string;
  usageType: 'MULTIPLE_USE' | 'SINGLE_USE';
  usageLimit: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  expiresAtIst: string;
  description: string;
  isActive: boolean;
}
