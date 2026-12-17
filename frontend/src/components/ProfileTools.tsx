import { useQuery, useMutation } from '@tanstack/react-query';
import { ApiClient } from '../services/api';

type Metric = { action: string; source: string; total: number };
export function ProfileMetrics({ id }: { id: string }) {
  const metrics = useQuery({
    queryKey: ['profile-metrics', id],
    queryFn: () => ApiClient.get<Metric[]>('/api/v1/profiles/' + encodeURIComponent(id) + '/metrics'),
    enabled: false,
  });
  const rows = metrics.data || [];
  const count = (view: boolean, source?: string) => rows.filter(r => (r.action === 'view') === view && (!source || r.source === source))
    .reduce((sum, row) => sum + Number(row.total), 0);
  return <details className="mt-3 text-sm text-slate-700" onToggle={e => { if (e.currentTarget.open) void metrics.refetch(); }}>
    <summary className="cursor-pointer font-medium">Profile activity · 30 days</summary>
    {metrics.isFetching ? 'Loading…' : metrics.isError ? 'Activity unavailable.' : (
      <div className="mt-2"><strong>{count(true)} views · {count(false)} clicks</strong>
        <p>{['nfc','qr','referral','direct'].map(source => source.toUpperCase() + ' ' + count(true, source)).join(' · ')}</p>
      </div>
    )}
  </details>;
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
