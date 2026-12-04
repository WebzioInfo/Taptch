import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Headphones, Plus, MessageSquare, Send, X, AlertCircle, Search, UserCheck } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { AdminPageHeader } from '../../components/common/AdminPageHeader';
import { DataTable, type ColumnDef } from '../../components/ui/data-table';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';
import { ModalContentSkeleton } from '../../components/ui/loading';
import { SUPPORT_CATEGORIES } from '../SupportPage';

interface CustomerSearchResult {
  id: string;
  name: string | null;
  email: string;
  phoneNumber?: string | null;
  accountType?: string | null;
  systemRole?: string | null;
  status?: string | null;
}

interface CustomerContextResponse {
  orders: Array<{ id: string; orderNumber: string; orderStatus: string }>;
  cards: Array<{ id: string; cardCode: string | null; productName: string | null; status: string }>;
}

interface TicketRow {
  id: string;
  ticketNumber: string;
  userId: string | null;
  orderId?: string | null;
  cardId?: string | null;
  subject: string;
  category: string;
  priority: string;
  status: string;
  unreadForAdmin?: boolean;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
  userName: string | null;
  userEmail: string | null;
  userPhone?: string | null;
  accountType?: string | null;
}

interface TicketsResponse {
  items: TicketRow[];
  total: number;
  page: number;
  pageSize: number;
  stats?: {
    total: number;
    open: number;
    inProgress: number;
    awaitingCustomer: number;
    awaitingSupport: number;
    resolved: number;
    unreadAdminCount: number;
  };
}

interface TicketDetailResponse {
  ticket: TicketRow;
  messages: Array<{
    id: string;
    senderId: string | null;
    senderRole: string;
    senderName: string | null;
    message: string;
    createdAt: string;
  }>;
  relatedOrder?: {
    id: string;
    orderNumber: string;
    orderStatus: string;
    paymentStatus: string;
    totalAmount: number;
  } | null;
  relatedCard?: {
    id: string;
    cardCode: string | null;
    productName: string | null;
    status: string;
  } | null;
}

export function AdminTicketsPage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSearchResult | null>(null);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [orderId, setOrderId] = useState('');
  const [cardId, setCardId] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const [createFormError, setCreateFormError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const customersQuery = useQuery<CustomerSearchResult[]>({
    queryKey: ['admin-ticket-customers', customerSearch],
    queryFn: () => {
      const params = new URLSearchParams();
      if (customerSearch.trim()) params.set('q', customerSearch.trim());
      return ApiClient.get<CustomerSearchResult[]>(`/api/v1/admin/tickets/customers?${params.toString()}`);
    },
    enabled: createOpen,
  });

  const customerContextQuery = useQuery<CustomerContextResponse>({
    queryKey: ['admin-ticket-customer-context', selectedCustomer?.id],
    queryFn: () =>
      ApiClient.get<CustomerContextResponse>(
        `/api/v1/admin/tickets/customers/${encodeURIComponent(selectedCustomer!.id)}/context`,
      ),
    enabled: createOpen && Boolean(selectedCustomer?.id),
  });

  const { data, isLoading, isError, error } = useQuery<TicketsResponse>({
    queryKey: ['admin-tickets', q, statusFilter, priorityFilter, page],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (priorityFilter !== 'ALL') params.set('priority', priorityFilter);
      params.set('page', String(page));
      params.set('pageSize', '20');
      return ApiClient.get<TicketsResponse>(`/api/v1/admin/tickets?${params.toString()}`);
    },
  });

  const detailQuery = useQuery<TicketDetailResponse>({
    queryKey: ['admin-ticket-detail', selectedTicketId],
    queryFn: () => ApiClient.get<TicketDetailResponse>(`/api/v1/admin/tickets/${selectedTicketId}`),
    enabled: Boolean(selectedTicketId),
  });

  const resetCreateModal = () => {
    setCreateOpen(false);
    setCustomerSearch('');
    setSelectedCustomer(null);
    setSubject('');
    setCategory('general');
    setOrderId('');
    setCardId('');
    setInitialMessage('');
    setCreateFormError(null);
  };

  const createMutation = useMutation({
    mutationFn: () =>
      ApiClient.post('/api/v1/admin/tickets', {
        userId: selectedCustomer?.id,
        subject: subject.trim(),
        category,
        message: initialMessage.trim(),
        orderId: orderId || undefined,
        cardId: cardId || undefined,
      }),
    onSuccess: () => {
      setErrorMsg(null);
      resetCreateModal();
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
    },
    onError: (err: Error) => {
      setCreateFormError(err.message || 'Failed to create ticket.');
      setErrorMsg(err.message || 'Failed to create ticket.');
    },
  });

  const handleCreateSubmit = () => {
    if (!selectedCustomer) {
      setCreateFormError('Please search and select a customer before creating a ticket.');
      return;
    }
    if (subject.trim().length < 3) {
      setCreateFormError('Subject must be at least 3 characters.');
      return;
    }
    if (!category) {
      setCreateFormError('Please select a category.');
      return;
    }
    if (initialMessage.trim().length < 3) {
      setCreateFormError('Description must be at least 3 characters.');
      return;
    }
    setCreateFormError(null);
    createMutation.mutate();
  };

  const replyMutation = useMutation({
    mutationFn: () =>
      ApiClient.post(`/api/v1/admin/tickets/${selectedTicketId}/reply`, {
        message: replyText.trim(),
      }),
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['admin-ticket-detail', selectedTicketId] });
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
    },
    onError: (err: Error) => setErrorMsg(err.message || 'Failed to send reply.'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      ApiClient.patch(`/api/v1/admin/tickets/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-ticket-detail', selectedTicketId] });
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
    },
    onError: (err: Error) => setErrorMsg(err.message || 'Failed to update ticket status.'),
  });

  const columns: ColumnDef<TicketRow>[] = [
    {
      key: 'ticketNumber',
      header: 'Ticket',
      render: (t) => (
        <div>
          <div className="font-mono font-semibold text-[var(--ink)]">{t.ticketNumber}</div>
          <div className="text-[11px] text-[var(--ink-muted)] truncate max-w-[240px]">
            {t.subject}
          </div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (t) => (
        <div>
          <div className="font-medium text-[var(--ink)]">{t.userName || 'Customer'}</div>
          <div className="text-[11px] text-[var(--ink-muted)]">{t.userEmail || '—'}</div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => (
        <StatusBadge
          status={t.priority === 'urgent' || t.priority === 'high' ? 'failed' : t.priority === 'medium' ? 'pending' : 'inactive'}
          label={t.priority.toUpperCase()}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      render: (t) => (
        <span className="text-[var(--ink-muted)]">
          {new Date(t.updatedAt).toLocaleDateString('en-IN')}
        </span>
      ),
    },
  ];

  return (
      <div className="w-full space-y-5">
        <AdminPageHeader
          title="Support Tickets"
          subtitle="Track customer inquiries, reply to threads, and update ticket resolution status"
          action={
            <Button variant="accent" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4 mr-1" />
              New Ticket
            </Button>
          }
        />

        {data?.stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
              <div className="text-[11px] text-[var(--ink-muted)]">Total</div>
              <div className="text-base font-bold text-[var(--ink)]">{data.stats.total}</div>
            </div>
            <div className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
              <div className="text-[11px] text-[var(--ink-muted)]">Open</div>
              <div className="text-base font-bold text-[var(--ink)]">{data.stats.open}</div>
            </div>
            <div className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
              <div className="text-[11px] text-[var(--ink-muted)]">In Progress</div>
              <div className="text-base font-bold text-[var(--ink)]">{data.stats.inProgress}</div>
            </div>
            <div className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
              <div className="text-[11px] text-[var(--ink-muted)]">Awaiting Admin</div>
              <div className="text-base font-bold text-[var(--accent-text)]">{data.stats.awaitingSupport}</div>
            </div>
            <div className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
              <div className="text-[11px] text-[var(--ink-muted)]">Awaiting Customer</div>
              <div className="text-base font-bold text-[var(--ink)]">{data.stats.awaitingCustomer}</div>
            </div>
            <div className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
              <div className="text-[11px] text-[var(--ink-muted)]">Resolved</div>
              <div className="text-base font-bold text-emerald-500">{data.stats.resolved}</div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isError && (
          <div className="p-4 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)]">
            {(error as Error)?.message || 'Failed to load support tickets.'}
          </div>
        )}

        <DataTable
          columns={columns}
          data={data?.items ?? []}
          loading={isLoading}
          keyExtractor={(t) => t.id}
          searchValue={q}
          onSearchChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          searchPlaceholder="Search ticket number, subject, or customer..."
          filters={[
            {
              key: 'status',
              value: statusFilter,
              onChange: (v) => {
                setStatusFilter(v);
                setPage(1);
              },
              options: [
                { label: 'All Statuses', value: 'ALL' },
                { label: 'Open', value: 'open' },
                { label: 'In Progress', value: 'in_progress' },
                { label: 'Awaiting Support', value: 'awaiting_support' },
                { label: 'Awaiting Customer', value: 'awaiting_customer' },
                { label: 'Resolved', value: 'resolved' },
                { label: 'Closed', value: 'closed' },
              ],
            },
            {
              key: 'priority',
              value: priorityFilter,
              onChange: (v) => {
                setPriorityFilter(v);
                setPage(1);
              },
              options: [
                { label: 'All Priorities', value: 'ALL' },
                { label: 'Low', value: 'low' },
                { label: 'Medium', value: 'medium' },
                { label: 'High', value: 'high' },
                { label: 'Urgent', value: 'urgent' },
              ],
            },
          ]}
          page={page}
          pageSize={data?.pageSize ?? 20}
          total={data?.total ?? 0}
          onPageChange={setPage}
          emptyIcon={<Headphones className="w-7 h-7" />}
          emptyTitle="No support tickets found"
          emptyDescription="There are no open or matching support tickets right now."
          emptyAction={
            <Button variant="accent" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4 mr-1" />
              Create first ticket
            </Button>
          }
          rowActions={(t) => (
            <Button variant="secondary" size="sm" onClick={() => setSelectedTicketId(t.id)}>
              <MessageSquare className="w-3.5 h-3.5 mr-1" />
              Open
            </Button>
          )}
        />

        {/* Ticket Thread Modal */}
        {selectedTicketId && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="w-full max-w-xl rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border)] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ink)]">
                    {detailQuery.data?.ticket.ticketNumber || 'Support Ticket'}
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {detailQuery.data?.ticket.subject}
                  </p>
                </div>
                <button type="button" onClick={() => setSelectedTicketId(null)}>
                  <X className="w-4 h-4 text-[var(--ink-muted)]" />
                </button>
              </div>

              {detailQuery.isLoading || !detailQuery.data ? (
                <div className="p-5">
                  <ModalContentSkeleton rows={4} />
                </div>
              ) : (
                <>
                  <div className="px-5 py-3 border-b border-[var(--border)] bg-[var(--bg-raised)] space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={detailQuery.data.ticket.status} />
                        <span className="font-semibold text-[var(--ink)]">
                          {detailQuery.data.ticket.userName || detailQuery.data.ticket.userEmail}
                        </span>
                        {detailQuery.data.ticket.userEmail && (
                          <span className="text-[var(--ink-muted)]">({detailQuery.data.ticket.userEmail})</span>
                        )}
                      </div>
                      <select
                        value={detailQuery.data.ticket.status}
                        disabled={statusMutation.isPending}
                        onChange={(e) =>
                          statusMutation.mutate({
                            id: detailQuery.data.ticket.id,
                            status: e.target.value,
                          })
                        }
                        className="px-2.5 py-1 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px] text-xs"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="awaiting_support">Awaiting Support</option>
                        <option value="awaiting_customer">Awaiting Customer</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                    {(detailQuery.data.relatedOrder || detailQuery.data.relatedCard) && (
                      <div className="flex flex-wrap gap-4 text-[11px] text-[var(--ink-muted)]">
                        {detailQuery.data.relatedOrder && (
                          <span>
                            Order: <strong className="font-mono text-[var(--ink)]">#{detailQuery.data.relatedOrder.orderNumber}</strong> ({detailQuery.data.relatedOrder.orderStatus})
                          </span>
                        )}
                        {detailQuery.data.relatedCard && (
                          <span>
                            NFC Card: <strong className="font-mono text-[var(--ink)]">{detailQuery.data.relatedCard.cardCode || detailQuery.data.relatedCard.id}</strong> ({detailQuery.data.relatedCard.status})
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-3">
                    {
                      detailQuery.data.messages.map((m) => {
                        const isUser = m.senderRole === 'user';
                        return (
                          <div
                            key={m.id}
                            className={`p-3 rounded-[10px] border space-y-1 text-xs ${isUser
                              ? 'border-[var(--border)] bg-[var(--bg-raised)] mr-6'
                              : 'border-[var(--accent)]/40 bg-amber-500/5 ml-6'
                              }`}
                          >
                            <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                              <span className="font-semibold text-[var(--ink)]">
                                {isUser ? m.senderName || 'Customer' : `${m.senderName || 'Taptch Support'} (Support)`}
                              </span>
                              <span>{new Date(m.createdAt).toLocaleString('en-IN')}</span>
                            </div>
                            <p className="text-[var(--ink)] whitespace-pre-wrap">{m.message}</p>
                          </div>
                        );
                      })}
                  </div>

                  <div className="p-4 border-t border-[var(--border)] flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply to the customer..."
                      className="flex-1 px-3 py-2 text-xs bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                    />
                    <Button
                      variant="accent"
                      size="sm"
                      loading={replyMutation.isPending}
                      loadingText="Sending..."
                      disabled={!replyText.trim()}
                      onClick={() => replyMutation.mutate()}
                    >
                      <Send className="w-3.5 h-3.5 mr-1" />
                      Reply
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Create Ticket Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border)] p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--ink)]">Create Support Ticket</h3>
                <button type="button" onClick={resetCreateModal} aria-label="Close modal">
                  <X className="w-4 h-4 text-[var(--ink-muted)]" />
                </button>
              </div>

              {createFormError && (
                <div className="p-2.5 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createFormError}</span>
                </div>
              )}

              <div className="space-y-3 text-xs">
                {/* Mandatory Searchable Customer Selector */}
                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">
                    Select Customer *
                  </label>
                  {selectedCustomer ? (
                    <div className="p-2.5 rounded-[8px] border border-[var(--accent)] bg-amber-500/5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                          <UserCheck className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                          <span className="truncate">{selectedCustomer.name || 'Unnamed Customer'}</span>
                          {selectedCustomer.accountType && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] uppercase bg-[var(--bg-raised)] border border-[var(--border)] text-[var(--ink-muted)]">
                              {selectedCustomer.accountType}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                          {selectedCustomer.email}
                          {selectedCustomer.phoneNumber ? ` · ${selectedCustomer.phoneNumber}` : ''}
                          {` · ID: ${selectedCustomer.id.slice(0, 12)}`}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSelectedCustomer(null);
                          setOrderId('');
                          setCardId('');
                        }}
                      >
                        Change
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--ink-muted)]" />
                        <input
                          type="text"
                          value={customerSearch}
                          onChange={(e) => setCustomerSearch(e.target.value)}
                          placeholder="Search by customer name, email, phone, or user ID..."
                          className="w-full pl-8 pr-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                        />
                      </div>
                      <div className="max-h-40 overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--bg-raised)] divide-y divide-[var(--border)]">
                        {customersQuery.isLoading ? (
                          <div className="p-2.5 text-[var(--ink-muted)]">Searching customers...</div>
                        ) : (customersQuery.data ?? []).length === 0 ? (
                          <div className="p-2.5 text-[var(--ink-muted)]">No matching customers found.</div>
                        ) : (
                          (customersQuery.data ?? []).map((cust) => (
                            <button
                              key={cust.id}
                              type="button"
                              onClick={() => {
                                setSelectedCustomer(cust);
                                setOrderId('');
                                setCardId('');
                                setCreateFormError(null);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-[var(--bg-surface)] transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-[var(--ink)] truncate">
                                  {cust.name || 'Unnamed Customer'}
                                </span>
                                <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--ink-muted)] shrink-0">
                                  {cust.accountType || 'personal'}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                {cust.email}
                                {cust.phoneNumber ? ` · ${cust.phoneNumber}` : ''}
                                {` · ${cust.id.slice(0, 12)}`}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Subject *</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief summary of the issue"
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  >
                    {SUPPORT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCustomer && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-medium text-[var(--ink)] mb-1">
                        Related Order (Optional)
                      </label>
                      <select
                        value={orderId}
                        onChange={(e) => setOrderId(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                      >
                        <option value="">None</option>
                        {(customerContextQuery.data?.orders ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            #{o.orderNumber} ({o.orderStatus})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-[var(--ink)] mb-1">
                        Related NFC Card (Optional)
                      </label>
                      <select
                        value={cardId}
                        onChange={(e) => setCardId(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                      >
                        <option value="">None</option>
                        {(customerContextQuery.data?.cards ?? []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.cardCode || c.id.slice(0, 8)} ({c.productName || 'NFC Card'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Description *</label>
                  <textarea
                    rows={4}
                    value={initialMessage}
                    onChange={(e) => setInitialMessage(e.target.value)}
                    placeholder="Describe the issue..."
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={resetCreateModal}>
                  Cancel
                </Button>
                <Button
                  variant="accent"
                  size="sm"
                  loading={createMutation.isPending}
                  loadingText="Creating..."
                  disabled={
                    createMutation.isPending ||
                    !selectedCustomer ||
                    subject.trim().length < 3 ||
                    initialMessage.trim().length < 3
                  }
                  onClick={handleCreateSubmit}
                >
                  Create Ticket
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
      );
}
