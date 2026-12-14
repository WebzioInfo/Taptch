import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Check,
  Loader2,
  Mail,
  Pencil,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  fetchUserProfile,
  removeUserProfileImage,
  requestUserEmailChange,
  updateUserProfile,
  uploadUserProfileImage,
  verifyUserEmailChange,
  type UserProfile,
} from '../services/userProfile';
import { syncSessionUser } from '../lib/auth/client';
import { UserAvatarCircle } from '../components/common/ProfileDropdown';
import { SkeletonLines } from '../components/user/UserPrimitives';

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

interface ProfileFormState {
  name: string;
  phoneNumber: string;
  place: string;
  business: string;
}

function toFormState(profile: UserProfile): ProfileFormState {
  return {
    name: profile.name || '',
    phoneNumber: profile.phoneNumber || '',
    place: profile.place || '',
    business: profile.business || '',
  };
}

export function ProfilePage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<UserProfile>({
    queryKey: ['user-profile'],
    queryFn: fetchUserProfile,
  });

  // Image upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageFeedback, setImageFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Personal info edit state
  const [isEditing, setIsEditing] = useState(false);
  const [formState, setFormState] = useState<ProfileFormState>({
    name: '',
    phoneNumber: '',
    place: '',
    business: '',
  });
  const [formFeedback, setFormFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Verified email change state
  const [emailChangeOpen, setEmailChangeOpen] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailFeedback, setEmailFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (profile && !isEditing) {
      setFormState(toFormState(profile));
    }
  }, [profile, isEditing]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const applyUpdatedProfileToCaches = (updated: UserProfile) => {
    queryClient.setQueryData(['user-profile'], updated);
    syncSessionUser(queryClient, {
      name: updated.name,
      email: updated.email,
      image: updated.image,
      business: updated.business,
      accountType: updated.accountType,
    });
    queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });
  };

  const clearSelectedFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    setImageFeedback(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setImageFeedback({
        type: 'error',
        message: 'Unsupported format. Please choose a JPG, JPEG, PNG, or WebP image.',
      });
      event.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImageFeedback({
        type: 'error',
        message: 'Image size must be 5 MB or smaller.',
      });
      event.target.value = '';
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const uploadImageMutation = useMutation({
    mutationFn: (file: File) => uploadUserProfileImage(file),
    onSuccess: (updated) => {
      applyUpdatedProfileToCaches(updated);
      clearSelectedFile();
      setImageFeedback({
        type: 'success',
        message: 'Profile photo updated.',
      });
    },
    onError: (err: Error) => {
      setImageFeedback({
        type: 'error',
        message: err.message || 'Unable to upload profile photo. Please try again.',
      });
    },
  });

  const removeImageMutation = useMutation({
    mutationFn: () => removeUserProfileImage(),
    onSuccess: (updated) => {
      applyUpdatedProfileToCaches(updated);
      clearSelectedFile();
      setImageFeedback({
        type: 'success',
        message: 'Profile photo removed.',
      });
    },
    onError: (err: Error) => {
      setImageFeedback({
        type: 'error',
        message: err.message || 'Unable to remove profile photo.',
      });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: updateUserProfile,
    onSuccess: (updated) => {
      applyUpdatedProfileToCaches(updated);
      setFormState(toFormState(updated));
      setIsEditing(false);
      setFormFeedback({
        type: 'success',
        message: 'Personal information saved.',
      });
    },
    onError: (err: Error) => {
      setFormFeedback({
        type: 'error',
        message: err.message || 'Unable to save changes. Please check your details.',
      });
    },
  });

  const requestEmailMutation = useMutation({
    mutationFn: (nextEmail: string) => requestUserEmailChange(nextEmail),
    onSuccess: (res) => {
      setPendingEmail(res.pendingEmail);
      setEmailOtpCode('');
      setEmailFeedback({
        type: 'success',
        message: `Verification code sent to ${res.pendingEmail}.`,
      });
    },
    onError: (err: Error) => {
      setEmailFeedback({
        type: 'error',
        message: err.message || 'Could not send verification code.',
      });
    },
  });

  const verifyEmailMutation = useMutation({
    mutationFn: ({ nextEmail, code }: { nextEmail: string; code: string }) =>
      verifyUserEmailChange(nextEmail, code),
    onSuccess: (updated) => {
      applyUpdatedProfileToCaches(updated);
      setEmailChangeOpen(false);
      setPendingEmail(null);
      setNewEmailInput('');
      setEmailOtpCode('');
      setEmailFeedback({
        type: 'success',
        message: 'Email address verified and updated.',
      });
    },
    onError: (err: Error) => {
      setEmailFeedback({
        type: 'error',
        message: err.message || 'Verification failed. Check the 6-digit code and try again.',
      });
    },
  });

  const handleSavePersonalInfo = (event: React.FormEvent) => {
    event.preventDefault();
    setFormFeedback(null);

    const trimmedName = formState.name.trim();
    if (trimmedName.length < 2) {
      setFormFeedback({
        type: 'error',
        message: 'Full name must be at least 2 characters.',
      });
      return;
    }

    const trimmedPhone = formState.phoneNumber.trim();
    if (
      trimmedPhone.length > 0 &&
      (!/^[+\d\s().-]{6,24}$/.test(trimmedPhone) || trimmedPhone.replace(/\D/g, '').length < 6)
    ) {
      setFormFeedback({
        type: 'error',
        message: 'Enter a valid phone number.',
      });
      return;
    }

    updateProfileMutation.mutate({
      name: trimmedName,
      phoneNumber: trimmedPhone || null,
      place: formState.place.trim() || null,
      business: formState.business.trim() || null,
    });
  };

  const handleCancelEdit = () => {
    if (profile) {
      setFormState(toFormState(profile));
    }
    setFormFeedback(null);
    setIsEditing(false);
  };

  const isBusyImage = uploadImageMutation.isPending || removeImageMutation.isPending;

  return (
    <div className="min-h-full w-full px-4 sm:px-8 lg:px-12 py-6 sm:py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Page Header */}
        <header className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.025em] text-[#202C3F] leading-tight">
            Profile
          </h1>
          <p className="text-sm text-[#3B475B]">
            Manage your account photo and personal details.
          </p>
        </header>

        {isLoading ? (
          <div className="rounded-2xl bg-white border border-[#DCE2EA] p-6">
            <SkeletonLines rows={4} />
          </div>
        ) : isError || !profile ? (
          <div className="rounded-2xl bg-white border border-[#DCE2EA] p-6 space-y-3">
            <p className="text-sm font-medium text-[#ba1a1a]">
              {error instanceof Error ? error.message : 'Unable to load your profile.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center justify-center rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 min-h-[40px] hover:bg-[#151E2C] transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Profile Image Section */}
            <section
              aria-labelledby="profile-image-heading"
              className="rounded-2xl bg-white border border-[#DCE2EA] p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative shrink-0">
                    <UserAvatarCircle
                      name={profile.name}
                      image={previewUrl || profile.image}
                      sizeClassName="w-20 h-20"
                      textClassName="text-xl font-semibold"
                    />
                    <button
                      type="button"
                      disabled={isBusyImage}
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Choose profile photo"
                      className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-white border border-[#DCE2EA] shadow-sm flex items-center justify-center text-[#202C3F] hover:bg-[#F3F4F6] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="min-w-0">
                    <h2
                      id="profile-image-heading"
                      className="text-base font-semibold text-[#202C3F]"
                    >
                      Profile Photo
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5F6178] mt-0.5">
                      JPG, JPEG, PNG, or WebP. Maximum 5 MB.
                    </p>
                    {selectedFile && (
                      <p className="text-xs font-medium text-[#202C3F] mt-1 truncate">
                        Selected: {selectedFile.name}
                      </p>
                    )}
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleFileSelected}
                  className="sr-only"
                  aria-label="Upload profile photo"
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedFile ? (
                    <>
                      <button
                        type="button"
                        disabled={isBusyImage}
                        onClick={() => uploadImageMutation.mutate(selectedFile)}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 min-h-[42px] hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {uploadImageMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>
                          {uploadImageMutation.isPending ? 'Uploading...' : 'Save Photo'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusyImage}
                        onClick={clearSelectedFile}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white text-[#202C3F] text-sm font-medium px-4 min-h-[42px] hover:bg-[#F3F4F6] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        <span>Cancel</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusyImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 min-h-[42px] hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{profile.image ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>
                      {profile.image && (
                        <button
                          type="button"
                          disabled={isBusyImage}
                          onClick={() => removeImageMutation.mutate()}
                          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white text-[#ba1a1a] text-sm font-medium px-4 min-h-[42px] hover:bg-[#fef2f2] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {removeImageMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                          <span>
                            {removeImageMutation.isPending ? 'Removing...' : 'Remove'}
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {imageFeedback && (
                <div
                  role={imageFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`rounded-xl px-4 py-2.5 text-sm flex items-center gap-2 ${
                    imageFeedback.type === 'error'
                      ? 'bg-[#fef2f2] text-[#ba1a1a] border border-[#fecaca]'
                      : 'bg-[#f0fdf4] text-[#166534] border border-[#bbf7d0]'
                  }`}
                >
                  {imageFeedback.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
                  <span>{imageFeedback.message}</span>
                </div>
              )}
            </section>

            {/* Personal Information Section */}
            <section
              aria-labelledby="personal-info-heading"
              className="rounded-2xl bg-white border border-[#DCE2EA] p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
                <div>
                  <h2
                    id="personal-info-heading"
                    className="text-base font-semibold text-[#202C3F]"
                  >
                    Personal Information
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5F6178] mt-0.5">
                    Your account identity details across {profile.accountType || 'personal'} services.
                  </p>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormFeedback(null);
                      setIsEditing(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white text-[#202C3F] text-sm font-medium px-4 min-h-[40px] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleSavePersonalInfo} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-full-name"
                      className="block text-xs font-medium text-[#3B475B]"
                    >
                      Full Name
                    </label>
                    <input
                      id="profile-full-name"
                      type="text"
                      value={formState.name}
                      disabled={!isEditing || updateProfileMutation.isPending}
                      onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter your full name"
                      className="w-full min-h-[44px] rounded-xl border border-[#DCE2EA] bg-white px-3.5 text-sm text-[#202C3F] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#202C3F] disabled:bg-[#F8F9FB] disabled:text-[#3B475B]"
                    />
                  </div>

                  {/* Phone Number */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-phone"
                      className="block text-xs font-medium text-[#3B475B]"
                    >
                      Phone Number
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={formState.phoneNumber}
                      disabled={!isEditing || updateProfileMutation.isPending}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, phoneNumber: e.target.value }))
                      }
                      placeholder="e.g. +91 98765 43210"
                      className="w-full min-h-[44px] rounded-xl border border-[#DCE2EA] bg-white px-3.5 text-sm text-[#202C3F] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#202C3F] disabled:bg-[#F8F9FB] disabled:text-[#3B475B]"
                    />
                  </div>

                  {/* Location / Place */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-place"
                      className="block text-xs font-medium text-[#3B475B]"
                    >
                      Location
                    </label>
                    <input
                      id="profile-place"
                      type="text"
                      value={formState.place}
                      disabled={!isEditing || updateProfileMutation.isPending}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, place: e.target.value }))
                      }
                      placeholder="City, Country"
                      className="w-full min-h-[44px] rounded-xl border border-[#DCE2EA] bg-white px-3.5 text-sm text-[#202C3F] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#202C3F] disabled:bg-[#F8F9FB] disabled:text-[#3B475B]"
                    />
                  </div>

                  {/* Business / Company */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-business"
                      className="block text-xs font-medium text-[#3B475B]"
                    >
                      Company / Business
                    </label>
                    <input
                      id="profile-business"
                      type="text"
                      value={formState.business}
                      disabled={!isEditing || updateProfileMutation.isPending}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, business: e.target.value }))
                      }
                      placeholder="Optional"
                      className="w-full min-h-[44px] rounded-xl border border-[#DCE2EA] bg-white px-3.5 text-sm text-[#202C3F] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#202C3F] disabled:bg-[#F8F9FB] disabled:text-[#3B475B]"
                    />
                  </div>
                </div>

                {formFeedback && (
                  <div
                    role={formFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-xl px-4 py-2.5 text-sm flex items-center gap-2 ${
                      formFeedback.type === 'error'
                        ? 'bg-[#fef2f2] text-[#ba1a1a] border border-[#fecaca]'
                        : 'bg-[#f0fdf4] text-[#166534] border border-[#bbf7d0]'
                    }`}
                  >
                    {formFeedback.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
                    <span>{formFeedback.message}</span>
                  </div>
                )}

                {isEditing && (
                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={updateProfileMutation.isPending}
                      onClick={handleCancelEdit}
                      className="inline-flex items-center justify-center rounded-full border border-[#DCE2EA] bg-white text-[#202C3F] text-sm font-medium px-5 min-h-[44px] hover:bg-[#F3F4F6] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updateProfileMutation.isPending}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] text-white text-sm font-medium px-6 min-h-[44px] hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {updateProfileMutation.isPending && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      <span>
                        {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
                      </span>
                    </button>
                  </div>
                )}
              </form>

              {/* Email Address & Secure Verification Update */}
              <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#3B475B]">Email Address</span>
                      {profile.emailVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#f0fdf4] px-2 py-0.5 text-[11px] font-medium text-[#166534]">
                          <ShieldCheck className="w-3 h-3" />
                          Verified
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-[#202C3F] mt-1 break-all">
                      {profile.email}
                    </p>
                  </div>

                  {!emailChangeOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailFeedback(null);
                        setPendingEmail(null);
                        setNewEmailInput('');
                        setEmailOtpCode('');
                        setEmailChangeOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white text-[#202C3F] text-sm font-medium px-4 min-h-[40px] hover:bg-[#F3F4F6] transition-colors shrink-0 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Change Email</span>
                    </button>
                  )}
                </div>

                {emailChangeOpen && (
                  <div className="rounded-xl bg-[#F8F9FB] border border-[#DCE2EA] p-4 space-y-3">
                    {!pendingEmail ? (
                      <div className="space-y-3">
                        <label
                          htmlFor="profile-new-email"
                          className="block text-xs font-medium text-[#3B475B]"
                        >
                          New Email Address (requires 6-digit OTP verification)
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <input
                            id="profile-new-email"
                            type="email"
                            value={newEmailInput}
                            onChange={(e) => setNewEmailInput(e.target.value)}
                            placeholder="name@company.com"
                            className="flex-1 min-h-[44px] rounded-xl border border-[#DCE2EA] bg-white px-3.5 text-sm text-[#202C3F] focus:outline-none focus:border-[#202C3F]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={requestEmailMutation.isPending || !newEmailInput.trim()}
                              onClick={() => {
                                setEmailFeedback(null);
                                requestEmailMutation.mutate(newEmailInput.trim());
                              }}
                              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 min-h-[44px] hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              {requestEmailMutation.isPending && (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              )}
                              <span>Send Code</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEmailChangeOpen(false);
                                setEmailFeedback(null);
                              }}
                              className="inline-flex items-center justify-center rounded-full border border-[#DCE2EA] bg-white text-[#202C3F] text-sm font-medium px-4 min-h-[44px] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <label
                          htmlFor="profile-email-otp"
                          className="block text-xs font-medium text-[#3B475B]"
                        >
                          Enter the 6-digit code sent to <span className="font-semibold text-[#202C3F]">{pendingEmail}</span>
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <input
                            id="profile-email-otp"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={emailOtpCode}
                            onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="123456"
                            className="flex-1 min-h-[44px] rounded-xl border border-[#DCE2EA] bg-white px-3.5 text-sm font-mono tracking-widest text-[#202C3F] focus:outline-none focus:border-[#202C3F]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={verifyEmailMutation.isPending || emailOtpCode.length !== 6}
                              onClick={() => {
                                setEmailFeedback(null);
                                verifyEmailMutation.mutate({
                                  nextEmail: pendingEmail,
                                  code: emailOtpCode,
                                });
                              }}
                              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 min-h-[44px] hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              {verifyEmailMutation.isPending && (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              )}
                              <span>Verify & Update</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPendingEmail(null);
                                setEmailChangeOpen(false);
                                setEmailFeedback(null);
                              }}
                              className="inline-flex items-center justify-center rounded-full border border-[#DCE2EA] bg-white text-[#202C3F] text-sm font-medium px-4 min-h-[44px] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {emailFeedback && (
                  <div
                    role={emailFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-xl px-4 py-2.5 text-sm flex items-center gap-2 ${
                      emailFeedback.type === 'error'
                        ? 'bg-[#fef2f2] text-[#ba1a1a] border border-[#fecaca]'
                        : 'bg-[#f0fdf4] text-[#166534] border border-[#bbf7d0]'
                    }`}
                  >
                    {emailFeedback.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
                    <span>{emailFeedback.message}</span>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
