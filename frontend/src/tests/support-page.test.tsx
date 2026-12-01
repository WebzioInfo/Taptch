// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SupportPage } from '../pages/SupportPage';
import { ApiClient } from '../services/api';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

  function renderWithQuery(ui: React.ReactElement, initialEntries: string[] = ['/support']) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    act(() => {
      root.render(
          <MemoryRouter initialEntries={initialEntries}>
            <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
          </MemoryRouter>,
          );
  });
}

          async function flush() {
            await act(async () => {
              await new Promise((r) => setTimeout(r, 20));
            });
}

describe('Customer SupportPage — Two-Way Ticket Conversation', () => {
            beforeEach(() => {
              vi.restoreAllMocks();
              container = document.createElement('div');
              document.body.appendChild(container);
              root = createRoot(container);
            });

  afterEach(() => {
            act(() => {
              root.unmount();
            });
          container.remove();
  });

  it('lists tickets with stats, opens conversation, and sends customer reply', async () => {
            vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
              if (url.startsWith('/api/v1/tickets/tkt_1')) {
                return {
                  ticket: {
                    id: 'tkt_1',
                    ticketNumber: 'TKT-ABC123',
                    subject: 'Order delivery question',
                    category: 'delivery',
                    priority: 'medium',
                    status: 'awaiting_customer',
                    createdAt: '2026-11-30T10:00:00.000Z',
                    updatedAt: '2026-11-30T10:05:00.000Z',
                  },
                  messages: [
                    {
                      id: 'm1',
                      senderId: 'u1',
                      senderRole: 'user',
                      senderName: 'Asha',
                      message: 'When will my card ship?',
                      createdAt: '2026-11-30T10:00:00.000Z',
                    },
                    {
                      id: 'm2',
                      senderId: 'adm1',
                      senderRole: 'support_admin',
                      senderName: 'Support Agent',
                      message: 'It ships today via BlueDart!',
                      createdAt: '2026-11-30T10:05:00.000Z',
                    },
                  ],
                };
              }
              return {
                items: [
                  {
                    id: 'tkt_1',
                    ticketNumber: 'TKT-ABC123',
                    subject: 'Order delivery question',
                    category: 'delivery',
                    priority: 'medium',
                    status: 'awaiting_customer',
                    unreadForCustomer: true,
                    createdAt: '2026-11-30T10:00:00.000Z',
                    updatedAt: '2026-11-30T10:05:00.000Z',
                    latestMessage: {
                      message: 'It ships today via BlueDart!',
                      senderRole: 'support_admin',
                      createdAt: '2026-11-30T10:05:00.000Z',
                    },
                  },
                ],
                stats: {
                  total: 1,
                  open: 0,
                  awaitingSupport: 0,
                  awaitingCustomer: 1,
                  resolved: 0,
                  closed: 0,
                  unreadCount: 1,
                },
              };
            });

          const postSpy = vi.spyOn(ApiClient, 'post').mockResolvedValueOnce({success: true });

          renderWithQuery(<SupportPage />);
          await flush();

          expect(container.textContent).toContain('Support');
          expect(container.textContent).toContain('TKT-ABC123');
          expect(container.textContent).toContain('Awaiting your reply');

    const ticketBtn = Array.from(container.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('TKT-ABC123'),
          );
          expect(ticketBtn).toBeTruthy();
    act(() => {
            ticketBtn!.click();
    });
          await flush();

          const dialog = document.body.querySelector('[role="dialog"]');
          expect(dialog).toBeTruthy();
          expect(dialog?.textContent).toContain('When will my card ship?');
          expect(dialog?.textContent).toContain('It ships today via BlueDart!');

          const textarea = dialog!.querySelector('textarea') as HTMLTextAreaElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype,
          'value',
          )?.set;
          setter?.call(textarea, 'Thank you!');
          textarea.dispatchEvent(new Event('input', {bubbles: true }));
          textarea.dispatchEvent(new Event('change', {bubbles: true }));
    });

    const sendBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Send Reply'),
          );
          expect(sendBtn).toBeTruthy();
    act(() => {
            sendBtn!.click();
    });
          await flush();

          expect(postSpy).toHaveBeenCalledWith('/api/v1/tickets/tkt_1/reply', {
            message: 'Thank you!',
    });
  });

  it('omits priority and customer selector in customer Create Ticket modal and opens direct ticket URL', async () => {
            vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
              if (url.startsWith('/api/v1/tickets/tkt_1')) {
                return {
                  ticket: {
                    id: 'tkt_1',
                    ticketNumber: 'TKT-DIRECT',
                    subject: 'Direct URL ticket',
                    category: 'order',
                    priority: 'medium',
                    status: 'open',
                    createdAt: '2026-11-30T10:00:00.000Z',
                    updatedAt: '2026-11-30T10:05:00.000Z',
                  },
                  messages: [
                    {
                      id: 'm1',
                      senderId: 'u1',
                      senderRole: 'user',
                      senderName: 'Asha',
                      message: 'Direct URL message body',
                      createdAt: '2026-11-30T10:00:00.000Z',
                    },
                  ],
                };
              }
              if (url === '/api/v1/orders' || url === '/api/v1/cards/my-cards') {
                return [];
              }
              return {
                items: [],
                stats: { total: 0, open: 0, awaitingSupport: 0, awaitingCustomer: 0, resolved: 0, closed: 0, unreadCount: 0 },
              };
            });

          // 1. Direct ticket URL (?ticket=tkt_1) opens conversation automatically
          renderWithQuery(<SupportPage />, ['/support?ticket=tkt_1']);
          await flush();

          const detailDialog = document.body.querySelector('[role="dialog"]');
          expect(detailDialog?.textContent).toContain('TKT-DIRECT');
          expect(detailDialog?.textContent).toContain('Direct URL message body');

          // Close detail modal & open New Support Ticket modal
          const closeBtn = detailDialog?.querySelector('button[aria-label="Close modal"]') as HTMLButtonElement | null;
          if (closeBtn) {
            act(() => closeBtn.click());
          await flush();
    }

    const newTicketBtn = Array.from(container.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('New Support Ticket'),
          );
          expect(newTicketBtn).toBeTruthy();
    act(() => {
            newTicketBtn!.click();
    });
          await flush();

          const createDialog = document.body.querySelector('[role="dialog"]');
          expect(createDialog?.textContent).toContain('Subject *');
          expect(createDialog?.textContent).toContain('Category *');
          expect(createDialog?.textContent).toContain('Related Order (Optional)');
          expect(createDialog?.textContent).toContain('Related NFC Card (Optional)');
          expect(createDialog?.textContent).toContain('Description *');
          expect(createDialog?.textContent).not.toContain('Priority');
          expect(createDialog?.textContent).not.toContain('Select Customer');
  });
});
