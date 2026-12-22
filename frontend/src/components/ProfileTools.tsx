import { useQuery, useMutation } from '@tanstack/react-query';
import {
  BarChart3,
  ChevronDown,
  Eye,
  Globe,
  MousePointerClick,
  QrCode,
  RefreshCw,
  Share2,
  Smartphone,
} from 'lucide-react';
import { ApiClient } from '../services/api';

type Metric = { action: string; source: string; total: number };

const TRAFFIC_SOURCES = [
  { key: 'nfc', label: 'NFC', color: '#202C3F', Icon: Smartphone },
  { key: 'qr', label: 'QR', color: '#3B82F6', Icon: QrCode },
  { key: 'referral', label: 'Referral', color: '#0D9488', Icon: Share2 },
  { key: 'direct', label: 'Direct', color: '#94A3B8', Icon: Globe },
] as const;

export function ProfileMetrics({ id }: { id: string }) {
  const metrics = useQuery({
    queryKey: ['profile-metrics', id],
    queryFn: () =>
      ApiClient.get<Metric[]>('/api/v1/profiles/' + encodeURIComponent(id) + '/metrics'),
    enabled: false,
  });

  const rows = metrics.data || [];
  const count = (view: boolean, source?: string) =>
    rows
      .filter((r) => (r.action === 'view') === view && (!source || r.source === source))
      .reduce((sum, row) => sum + Number(row.total), 0);

  const views = count(true);
  const clicks = count(false);
  const sourceCounts = TRAFFIC_SOURCES.map((s) => ({
    ...s,
    value: count(true, s.key),
  }));
  const totalSourceViews = sourceCounts.reduce((sum, s) => sum + s.value, 0);

  return (
    <details
      className="group mt-3 max-w-xl rounded-xl border border-[#DCE2EA] bg-white text-sm text-[#3B475B] shadow-[0_1px_2px_rgba(32,44,63,0.04)] transition-colors open:border-[#CBD5E1]"
      onToggle={(e) => {
        if (e.currentTarget.open) void metrics.refetch();
      }}
    >
      <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 select-none [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <BarChart3 className="h-3.5 w-3.5 shrink-0 text-[#202C3F]" strokeWidth={1.75} />
          <span className="truncate text-[13px] font-medium text-[#202C3F]">Profile activity</span>
          <span className="shrink-0 rounded-full border border-[#DCE2EA] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#3B475B]">
            30 days
          </span>
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 group-open:rotate-180"
          strokeWidth={1.75}
        />
      </summary>

      <div className="border-t border-[#E8ECF2] bg-[#F8FAFC]/70 px-3.5 pb-3.5 pt-3 rounded-b-xl">
        {metrics.isFetching ? (
          <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading profile activity">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="h-[66px] rounded-lg border border-[#E8ECF2] bg-white" />
              <div className="h-[66px] rounded-lg border border-[#E8ECF2] bg-white" />
            </div>
            <div className="space-y-2 rounded-lg border border-[#E8ECF2] bg-white p-3">
              <div className="h-3 w-28 rounded bg-[#E8ECF2]" />
              <div className="h-2 w-full rounded-full bg-[#E8ECF2]" />
              <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                <div className="h-10 rounded-md bg-[#F1F5F9]" />
                <div className="h-10 rounded-md bg-[#F1F5F9]" />
                <div className="h-10 rounded-md bg-[#F1F5F9]" />
                <div className="h-10 rounded-md bg-[#F1F5F9]" />
              </div>
            </div>
          </div>
        ) : metrics.isError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
          >
            <span>Activity data is unavailable right now.</span>
            <button
              type="button"
              onClick={() => void metrics.refetch()}
              className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md border border-[#FECACA] bg-white px-2.5 py-1 text-xs font-medium text-[#991B1B] transition-colors hover:bg-[#FEE2E2]"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* A. Activity Summary */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-[#DCE2EA] bg-white px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#64748B]">
                    Total Views
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F1F5F9] text-[#202C3F]">
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </span>
                </div>
                <div className="mt-1 text-xl font-semibold leading-none tracking-tight text-[#202C3F] tabular-nums">
                  {views.toLocaleString()}
                </div>
              </div>

              <div className="rounded-lg border border-[#DCE2EA] bg-white px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#64748B]">
                    Total Clicks
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F1F5F9] text-[#202C3F]">
                    <MousePointerClick className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </span>
                </div>
                <div className="mt-1 text-xl font-semibold leading-none tracking-tight text-[#202C3F] tabular-nums">
                  {clicks.toLocaleString()}
                </div>
              </div>
            </div>

            {/* B. Traffic Source Breakdown */}
            <div className="rounded-lg border border-[#DCE2EA] bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#64748B]">
                  Traffic Sources
                </span>
                <span className="text-[11px] text-[#64748B] tabular-nums">
                  {totalSourceViews > 0
                    ? `${totalSourceViews.toLocaleString()} view${totalSourceViews === 1 ? '' : 's'}`
                    : 'No views yet'}
                </span>
              </div>

              <div
                className="flex h-2 w-full overflow-hidden rounded-full bg-[#E8ECF2]"
                role="img"
                aria-label={
                  totalSourceViews > 0
                    ? sourceCounts.map((s) => `${s.label} ${s.value}`).join(', ')
                    : 'No traffic recorded in the last 30 days'
                }
              >
                {totalSourceViews > 0 &&
                  sourceCounts.map((s) => {
                    if (s.value <= 0) return null;
                    const pct = (s.value / totalSourceViews) * 100;
                    return (
                      <div
                        key={s.key}
                        style={{ width: `${pct}%`, backgroundColor: s.color }}
                        title={`${s.label}: ${s.value} (${Math.round(pct)}%)`}
                        className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                      />
                    );
                  })}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {sourceCounts.map(({ key, label, color, Icon, value }) => {
                  const share =
                    totalSourceViews > 0 ? Math.round((value / totalSourceViews) * 100) : null;
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-1.5 rounded-md border border-[#E8ECF2] bg-[#F8FAFC] px-2.5 py-1.5"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <Icon className="h-3 w-3 shrink-0 text-[#64748B]" strokeWidth={1.75} />
                        <span className="truncate text-[11px] font-medium text-[#3B475B]">
                          {label}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-baseline gap-1 tabular-nums">
                        <span className="text-xs font-semibold text-[#202C3F]">
                          {value.toLocaleString()}
                        </span>
                        {share !== null && (
                          <span className="text-[10px] text-[#64748B]">{share}%</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}

type Limit = { status: string; quota?: number; used?: number; enabled?: boolean; expiresAt?: string };
export function ResellerLimits({ userId }: { userId: string }) {
  const path = '/api/v1/admin/users/' + encodeURIComponent(userId) + '/reseller';
  const { data, refetch, isError } = useQuery({
    queryKey: ['reseller-limit', userId], queryFn: () => ApiClient.get<Limit>(path),
  });
  const save = useMutation({
    mutationFn: (form: FormData) => ApiClient.patch(path, {
      quota: Number(form.get('quota')), enabled: form.has('enabled'), reset: form.has('reset'),
      expiresAt: new Date(String(form.get('expiresAt')) + 'T23:59:59Z').toISOString(),
    }),
    onSuccess: () => refetch(),
  });
  return <details className="rounded-xl border p-4 text-sm">
    <summary className="cursor-pointer font-medium">Reseller quota · {data?.status || (isError ? 'unavailable' : 'loading')}</summary>
    {data && <form key={save.submittedAt} className="grid gap-3 pt-3" onSubmit={e => {
      e.preventDefault(); save.mutate(new FormData(e.currentTarget));
    }}>
      <p>{data.used ?? 0} creations used. Account plan limits also apply. Pausing blocks new profiles.</p>
      <label>Creation quota <input required type="number" className="border p-2" min="0" max="100000" name="quota" defaultValue={data.quota} /></label>
      <label>Valid through (UTC) <input required type="date" className="border p-2" name="expiresAt" defaultValue={data.expiresAt ? new Date(data.expiresAt).toISOString().slice(0,10) : ''} /></label>
      <label><input type="checkbox" name="enabled" defaultChecked={data.enabled ?? true} /> Active reseller</label>
      <label><input type="checkbox" name="reset" /> Reset used quota for renewal</label>
      <button disabled={save.isPending} className="rounded-full bg-slate-900 text-white py-3">Save reseller settings</button>
      {save.isError && <p role="alert">Could not save settings.</p>}
      {save.isSuccess && <p role="status">Settings saved.</p>}
    </form>}
  </details>;
}
