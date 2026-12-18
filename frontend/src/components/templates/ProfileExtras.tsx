import { createContext, useContext, type ReactNode } from 'react';

export const ProfileExtrasContext = createContext<ReactNode>(null);

export function ProfileExtras() {
  return useContext(ProfileExtrasContext);
}
