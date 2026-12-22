export interface AdminOrderCardChip {
  id: string;
  cardCode: string | null;
  status: string;
  nfcUrl?: string | null;
  cardUrl?: string | null;
  redirectToken?: string | null;
  profileUsername?: string | null;
  profile?: { displayName?: string | null; slug?: string | null } | null;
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
    phoneNumber?: string | null;
    accountType?: string | null;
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

export interface AdminOrderEnteredField {
  key: string;
  label: string;
  value: string;
}

export interface AdminOrderDesignAsset {
  kind: 'logo' | 'image' | 'front_preview' | 'back_preview';
  label: string;
  url: string;
  publicId?: string | null;
}

export interface AdminOrderDesignSnapshot {
  designId: string | null;
  name: string | null;
  material: string | null;
  surface: string | null;
  finish: string | null;
  color: string | null;
  colorName: string | null;
  template: string | null;
  fontFamily: string | null;
  casing: string | null;
  spacing: string | null;
  hasBackSide: boolean;
  frontCanvasJson: string | null;
  backCanvasJson: string | null;
  capturedAt: string | null;
  updatedAt: string | null;
}

export interface AdminOrderDetailItem {
  id: string;
  productId?: string;
  productName: string;
  variantName?: string | null;
  quantity: number;
  unitPrice: number | string;
  total?: number | string;
  totalPrice?: number | string;
  material?: string | null;
  colorName?: string | null;
  color?: string | null;
  finish?: string | null;
  designSnapshotJson?: string | null;
  designPreviewUrl?: string | null;
  backPreviewUrl?: string | null;
  previewFrontUrl?: string | null;
  previewBackUrl?: string | null;
  hasSavedDesign?: boolean;
  designSnapshot?: AdminOrderDesignSnapshot | null;
  enteredFields?: AdminOrderEnteredField[];
  assets?: AdminOrderDesignAsset[];
  cards?: AdminOrderCardChip[];
}

export interface OrderDetailsData {
  order: AdminOrderRow & {
    subtotalAmount?: number | string | null;
    subtotal?: number | string | null;
    taxAmount?: number | string | null;
    shippingAmount?: number | string | null;
    shippingCost?: number | string | null;
    discountAmount?: number | string | null;
    paymentMethod?: string | null;
    paymentReference?: string | null;
    payment?: { gatewayPaymentId?: string | null } | null;
    razorpayOrderId?: string | null;
    razorpayPaymentId?: string | null;
    courierName?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
    shippingAddress?: {
      fullName?: string;
      recipientName?: string;
      phone?: string;
      line1?: string;
      street?: string;
      line2?: string;
      addressLine2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    } | null;
  };
  items?: AdminOrderDetailItem[];
  cards?: Array<{
    id: string;
    orderItemId?: string | null;
    cardCode: string | null;
    status: string;
    material?: string | null;
    profileSlug?: string | null;
    profile?: AdminOrderCardChip['profile'];
    profileUsername?: string | null;
    nfcUrl?: string | null;
    cardUrl?: string | null;
  }>;
}
