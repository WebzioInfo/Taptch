import React, { useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, User as UserIcon } from 'lucide-react';

export interface ProfileDropdownUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export interface ProfileDropdownProps {
  user: ProfileDropdownUser;
  onLogout: () => void;
  showDashboardItem?: boolean;
  dashboardTo?: string;
  profileLabel?: string;
  triggerAriaLabel?: string;
  triggerClassName?: string;
  triggerSizeClassName?: string;
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
}

export function getUserInitials(name?: string | null): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  return cleaned
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function UserAvatarCircle({
  name,
  image,
  sizeClassName = 'w-9 h-9',
  textClassName = 'text-xs font-medium',
  fallbackClassName = 'bg-[#202C3F] text-[#ffffff]',
}: {
  name?: string | null;
  image?: string | null;
  sizeClassName?: string;
  textClassName?: string;
  fallbackClassName?: string;
}) {
  const [imgError, setImgError] = useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [image]);

  if (image && !imgError) {
    return (
      <img
        src={image}
        alt={name ? `${name} avatar` : 'User avatar'}
        onError={() => setImgError(true)}
        className={`${sizeClassName} rounded-full object-cover shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${sizeClassName} ${fallbackClassName} ${textClassName} rounded-full inline-flex items-center justify-center shrink-0 select-none`}
    >
      {getUserInitials(name)}
    </span>
  );
}

export function workspaceLinkLabel(destination: string) {
  if (destination === '/admin') return 'Administration';
  if (destination === '/admin/tickets') return 'Support tickets';
  return 'Profiles';
}

export function ProfileDropdown({
  user,
  onLogout,
  showDashboardItem = false,
  dashboardTo = '/dashboard',
  profileLabel = 'Go to Profile',
  triggerAriaLabel = 'Open account menu',
  triggerClassName = 'rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202C3F] focus-visible:ring-offset-2 cursor-pointer',
  triggerSizeClassName = 'w-9 h-9',
  align = 'end',
  sideOffset = 10,
}: ProfileDropdownProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const displayName = user.name?.trim() || 'My Account';
  const displayEmail = user.email?.trim() || '';

  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={triggerAriaLabel}
          className={`inline-flex items-center justify-center overflow-hidden transition-opacity hover:opacity-90 ${triggerSizeClassName} ${triggerClassName}`}
        >
          <UserAvatarCircle
            name={displayName}
            image={user.image}
            sizeClassName="w-full h-full"
          />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={sideOffset}
          collisionPadding={12}
          className="z-[100] w-[264px] max-w-[calc(100vw-24px)] rounded-2xl bg-white border border-[#DCE2EA] shadow-xl p-1.5 text-[#202C3F] font-['Geist',sans-serif] animate-in fade-in-0 zoom-in-95"
        >
          <div className="flex items-center gap-3 px-2.5 py-2.5 border-b border-[#E5E7EB]">
            <UserAvatarCircle
              name={displayName}
              image={user.image}
              sizeClassName="w-10 h-10"
              textClassName="text-xs font-semibold"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[#202C3F] truncate leading-tight">
                {displayName}
              </p>
              {displayEmail && (
                <p className="text-[12px] text-[#5F6178] truncate mt-0.5 leading-tight">
                  {displayEmail}
                </p>
              )}
            </div>
          </div>

          <div className="py-1 space-y-0.5">
            {showDashboardItem && (
              <DropdownMenu.Item
                onSelect={() => {
                  setOpen(false);
                  navigate(dashboardTo);
                }}
                className="flex items-center gap-2.5 px-2.5 min-h-[40px] rounded-xl text-[13px] font-medium text-[#202C3F] hover:bg-[#F3F4F6] focus:bg-[#F3F4F6] focus:outline-none cursor-pointer transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 text-[#5F6178] shrink-0" />
                <span>{workspaceLinkLabel(dashboardTo)}</span>
              </DropdownMenu.Item>
            )}

            <DropdownMenu.Item
              onSelect={() => {
                setOpen(false);
                navigate('/profile');
              }}
              className="flex items-center gap-2.5 px-2.5 min-h-[40px] rounded-xl text-[13px] font-medium text-[#202C3F] hover:bg-[#F3F4F6] focus:bg-[#F3F4F6] focus:outline-none cursor-pointer transition-colors"
            >
              <UserIcon className="w-4 h-4 text-[#5F6178] shrink-0" />
              <span>{profileLabel}</span>
            </DropdownMenu.Item>
          </div>

          <div className="pt-1 border-t border-[#E5E7EB]">
            <DropdownMenu.Item
              onSelect={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex items-center gap-2.5 px-2.5 min-h-[40px] rounded-xl text-[13px] font-medium text-[#ba1a1a] hover:bg-[#fef2f2] focus:bg-[#fef2f2] focus:outline-none cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Logout</span>
            </DropdownMenu.Item>
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
