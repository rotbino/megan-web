'use client';

/**
 * هوک‌های React Query همکار فروش — یک نقطهٔ تعریف برای دیتای پنل همکاری،
 * صفحات عمومی و پنل ادمین. در فاز اتصال فقط توابع src/lib/sales-partner.ts
 * به فراخوانی بک‌اند تغییر می‌کنند و این هوک‌ها دست‌نخورده می‌مانند.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from './sales-partner';
import type {
  AdminPartnerRow,
  PartnerCustomer,
  PartnerOffer,
  PartnerProfile,
  PartnerPublicCard,
  PartnerPublicProfile,
  PartnerStatus,
} from './sales-partner';

export const spKeys = {
  mine: (phone?: string) => ['sp-mine', phone ?? ''] as const,
  customers: (phone?: string) => ['sp-customers', phone ?? ''] as const,
  offers: (phone?: string) => ['sp-offers', phone ?? ''] as const,
  list: (q: { search?: string; provinceName?: string; categoryName?: string; sort?: string; viewerPhone?: string }) =>
    ['sp-list', q.search ?? '', q.provinceName ?? '', q.categoryName ?? '', q.sort ?? '', q.viewerPhone ?? ''] as const,
  public: (code: string, phone?: string) => ['sp-public', code, phone ?? ''] as const,
  saved: (code: string) => ['sp-saved', code] as const,
  admin: ['sp-admin'] as const,
};

// ─── پنل همکاری (سمت همکار) ─────────────────────────────────────────────

export function useMyPartnerProfile(phone?: string) {
  return useQuery({
    queryKey: spKeys.mine(phone),
    queryFn: () => api.getMyPartnerProfile(phone),
    staleTime: 15_000,
  });
}

export function useCreatePartnerProfile(phone?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.createPartnerProfile>[0]) =>
      api.createPartnerProfile(input, phone),
    onSuccess: (profile: PartnerProfile) => {
      queryClient.setQueryData(spKeys.mine(phone), profile);
      queryClient.invalidateQueries({ queryKey: ['sp-list'] });
      queryClient.invalidateQueries({ queryKey: spKeys.admin });
    },
  });
}

export function useUpdateMyPartnerProfile(phone?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Parameters<typeof api.updateMyPartnerProfile>[0]) =>
      api.updateMyPartnerProfile(patch, phone),
    onSuccess: (profile: PartnerProfile) => {
      queryClient.setQueryData(spKeys.mine(phone), profile);
      queryClient.invalidateQueries({ queryKey: ['sp-list'] });
      queryClient.invalidateQueries({ queryKey: ['sp-public'] });
    },
  });
}

export function useSetMyPartnerStatus(phone?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (status: 'active' | 'paused') => api.setMyPartnerStatus(status, phone),
    onSuccess: (profile: PartnerProfile) => {
      queryClient.setQueryData(spKeys.mine(phone), profile);
      queryClient.invalidateQueries({ queryKey: ['sp-list'] });
    },
  });
}

export function useMyPartnerCustomers(phone?: string) {
  return useQuery({
    queryKey: spKeys.customers(phone),
    queryFn: () => api.getMyPartnerCustomers(phone),
    staleTime: 15_000,
  });
}

export function useRemovePartnerCustomer(phone?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customerId: number) => api.removeMyPartnerCustomer(customerId, phone),
    onSuccess: (items: PartnerCustomer[]) => {
      queryClient.setQueryData(spKeys.customers(phone), items);
      queryClient.invalidateQueries({ queryKey: spKeys.mine(phone) });
      queryClient.invalidateQueries({ queryKey: ['sp-list'] });
    },
  });
}

export function useSeedDemoCustomers(phone?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.seedDemoCustomers(phone),
    onSuccess: (items: PartnerCustomer[]) => {
      queryClient.setQueryData(spKeys.customers(phone), items);
      queryClient.invalidateQueries({ queryKey: spKeys.mine(phone) });
      queryClient.invalidateQueries({ queryKey: ['sp-list'] });
    },
  });
}

export function useClearDemoCustomers(phone?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.clearDemoCustomers(phone),
    onSuccess: (items: PartnerCustomer[]) => {
      queryClient.setQueryData(spKeys.customers(phone), items);
      queryClient.invalidateQueries({ queryKey: spKeys.mine(phone) });
      queryClient.invalidateQueries({ queryKey: ['sp-list'] });
    },
  });
}

export function useMyPartnerOffers(phone?: string) {
  return useQuery({
    queryKey: spKeys.offers(phone),
    queryFn: () => api.getMyPartnerOffers(phone),
    staleTime: 15_000,
  });
}

export function useRespondPartnerOffer(phone?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ offerId, accept }: { offerId: number; accept: boolean }) =>
      api.respondMyPartnerOffer(offerId, accept, phone),
    onSuccess: (items: PartnerOffer[]) => {
      queryClient.setQueryData(spKeys.offers(phone), items);
    },
  });
}

// ─── سمت فروشنده (پیشنهاد همکاری) ───────────────────────────────────────

export function useSendPartnerOffer() {
  return useMutation({ mutationFn: (input: Parameters<typeof api.sendPartnerOffer>[0]) => api.sendPartnerOffer(input) });
}

// ─── عمومی ───────────────────────────────────────────────────────────────

export function usePublicPartners(q: {
  search?: string;
  provinceName?: string;
  categoryName?: string;
  sort?: 'network' | 'rating' | 'newest';
  viewerPhone?: string;
}) {
  return useQuery({
    queryKey: spKeys.list(q),
    queryFn: () => api.listPublicPartners(q),
    staleTime: 30_000,
  });
}

export function usePublicPartner(code: string, viewerPhone?: string) {
  return useQuery({
    queryKey: spKeys.public(code, viewerPhone),
    queryFn: () => api.getPublicPartner(code, viewerPhone),
    staleTime: 30_000,
  });
}

export function usePartnerSaved(code: string) {
  return useQuery({
    queryKey: spKeys.saved(code),
    queryFn: () => api.isPartnerSaved(code),
    staleTime: 10_000,
  });
}

export function useTogglePartnerSave(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.togglePartnerSave(code),
    onSuccess: (saved: boolean) => {
      queryClient.setQueryData(spKeys.saved(code), saved);
    },
  });
}

// ─── ادمین ───────────────────────────────────────────────────────────────

export function useAdminPartners(viewerPhone?: string) {
  return useQuery({
    queryKey: [...spKeys.admin, viewerPhone ?? ''],
    queryFn: () => api.adminListPartners(viewerPhone),
    staleTime: 15_000,
  });
}

export function useAdminSetPartnerStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ code, status }: { code: string; status: PartnerStatus }) =>
      api.adminSetPartnerStatus(code, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: spKeys.admin });
      queryClient.invalidateQueries({ queryKey: ['sp-list'] });
      queryClient.invalidateQueries({ queryKey: ['sp-public'] });
    },
  });
}

export function useAdminGrantPartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      extraCityIds,
      extraCategoryIds,
    }: {
      code: string;
      extraCityIds?: number[];
      extraCategoryIds?: number[];
    }) => api.adminGrantPartner(code, { extraCityIds, extraCategoryIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: spKeys.admin });
    },
  });
}

export type { AdminPartnerRow, PartnerCustomer, PartnerOffer, PartnerProfile, PartnerPublicCard, PartnerPublicProfile };
