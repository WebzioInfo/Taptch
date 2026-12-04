import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
} from 'lucide-react';
import { ApiClient } from '../services/api';
import {
  mapTicketStatus,
  SkeletonLines,
  StatusDot,
  UserModal,
} from '../components/user/UserPrimitives';

export const SUPPORT_CATEGORIES = [
  { value: 'order', label: 'Order Issues' },
  { value: 'payment', label: 'Payment Issues' },
  { value: 'delivery', label: 'Delivery & Shipping' },
  { value: 'card', label: 'NFC Card Issues' },
  { value: 'activation', label: 'Card Activation & Assignment' },
  { value: 'profile', label: 'Profile Creation & Editing' },
  { value: 'account', label: 'Account & Login' },
  { value: 'business', label: 'Business Account' },
  { value: 'billing', label: 'Subscription & Billing' },
  { value: 'technical', label: 'Technical Problems' },
  { value: 'refund', label: 'Refund & Cancellation' },
  { value: 'general', label: 'General Inquiries' },
  { value: 'other', label: 'Other Issues' },
] as const;

interface CustomerTicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  orderId?: string | null;
  cardId?: string | null;
  unreadForCustomer?: boolean;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
  latestMessage?: {
    message: string;
    senderRole: string;
    createdAt: string;
  } | null;
}

interface CustomerTicketsResponse {
  items: CustomerTicketRow[];
  stats: {
    total: number;
    open: number;
    awaitingSupport: number;
    awaitingCustomer: number;
    resolved: number;
    closed: number;
    unreadCount: number;
  };
}

interface CustomerTicketDetailResponse {
  ticket: CustomerTicketRow;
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
    totalAmount: number;
  } | null;
  relatedCard?: {
    id: string;
    cardCode: string | null;
    productName: string | null;
    status: string;
  } | null;
}

export function SupportPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { ticketId: routeTicketId } = useParams<{ ticketId?: string }>();
  const [searchParams] = useSearchParams();
  const urlTicketId = routeTicketId || searchParams.get('ticket') || null;

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(urlTicketId);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (urlTicketId) {
      setSelectedTicketId(urlTicketId);
    }
  }, [urlTicketId]);

  const handleCloseTicketModal = () => {
    setSelectedTicketId(null);
    if (routeTicketId || searchParams.has('ticket')) {
      navigate('/support', { replace: true });
    }
  };

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [orderId, setOrderId] = useState('');
  const [cardId, setCardId] = useState('');
  const [message, setMessage] = useState('');
  const [replyText, setReplyText] = useState('');
  const [formErrors, setFormErrors] = useState<{ subject?: string; message?: string }>({});

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data, isLoading, isFetching, isError, error, refetch } =
    useQuery<CustomerTicketsResponse>({
      queryKey: ['my-support-tickets', q, statusFilter],
      queryFn: () => {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (statusFilter !== 'ALL') params.set('status', statusFilter);
        return ApiClient.get<CustomerTicketsResponse>(
          `/api/v1/tickets?${params.toString()}`,
        );
      },
    });

  const detailQuery = useQuery<CustomerTicketDetailResponse>({
    queryKey: ['my-support-ticket-detail', selectedTicketId],
    queryFn: () =>
      ApiClient.get<CustomerTicketDetailResponse>(`/api/v1/tickets/${selectedTicketId}`),
    enabled: Boolean(selectedTicketId),
    refetchInterval: selectedTicketId ? 20_000 : false,
  });

  const ordersQuery = useQuery<any[]>({
    queryKey: ['my-orders-for-support'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/orders'),
    enabled: createOpen,
  });

  const cardsQuery = useQuery<any[]>({
    queryKey: ['my-cards-for-support'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/cards/my-cards'),
    enabled: createOpen,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      ApiClient.post('/api/v1/tickets', {
        subject: subject.trim(),
        category,
        message: message.trim(),
        orderId: orderId || undefined,
        cardId: cardId || undefined,
      }),
    onSuccess: (res: any) => {
      setErrorMsg(null);
      setFormErrors({});
      setCreateOpen(false);
      setSubject('');
      setMessage('');
      setOrderId('');
      setCardId('');
      setSuccessMsg(`Support ticket ${res?.ticket?.ticketNumber || ''} created.`);
      queryClient.invalidateQueries({ queryKey: ['my-support-tickets'] });
      if (res?.ticket?.id) {
        setSelectedTicketId(res.ticket.id);
      }
    },
    onError: (err: Error) =>
      setErrorMsg(err.message || 'Failed to create support ticket.'),
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      ApiClient.post(`/api/v1/tickets/${selectedTicketId}/reply`, {
        message: replyText.trim(),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setReplyText('');
      setSuccessMsg('Reply sent to support.');
      queryClient.invalidateQueries({
        queryKey: ['my-support-ticket-detail', selectedTicketId],
      });
      queryClient.invalidateQueries({ queryKey: ['my-support-tickets'] });
    },
    onError: (err: Error) => setErrorMsg(err.message || 'Failed to send reply.'),
  });

  const reopenMutation = useMutation({
    mutationFn: () =>
      ApiClient.post(`/api/v1/tickets/${selectedTicketId}/reopen`, {}),
    onSuccess: () => {
      setErrorMsg(null);
      setSuccessMsg('Ticket reopened. You can add additional details below.');
      queryClient.invalidateQueries({
        queryKey: ['my-support-ticket-detail', selectedTicketId],
      });
      queryClient.invalidateQueries({ queryKey: ['my-support-tickets'] });
    },
    onError: (err: Error) => setErrorMsg(err.message || 'Failed to reopen ticket.'),
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { subject?: string; message?: string } = {};
    if (!subject.trim()) errs.subject = 'Enter a subject for your request.';
    if (!message.trim()) errs.message = 'Describe how we can help.';
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});
    createMutation.mutate();
  };

  const stats = data?.stats;
  const items = data?.items ?? [];

  const getCategoryLabel = (val: string) =>
    SUPPORT_CATEGORIES.find((c) => c.value === val)?.label || val;

  return (
    <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000]">
            Support
          </h1>
          <span className="font-label-caps text-[11px] uppercase tracking-[0.12em] text-[#5f5e61]">
            DESK &middot; ACTIVITY
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Refresh tickets"
            className="w-11 h-11 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] disabled:opacity-60 flex items-center justify-center text-[#000000] transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 ${isFetching && !isLoading ? 'animate-spin' : ''}`}
            />
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setFormErrors({});
              setCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Support Ticket</span>
          </button>
        </div>
      </div>

      {/* Stats Row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 pb-8 border-b border-[#e1e3e4]">
          {[
            { label: 'Total tickets', value: stats.total },
            { label: 'Open', value: stats.open },
            { label: 'Awaiting support', value: stats.awaitingSupport },
            { label: 'Awaiting your reply', value: stats.awaitingCustomer },
            { label: 'Resolved', value: stats.resolved + (stats.closed || 0) },
          ].map((st) => (
            <div key={st.label}>
              <p className="text-2xl font-semibold text-[#000000] tabular-nums">
                {st.value}
              </p>
              <p className="text-xs text-[#5f5e61] mt-1">{st.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-6 border-b border-[#e1e3e4]">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-[#5f5e61] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ticket ID or subject"
            aria-label="Search tickets"
            className="w-full h-10 pl-10 pr-4 rounded-full bg-[#edeeef] text-sm text-[#000000] placeholder:text-[#5f5e61] focus:outline-none focus:ring-1 focus:ring-[#000000]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter tickets by status"
          className="h-10 bg-transparent text-sm text-[#191c1d] focus:outline-none cursor-pointer"
        >
          <option value="ALL">All tickets</option>
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="awaiting_support">Awaiting support</option>
          <option value="awaiting_customer">Awaiting your reply</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {/* Inline Feedback */}
      <div aria-live="polite">
        {successMsg && (
          <p className="mt-4 text-xs font-medium text-[#1F7A4D]">{successMsg}</p>
        )}
      </div>

      {/* Ticket List */}
      <div className="mt-2">
        {isLoading ? (
          <SkeletonLines rows={4} />
        ) : isError ? (
          <div aria-live="polite" className="py-16 text-center">
            <p className="text-base font-medium text-[#000000] mb-1">
              Unable to load support tickets
            </p>
            <p className="text-sm text-[#5f5e61] mb-5">
              {error instanceof Error ? error.message : 'Please try again.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium cursor-pointer"
            >
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-20 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#edeeef] flex items-center justify-center text-[#000000] mx-auto mb-4">
              <MessageSquare className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-medium text-[#000000] mb-1.5">
              No support tickets yet
            </h2>
            <p className="text-sm text-[#5f5e61] mb-7">
              Need help with an order, NFC card, or your digital profile? Start a conversation.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-[44px] px-7 py-3 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium cursor-pointer"
            >
              New Support Ticket
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#e1e3e4]">
            {items.map((ticket) => {
              const st = mapTicketStatus(ticket.status);
              const updatedDate = new Date(
                ticket.updatedAt || ticket.createdAt,
              ).toLocaleDateString('en-IN');
              const createdDate = new Date(ticket.createdAt).toLocaleDateString('en-IN');

              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => setSelectedTicketId(ticket.id)}
                  className="w-full py-6 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#f3f4f5]/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#5f5e61]">
                      <span className="font-mono text-[#191c1d]">
                        {ticket.ticketNumber}
                      </span>
                      <span>{getCategoryLabel(ticket.category)}</span>
                      <StatusDot tone={st.tone} label={st.label} />
                    </div>
                    <p className="text-base font-medium text-[#000000] truncate">
                      {ticket.subject}
                    </p>
                    {ticket.latestMessage && (
                      <p className="text-xs text-[#5f5e61] truncate">
                        {ticket.latestMessage.senderRole === 'user' ? 'You' : 'Support'}:{' '}
                        {ticket.latestMessage.message}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-right">
                    <div className="text-xs text-[#5f5e61] tabular-nums">
                      <p>Updated {updatedDate}</p>
                      <p className="text-[11px] text-[#77777b]">Created {createdDate}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#5f5e61]" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Ticket Modal */}
      <UserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New support ticket"
        subtitle="Tell us what you need help with and our team will respond."
        maxWidthClass="max-w-[540px]"
      >
        <form onSubmit={handleCreateSubmit} noValidate className="space-y-5">
          <div>
            <label
              htmlFor="ticket-subject"
              className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] block mb-1"
            >
              Subject *
            </label>
            <input
              id="ticket-subject"
              type="text"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (formErrors.subject) setFormErrors((p) => ({ ...p, subject: undefined }));
              }}
              placeholder="Brief summary of your issue"
              className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] placeholder:text-[#c7c6ca] focus:outline-none"
            />
            {formErrors.subject && (
              <p className="mt-1 text-xs text-[#ba1a1a]">{formErrors.subject}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="ticket-category"
              className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] block mb-1"
            >
              Category *
            </label>
            <select
              id="ticket-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] focus:outline-none"
            >
              {SUPPORT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ticket-order"
                className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] block mb-1"
              >
                Related Order (Optional)
              </label>
              <select
                id="ticket-order"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] focus:outline-none"
              >
                <option value="">None</option>
                {(Array.isArray(ordersQuery.data) ? ordersQuery.data : []).map((ord) => (
                  <option key={ord.id} value={ord.id}>
                    #{ord.orderNumber || ord.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-card"
                className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] block mb-1"
              >
                Related NFC Card (Optional)
              </label>
              <select
                id="ticket-card"
                value={cardId}
                onChange={(e) => setCardId(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] focus:outline-none"
              >
                <option value="">None</option>
                {(Array.isArray(cardsQuery.data) ? cardsQuery.data : []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cardCode || c.productName || c.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ticket-description"
              className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] block mb-1"
            >
              Description *
            </label>
            <textarea
              id="ticket-description"
              rows={4}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (formErrors.message) setFormErrors((p) => ({ ...p, message: undefined }));
              }}
              placeholder="Include any helpful details..."
              className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] placeholder:text-[#c7c6ca] focus:outline-none resize-none"
            />
            {formErrors.message && (
              <p className="mt-1 text-xs text-[#ba1a1a]">{formErrors.message}</p>
            )}
          </div>

          <div aria-live="polite">
            {errorMsg && <p className="text-xs text-[#ba1a1a]">{errorMsg}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-[44px] px-7 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium disabled:opacity-50 flex items-center gap-2 cursor-pointer"
            >
              {createMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{createMutation.isPending ? 'Submitting…' : 'Submit ticket'}</span>
            </button>
          </div>
        </form>
      </UserModal>

      {/* Ticket Conversation Modal */}
      <UserModal
        open={Boolean(selectedTicketId)}
        onClose={handleCloseTicketModal}
        title={detailQuery.data?.ticket.subject || 'Ticket Conversation'}
        subtitle={
          detailQuery.data?.ticket
            ? `${detailQuery.data.ticket.ticketNumber} · ${getCategoryLabel(detailQuery.data.ticket.category)}`
            : undefined
        }
        maxWidthClass="max-w-[620px]"
      >
        {detailQuery.isLoading ? (
          <SkeletonLines rows={3} />
        ) : detailQuery.isError || !detailQuery.data ? (
          <p className="text-sm text-[#ba1a1a] py-4">
            Could not load this conversation. Please try again.
          </p>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <StatusDot
                tone={mapTicketStatus(detailQuery.data.ticket.status).tone}
                label={mapTicketStatus(detailQuery.data.ticket.status).label}
              />
              {mapTicketStatus(detailQuery.data.ticket.status).isResolved && (
                <button
                  type="button"
                  onClick={() => reopenMutation.mutate()}
                  disabled={reopenMutation.isPending}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#000000] underline underline-offset-4 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reopen ticket</span>
                </button>
              )}
            </div>

            {/* Messages */}
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {detailQuery.data.messages.map((m) => {
                const isUser = m.senderRole === 'user';
                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-4 text-sm ${
                      isUser
                        ? 'bg-[#000000] text-[#ffffff] ml-6'
                        : 'bg-[#eaebed] text-[#191c1d] mr-6'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] opacity-70 mb-1.5">
                      <span>{isUser ? 'You' : m.senderName || 'Support'}</span>
                      <span>
                        {new Date(m.createdAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{m.message}</p>
                  </div>
                );
              })}
            </div>

            {/* Reply Form */}
            {!mapTicketStatus(detailQuery.data.ticket.status).isResolved && (
              <div className="space-y-3 pt-2 border-t border-[#e1e3e4]">
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your reply..."
                  aria-label="Reply message"
                  className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] placeholder:text-[#c7c6ca] focus:outline-none resize-none"
                />

                <div aria-live="polite">
                  {errorMsg && <p className="text-xs text-[#ba1a1a]">{errorMsg}</p>}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!replyText.trim() || replyMutation.isPending}
                    onClick={() => replyMutation.mutate()}
                    className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium disabled:bg-[#e1e3e4] disabled:text-[#858384] flex items-center gap-2 cursor-pointer"
                  >
                    {replyMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>Send Reply</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </UserModal>
    </div>
  );
}
