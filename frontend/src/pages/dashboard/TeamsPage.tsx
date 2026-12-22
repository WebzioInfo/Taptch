import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  CreditCard,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Search,
  ShoppingBag,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useSession } from '../../lib/auth/client';
import { Modal } from '../../components/ui/modal';

interface TeamMemberItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  designation: string;
  employeeId: string | null;
  departmentId: string | null;
  departmentName: string | null;
  profileId: string | null;
  nfcCardId: string | null;
  status: 'ACTIVE' | 'DEACTIVATED';
  profile: {
    id: string;
    slug: string | null;
    status: string | null;
    displayName: string | null;
  } | null;
  nfcCard: {
    id: string;
    cardCode: string | null;
    status: string | null;
    material: string | null;
  } | null;
}

interface TeamsResponse {
  organizationName: string;
  items: TeamMemberItem[];
  stats: {
    totalMembers: number;
    profilesCreated: number;
    cardsAssigned: number;
    membersWithoutCards: number;
  };
}

interface DepartmentOption {
  id: string;
  name: string;
}

interface EligibleCardOption {
  id: string;
  cardCode: string | null;
  material: string;
  status: string;
}

interface UserProfileOption {
  id: string;
  slug: string;
  displayName: string;
  status: string;
}

export function TeamsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const isBusiness = session?.user?.accountType?.toLowerCase() === 'business';

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');

  const [addOpen, setAddOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMemberItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [phone, setPhone] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [assignMember, setAssignMember] = useState<TeamMemberItem | null>(null);
  const [selectedCardId, setSelectedCardId] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);

  const [linkMember, setLinkMember] = useState<TeamMemberItem | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const teamsQuery = useQuery<TeamsResponse>({
    queryKey: ['business-teams', departmentFilter],
    enabled: isBusiness,
    retry: false,
    queryFn: () => {
      const params = new URLSearchParams();
      if (departmentFilter !== 'ALL') params.set('departmentId', departmentFilter);
      return ApiClient.get<TeamsResponse>(`/api/v1/teams/members?${params.toString()}`);
    },
  });

  const departmentsQuery = useQuery<{ items: DepartmentOption[] }>({
    queryKey: ['business-departments'],
    enabled: isBusiness,
    retry: false,
    queryFn: () => ApiClient.get('/api/v1/teams/departments'),
  });

  const eligibleCardsQuery = useQuery<{ items: EligibleCardOption[] }>({
    queryKey: ['business-eligible-cards'],
    enabled: isBusiness && Boolean(assignMember),
    retry: false,
    queryFn: () => ApiClient.get('/api/v1/teams/eligible-cards'),
  });

  const profilesQuery = useQuery<{ items?: UserProfileOption[]; profiles?: UserProfileOption[] }>({
    queryKey: ['business-profiles-for-teams'],
    enabled: isBusiness && Boolean(linkMember),
    retry: false,
    queryFn: () => ApiClient.get('/api/v1/profiles'),
  });

  const invalidateTeams = () => {
    queryClient.invalidateQueries({ queryKey: ['business-teams'] });
    queryClient.invalidateQueries({ queryKey: ['business-departments'] });
    queryClient.invalidateQueries({ queryKey: ['business-eligible-cards'] });
  };

  const saveMemberMutation = useMutation({
    mutationFn: () => {
      const payload = {
        fullName: fullName.trim(),
        email: email.trim(),
        designation: designation.trim(),
        departmentName: departmentName.trim() || null,
        phone: phone.trim() || null,
        employeeId: employeeId.trim() || null,
      };
      if (editingMember) {
        return ApiClient.patch(`/api/v1/teams/members/${editingMember.id}`, payload);
      }
      return ApiClient.post('/api/v1/teams/members', payload);
    },
    onSuccess: () => {
      setAddOpen(false);
      setEditingMember(null);
      setFormError(null);
      invalidateTeams();
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Failed to save team member.');
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => ApiClient.post(`/api/v1/teams/members/${id}/deactivate`, {}),
    onSuccess: invalidateTeams,
  });

  const assignCardMutation = useMutation({
    mutationFn: () =>
      ApiClient.post(`/api/v1/teams/members/${assignMember!.id}/assign-card`, {
        nfcCardId: selectedCardId,
      }),
    onSuccess: () => {
      setAssignMember(null);
      setSelectedCardId('');
      setAssignError(null);
      invalidateTeams();
    },
    onError: (err) => {
      setAssignError(err instanceof Error ? err.message : 'Failed to assign NFC card.');
    },
  });

  const unassignCardMutation = useMutation({
    mutationFn: (memberId: string) =>
      ApiClient.post(`/api/v1/teams/members/${memberId}/unassign-card`, {}),
    onSuccess: invalidateTeams,
  });

  const linkProfileMutation = useMutation({
    mutationFn: () =>
      ApiClient.post(`/api/v1/teams/members/${linkMember!.id}/link-profile`, {
        profileId: selectedProfileId,
      }),
    onSuccess: () => {
      setLinkMember(null);
      setSelectedProfileId('');
      setLinkError(null);
      invalidateTeams();
    },
    onError: (err) => {
      setLinkError(err instanceof Error ? err.message : 'Failed to link profile.');
    },
  });

  const openAddModal = () => {
    setEditingMember(null);
    setFullName('');
    setEmail('');
    setDesignation('');
    setDepartmentName('');
    setPhone('');
    setEmployeeId('');
    setFormError(null);
    setAddOpen(true);
  };

  const openEditModal = (m: TeamMemberItem) => {
    setEditingMember(m);
    setFullName(m.fullName);
    setEmail(m.email);
    setDesignation(m.designation);
    setDepartmentName(m.departmentName || '');
    setPhone(m.phone || '');
    setEmployeeId(m.employeeId || '');
    setFormError(null);
    setAddOpen(true);
  };

  const items = useMemo(() => {
    const raw = teamsQuery.data?.items || [];
    const q = search.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.designation.toLowerCase().includes(q) ||
        (m.departmentName || '').toLowerCase().includes(q),
    );
  }, [teamsQuery.data?.items, search]);

  if (!isBusiness) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Building2 className="mx-auto h-10 w-10 text-[#64748B]" />
        <h1 className="mt-4 text-xl font-semibold text-[#111111]">
          Business Account Required
        </h1>
        <p className="mt-2 text-sm text-[#3B475B]">
          Team Management is exclusively available for Business Accounts.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const stats = teamsQuery.data?.stats || {
    totalMembers: 0,
    profilesCreated: 0,
    cardsAssigned: 0,
    membersWithoutCards: 0,
  };
  const departments = departmentsQuery.data?.items || [];
  const eligibleCards = eligibleCardsQuery.data?.items || [];
  const userProfiles = profilesQuery.data?.profiles || profilesQuery.data?.items || [];

  return (
    <div className="min-h-screen bg-[#f7f7f5] pb-16">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#3B475B]">
              <Building2 className="h-3.5 w-3.5" />
              <span>{teamsQuery.data?.organizationName || 'Organization'}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
              Teams
            </h1>
            <p className="mt-1 text-sm text-[#3B475B]">
              Manage your organization, team members, digital profiles and assigned NFC cards.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Team Member
          </button>
        </header>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Total Team Members', value: stats.totalMembers },
            { label: 'Profiles Created', value: stats.profilesCreated },
            { label: 'NFC Cards Assigned', value: stats.cardsAssigned },
            { label: 'Members Without Cards', value: stats.membersWithoutCards },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-white p-4">
              <div className="text-[11px] font-medium text-[#64748B]">{s.label}</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#111111]">
                {teamsQuery.isLoading ? '—' : s.value}
              </div>
            </div>
          ))}
        </div>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by employee name, email, or department..."
              className="h-10 w-full rounded-xl bg-white pl-10 pr-3 text-sm text-[#111111] placeholder:text-[#64748B] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
            className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111]"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {/* Team Member List */}
        <div className="mt-6 overflow-hidden rounded-2xl bg-white">
          {teamsQuery.isLoading ? (
            <div className="divide-y divide-[#ececef] p-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse py-3" />
              ))}
            </div>
          ) : teamsQuery.isError ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <AlertCircle className="h-8 w-8 text-[#991b1b]" />
              <div className="mt-3 text-sm font-semibold text-[#111111]">
                Unable to load team members
              </div>
              <button
                type="button"
                onClick={() => teamsQuery.refetch()}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white"
              >
                Try again
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Users className="h-8 w-8 text-[#64748B]" />
              <div className="mt-3 text-base font-semibold text-[#111111]">
                No team members yet
              </div>
              <p className="mt-1 max-w-sm text-xs text-[#3B475B]">
                Add employees to create their digital profiles and assign physical NFC cards.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Team Member
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#ececef] text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                    <th className="py-3.5 px-4">Employee</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">Digital Profile</th>
                    <th className="py-3.5 px-4">NFC Card</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ececef]">
                  {items.map((m) => (
                    <tr key={m.id} className="hover:bg-[#f7f7f5]">
                      <td className="py-4 px-4">
                        <div className="text-xs font-semibold text-[#111111]">{m.fullName}</div>
                        <div className="text-[11px] text-[#3B475B]">{m.designation}</div>
                        <div className="font-mono text-[11px] text-[#64748B]">{m.email}</div>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#111111]">
                        {m.departmentName || '—'}
                      </td>
                      <td className="py-4 px-4">
                        {m.profile ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-[#111111]">
                              /{m.profile.slug}
                            </span>
                            <button
                              type="button"
                              onClick={() => navigate(`/builder/${m.profile!.id}`)}
                              className="inline-flex items-center gap-1 rounded bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-medium text-[#111111] hover:bg-[#e8e8ea]"
                            >
                              Edit
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setLinkMember(m);
                                setSelectedProfileId('');
                                setLinkError(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-medium text-[#111111] hover:bg-[#e8e8ea]"
                            >
                              <Link2 className="h-3 w-3" />
                              Link Profile
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate('/dashboard')}
                              className="inline-flex items-center rounded-lg bg-[#111111] px-2.5 py-1 text-[11px] font-medium text-white"
                            >
                              Go to Profiles
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        {m.nfcCard ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-medium text-[#111111]">
                              {m.nfcCard.cardCode || m.nfcCard.id.slice(0, 8)}
                            </span>
                            <button
                              type="button"
                              onClick={() => unassignCardMutation.mutate(m.id)}
                              className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[11px] text-[#991b1b] hover:bg-[#fee2e2]"
                            >
                              Unassign
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={m.status !== 'ACTIVE'}
                            onClick={() => {
                              setAssignMember(m);
                              setSelectedCardId('');
                              setAssignError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-40"
                          >
                            <CreditCard className="h-3 w-3" />
                            Assign Card
                          </button>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            m.status === 'ACTIVE'
                              ? 'bg-[#dcfce7] text-[#166534]'
                              : 'bg-[#F3F4F6] text-[#3B475B]'
                          }`}
                        >
                          {m.status === 'ACTIVE' ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(m)}
                            className="rounded-lg bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-medium text-[#111111]"
                          >
                            Edit
                          </button>
                          {m.status === 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => deactivateMutation.mutate(m.id)}
                              title="Deactivate member"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#991b1b] hover:bg-[#fee2e2]"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Team Member Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={editingMember ? `Edit ${editingMember.fullName}` : 'Add Team Member'}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMemberMutation.mutate();
          }}
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#111111]">Full Name *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111]">Email Address *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111]">Designation *</label>
              <input
                required
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Sales Executive"
                className="mt-1 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111]">
                Department / Team
              </label>
              <input
                list="dept-suggestions"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                placeholder="e.g. Sales, Marketing"
                className="mt-1 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm"
              />
              <datalist id="dept-suggestions">
                {['Management', 'Sales', 'Marketing', 'Operations', 'HR', 'Technology'].map((d) => (
                  <option key={d} value={d} />
                ))}
                {departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111]">Phone (optional)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111]">
                Employee ID (optional)
              </label>
              <input
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="h-10 rounded-lg bg-[#F3F4F6] px-4 text-xs font-medium text-[#111111]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMemberMutation.isPending}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white disabled:opacity-50"
            >
              {saveMemberMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingMember ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign NFC Card Modal */}
      <Modal
        open={Boolean(assignMember)}
        onClose={() => setAssignMember(null)}
        title={`Assign NFC Card · ${assignMember?.fullName || ''}`}
        size="sm"
      >
        <div className="space-y-4">
          {assignError && (
            <div className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]">
              {assignError}
            </div>
          )}
          {eligibleCardsQuery.isLoading ? (
            <div className="flex items-center gap-2 py-4 text-xs text-[#3B475B]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading available NFC cards...
            </div>
          ) : eligibleCards.length === 0 ? (
            <div className="space-y-3 rounded-xl bg-[#f7f7f5] p-4 text-center">
              <div className="text-xs font-medium text-[#111111]">
                No available NFC cards in your inventory
              </div>
              <Link
                to="/dashboard/nfc-shop"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Purchase NFC Cards
              </Link>
            </div>
          ) : (
            <>
              <select
                value={selectedCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
                className="h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
              >
                <option value="">Select an available NFC card...</option>
                {eligibleCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cardCode || c.id} ({c.material})
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignMember(null)}
                  className="h-10 rounded-lg bg-[#F3F4F6] px-4 text-xs font-medium text-[#111111]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedCardId || assignCardMutation.isPending}
                  onClick={() => assignCardMutation.mutate()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white disabled:opacity-40"
                >
                  {assignCardMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Assign Card
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Link Existing Profile Modal */}
      <Modal
        open={Boolean(linkMember)}
        onClose={() => setLinkMember(null)}
        title={`Link Profile · ${linkMember?.fullName || ''}`}
        size="sm"
      >
        <div className="space-y-4">
          {linkError && (
            <div className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]">
              {linkError}
            </div>
          )}
          <select
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            className="h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
          >
            <option value="">Select a profile...</option>
            {userProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName} (/{p.slug})
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLinkMember(null)}
              className="h-10 rounded-lg bg-[#F3F4F6] px-4 text-xs font-medium text-[#111111]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedProfileId || linkProfileMutation.isPending}
              onClick={() => linkProfileMutation.mutate()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white disabled:opacity-40"
            >
              {linkProfileMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <UserCheck className="h-3.5 w-3.5" />
              Link Profile
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
