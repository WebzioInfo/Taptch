export interface AdminOrderCardChip {
  id: string;
  cardCode: string | null;
  status: string;
}

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  userId: string;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  user?: {
    id: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  productName: string | null;
  quantity: number;
  totalAmount: number | string;
  paymentStatus: string;
  orderStatus: string;
  cards?: AdminOrderCardChip[];
  createdAt: string;
}

export interface OrdersResponse {
  items: AdminOrderRow[];
  total: number;
  pageSize: number;
}

export interface OrderDetailsData {
  order: AdminOrderRow & {
    subtotalAmount?: number | string | null;
    taxAmount?: number | string | null;
    shippingAmount?: number | string | null;
    discountAmount?: number | string | null;
    paymentMethod?: string | null;
    razorpayOrderId?: string | null;
    razorpayPaymentId?: string | null;
    courierName?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
    shippingAddress?: {
      fullName?: string;
      phone?: string;
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    } | null;
  };
  items?: Array<{
    id: string;
    productName: string;
    variantName?: string | null;
    quantity: number;
    unitPrice: number | string;
    totalPrice: number | string;
  }>;
  cards?: Array<{
    id: string;
    cardCode: string | null;
    status: string;
    material?: string | null;
    profileSlug?: string | null;
  }>;
}
