import type { ProfileRenderData } from '@/components/templates/ProfileRenderer';

export interface TemplateLayoutProps {
  profile: ProfileRenderData;
  onDownloadVCard: () => void;
  copiedUrl: boolean;
  onCopyLink: () => void;
  previewPlanId?: string;
}

