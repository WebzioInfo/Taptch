import { ApiClient } from './api';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  phoneNumber: string | null;
  phoneNumberVerified: boolean;
  place: string | null;
  business: string | null;
  accountType: 'personal' | 'business' | null;
  systemRole: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateUserProfilePayload {
  name: string;
  phoneNumber?: string | null;
  place?: string | null;
  business?: string | null;
}

export function fetchUserProfile(): Promise<UserProfile> {
  return ApiClient.get<UserProfile>('/api/v1/profile');
}

export function updateUserProfile(payload: UpdateUserProfilePayload): Promise<UserProfile> {
  return ApiClient.patch<UserProfile>('/api/v1/profile', payload);
}

export function uploadUserProfileImage(file: File): Promise<UserProfile> {
  const formData = new FormData();
  formData.append('file', file);
  return ApiClient.postFormData<UserProfile>('/api/v1/profile/image', formData);
}

export function removeUserProfileImage(): Promise<UserProfile> {
  return ApiClient.delete<UserProfile>('/api/v1/profile/image');
}

export function requestUserEmailChange(newEmail: string): Promise<{
  ok: boolean;
  pendingEmail: string;
  expiresInMinutes: number;
}> {
  return ApiClient.post('/api/v1/profile/email-change/request', { newEmail });
}

export function verifyUserEmailChange(newEmail: string, code: string): Promise<UserProfile> {
  return ApiClient.post<UserProfile>('/api/v1/profile/email-change/verify', { newEmail, code });
}
