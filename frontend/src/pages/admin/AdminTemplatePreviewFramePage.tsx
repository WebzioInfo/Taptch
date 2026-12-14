import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { ProfileRenderer } from '../../components/templates/ProfileRenderer';
import { ModalContentSkeleton } from '../../components/ui/loading';
import { buildAdminTemplatePreviewRenderData } from '../../components/admin/templates/previewDataMapper';
import type {
  AdminTemplateDetail,
  TemplatePreviewContextResponse,
} from '../../components/admin/templates/templateTypes';

class PreviewErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-100 p-6">
          <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center space-y-2">
            <AlertCircle className="w-6 h-6 text-red-400 mx-auto" />
            <p className="text-sm font-semibold">Template failed to render</p>
            <p className="text-xs text-zinc-400">{this.state.error.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AdminTemplatePreviewFramePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('profileType')?.toLowerCase();

  const {
    data: template,
    isLoading: loadingTemplate,
    isError: templateError,
  } = useQuery<AdminTemplateDetail>({
    queryKey: ['admin', 'template-detail', id],
    queryFn: () => ApiClient.get<AdminTemplateDetail>(`/api/v1/admin/templates/${id}`),
    enabled: Boolean(id),
  });

  const { data: previewCtx, isLoading: loadingContext } =
    useQuery<TemplatePreviewContextResponse>({
      queryKey: ['admin', 'template-preview-context'],
      queryFn: () =>
        ApiClient.get<TemplatePreviewContextResponse>('/api/v1/admin/templates/preview-context'),
      enabled: Boolean(id),
      staleTime: 60_000,
    });

  if (loadingTemplate || loadingContext) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-6">
        <div className="w-full max-w-md">
          <ModalContentSkeleton />
        </div>
      </div>
    );
  }

  if (templateError || !template) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-100 p-6">
        <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center space-y-2">
          <AlertCircle className="w-6 h-6 text-red-400 mx-auto" />
          <p className="text-sm font-semibold">Unable to load template preview</p>
          <p className="text-xs text-zinc-400">
            Verify this template exists and you have admin access.
          </p>
        </div>
      </div>
    );
  }

  const profileType: 'personal' | 'business' =
    requestedType === 'business'
      ? 'business'
      : requestedType === 'personal'
        ? 'personal'
        : template.templateType === 'BUSINESS'
          ? 'business'
          : 'personal';

  const renderData = buildAdminTemplatePreviewRenderData(template, previewCtx, profileType);

  return (
    <PreviewErrorBoundary>
      <div className="min-h-screen w-full">
        <ProfileRenderer profile={renderData} />
      </div>
    </PreviewErrorBoundary>
  );
}
