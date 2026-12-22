import { useQuery, useMutation } from '@tanstack/react-query';
import {
  BarChart3,
  ChevronDown,
  Eye,
  MousePointerClick,
  RefreshCw,
} from 'lucide-react';
import { ApiClient } from '../services/api';

type Metric = { action: string; source: string; total: number };

const TRAFFIC_SOURCES = [
  { key: 'nfc', label: 'NFC', color: '#202C3F' },
  { key: 'qr', label: 'QR', color: '#3B82F6' },
  { key: 'referral', label: 'Referral', color: '#0D9488' },
  { key: 'direct', label: 'Direct', color: '#94A3B8' },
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
      className="group rounded-xl border border-[#DCE2EA] bg-white text-sm text-[#3B475B] open:border-[#CBD5E1]"
      onToggle={(event) => {
        if (event.currentTarget.open) void metrics.refetch();
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-xl px-3.5 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202C3F] [&::-webkit-details-marker]:hidden sm:px-4">
        <BarChart3 aria-hidden="true" className="h-4 w-4 shrink-0 text-[#202C3F]" strokeWidth={1.75} />
        <span className="font-medium text-[#202C3F]">Profile activity</span>
        <span className="ml-auto text-xs text-[#475569]">Last 30 days</span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-[#64748B] motion-safe:transition-transform group-open:rotate-180"
          strokeWidth={1.75}
        />
      </summary>

      <div className="rounded-b-xl border-t border-[#E8ECF2] bg-[#F8FAFC] p-3.5 sm:p-4">
        {metrics.isError && !metrics.isFetching ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
            <span role="alert">Activity data is unavailable right now.</span>
            <button
              type="button"
              onClick={() => void metrics.refetch()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#FECACA] bg-white px-3 font-medium hover:bg-[#FEE2E2]"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : !metrics.data ? (
          <p role="status" className="px-1 py-3 text-sm">Loading profile activity…</p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <dl className="grid grid-cols-2 divide-x divide-[#E8ECF2] rounded-lg border border-[#DCE2EA] bg-white">
              {[
                { label: 'Total views', value: views, Icon: Eye },
                { label: 'Total clicks', value: clicks, Icon: MousePointerClick },
              ].map(({ label, value, Icon }) => (
                <div key={label} className="flex min-w-0 flex-col justify-center gap-1 px-3 py-3 sm:px-4">
                  <dt className="flex items-center gap-1.5 text-xs text-[#475569]">
                    <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                    {label}
                  </dt>
                  <dd className="break-words text-xl font-semibold leading-tight text-[#202C3F] tabular-nums sm:text-2xl">
                    {value.toLocaleString()}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="min-w-0 rounded-lg border border-[#DCE2EA] bg-white p-3 sm:px-4">
              <h3 className="text-sm font-medium text-[#202C3F]">Traffic sources</h3>
              {totalSourceViews > 0 ? (
                <>
                  <div aria-hidden="true" className="mt-2 flex h-2 overflow-hidden rounded-full bg-[#E8ECF2]">
                    {sourceCounts.filter(({ value }) => value > 0).map(({ key, color, value }) => (
                      <div
                        key={key}
                        style={{ width: `${(value / totalSourceViews) * 100}%`, backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                    {sourceCounts.map(({ key, label, color, value }) => (
                      <div key={key} className="min-w-0">
                        <dt className="flex items-center gap-1.5 text-xs text-[#475569]">
                          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                          {label}
                        </dt>
                        <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 pl-3.5 text-xs tabular-nums">
                          <span className="font-semibold text-[#202C3F]">{value.toLocaleString()}</span>
                          <span className="text-[#475569]">({Math.round((value / totalSourceViews) * 100)}%)</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">No traffic sources recorded in the last 30 days.</p>
              )}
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
