'use client';

/**
 * ثبت محصول — ویزارد شش مرحله‌ای عین پاسکال:
 * ۱ انتخاب دسته بندی → ۲ اطلاعات محصول (نوع کالا + استان/شهر مبدا) →
 * ۳ موجودی و قیمت → ۴ بارگذاری تصویر → ۵ توضیحات محصول → ۶ تایید نهایی (ثبت نهایی).
 * قواعد دقیق پاسکال: حداکثر ۴ تصویر jpeg/jpg زیر ۵ مگ، بالای ۲۰ کیلوبایت و ...
 *
 * خواسته مالک ۳-۱۱:
 *  - خطای اعتبارسنجی به محض اصلاح ورودی همان لحظه پاک می‌شود (derived state —
 *    قانون کلی قوانین توسعه؛ «اصلاح کردم ولی خطا مونده» گیج‌کننده است).
 *  - پلیس‌هولدر نمونهٔ برند (اپل) حذف شد — نمونه بی‌ربط به دسته انتخابی است؛
 *    واژهٔ «برند» ورودی هم موقع blur پاک می‌شود (stripBrandWord).
 *  - دکمهٔ «ادامه» بزرگ‌تر شد با فلش رو‌به‌بیرون (جهت پیشرفت در RTL = چپ).
 *  - بخش ویژگی‌ها موقتاً خاموش است — بعداً بهتر پیاده می‌شود.
 */

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { imgSrc } from '@/lib/image-host';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  ImageIcon,
  ImagePlus,
  Loader2,
  PartyPopper,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useCities, usePanelProfile, useProvinces, useSubmitProduct } from '@/lib/mock/hooks';
import { retryProductPhotos, type ProductSubmitProgress } from '@/lib/mock/api';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ProductAttrsCard, useLeafAttrs } from '@/components/panel/product-form/product-attrs';
import { TradeTermsCard, type TradeTermsValue } from '@/components/panel/product-form/trade-terms';
import {
  ConsumerPricingCard,
  EMPTY_CONSUMER,
  consumerError,
  consumerSubmitValue,
  type ConsumerPricingValue,
} from '@/components/panel/product-form/consumer-pricing-card';
import { ProductStepper } from '@/components/panel/product-form/stepper';
import { CategoryCascade } from '@/components/panel/product-form/category-cascade';
import { PanelCard } from '@/components/panel/panel-parts';
import { UnitInput } from '@/components/shared/unit-input';
import { attrActive } from '@/lib/catalog-v2';
import { resolveConsumerAmount } from '@/lib/units';
import { isBackendFriendlyImage, isLikelyImageFile, optimizeProductImage } from '@/lib/image-optimize';
import { toFa } from '@/lib/format';
import { cn, scrollPanelTop, stripBrandWord } from '@/lib/utils';
import type { Category, ProductFeature } from '@/lib/types';

// ─── ورودی عددی — از این پس همه‌جا UnitInput (وسط‌چین + بادکنک تبدیل واحد) ──

const num = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0;

interface Draft {
  path: Category[];
  leaf: Category | null;
  productType: string;
  /** برند اختیاری (خواسته مالک ۲-۱۱ دور ۱۸) — به آخر عنوان آگهی می‌چسبد */
  brand: string;
  provinceId: string;
  cityId: string;
  stock: string;
  minSaleAmount: string;
  minSalePrice: string;
  /** (۲۷-۱۲) کاشی عکس همان لحظهٔ انتخاب ظاهر می‌شود؛ «بهینه‌سازی» تا آماده‌شدن
   *  فایل سبک — کاربر هرگز نمی‌بیند «هیچ اتفاقی نیفتاد» */
  photos: { id: number; url: string | null; file: File | null; status: 'preparing' | 'ready' | 'error'; error?: string }[];
  description: string;
  features: ProductFeature[];
  /** (۲۸-۱۱ دور ۵) شرایط معاملهٔ عمده — نوع فروشنده/پرداخت/گواهی/باربری */
  trade: TradeTermsValue;
  /** (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده + تخفیف پله‌ای */
  consumer: ConsumerPricingValue;
}

const EMPTY_DRAFT: Draft = {
  path: [],
  leaf: null,
  productType: '',
  brand: '',
  provinceId: '',
  cityId: '',
  stock: '',
  minSaleAmount: '',
  minSalePrice: '',
  photos: [],
  description: '',
  features: [],
  trade: { sellerType: null, paymentTypes: [], hasAnalysis: false, shipping: false, shippingPayer: null, commissionSale: false },
  consumer: EMPTY_CONSUMER,
};

const IMAGE_RULES = [
  'فقط تصاویر مرتبط با محصول را بارگذاری کنید.',
  'از درج شماره تماس یا لوگو بر روی تصاویر خودداری کنید.',
  'حداکثر مجاز به انتخاب ۴ تصویر هستید.',
  'هر قالب و اندازه‌ای که انتخاب کنید (عکس موبایل، اسکرین‌شات، png/heic و…) خودکار بهینه و سبک می‌شود — لازم نیست کاری انجام دهید.',
];

/** سقف توضیحات محصول (خواسته مالک: ۳۰۰۰ نویسه) */
const DESCRIPTION_MAX = 3000;

export default function RegisterProductPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { data: provinces } = useProvinces();
  const { data: profile } = usePanelProfile();
  const submit = useSubmitProduct();

  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [done, setDone] = useState(false);
  /** خطاهای لحظه‌ای (مثل رد تصویر) — ولیدیشن مرحله derived است (بelow) */
  const [error, setError] = useState('');
  /** کاربر روی «ادامه» این مرحله زده و ولیدیشن شکسته دیده شده؟ تا اصلاح،
   *  پیام می‌ماند؛ به محض درست شدن ورودی همان لحظه پاک می‌شود (خواسته
   *  مالک ۳-۱۱ — قانون کلی «رفع فوری خطا») */
  const [attempted, setAttempted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // عکس‌هایی که ثبت محصول موفق بود ولی آپلودشان شکست خورد — برای هشدار/تلاش-دوباره
  const [failedPhotos, setFailedPhotos] = useState<File[]>([]);
  const [retryingPhotos, setRetryingPhotos] = useState(false);
  const [createdId, setCreatedId] = useState<number | null>(null);
  /** کشیدن‌ورهاختن تصویر روی کادر تصاویر — بازخورد بصری کادر */
  const [dragOn, setDragOn] = useState(false);
  /** پیشرفت ثبت — فاز + درصد واقعی آپلود عکس‌ها (گزارش مالک ۲۷-۱۲: «چند بار
   *  باید دکمهٔ ثبت را بزنی» — ریشه: ده‌ها ثانیه بی‌صدایی در آپلود عکس‌ها) */
  const [submitProgress, setSubmitProgress] = useState<ProductSubmitProgress | null>(null);

  const { data: cities } = useCities(num(draft.provinceId) || undefined);

  // ─── وضعیت عکس‌های در حال سبک‌شدن / آماده (۲۷-۱۲) — قبل از early-returnها ───
  const photosPreparing = draft.photos.some((p) => p.status === 'preparing');
  const readyPhotos = draft.photos.filter((p) => p.status === 'ready');

  // ─── قفل ناگهانیِ صفحه هنگام ثبت/آپلود — خروج از تب آگهیِ نیمه‌ثبت‌شده
  //  عکس‌ها را می‌کُشد؛ یک هشدار مرورگر کافی است (رفتار استاندارد فرم‌های سنگین)
  useEffect(() => {
    if (!submit.isPending) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [submit.isPending]);

  // ─── ویژگی‌های تعریف‌شدهٔ دستهٔ فعلی (دور ۴) ───
  // (۲۱-۱۲) هوک‌ها همیشه قبل از هر early-return — قبلاً این بلوک زیر
  // returnهای done/capacityFull بود؛ با setDone(true) بعد از ثبت موفق،
  // تعداد هوک‌های رندر عوض می‌شد و React کرش می‌کرد («This page couldn't
  //  load» به‌جای صفحهٔ موفقیت — ریشهٔ «آگهی ثبت نمیشه» مالک؛ محصول در
  // دیتابیس ساخته می‌شد ولی UI کرش می‌کرد و کاربر شکست را می‌دید)
  const leaf = draft.leaf;
  const leafAttrs = useLeafAttrs(draft?.leaf?.key ?? draft?.leaf?.slug);
  /** ورودی برند آزاد فقط وقتی می‌ماند که دسته برند-اتریبیوتی نداشته باشد (مثل برنج) */
  const hasBrandAttr = leafAttrs.some((a) => a.key === 'brand');
  /** انتخاب‌های فعلی ویژگی‌ها (برچسب گزینه یا متن آزاد) — برای پیش‌نمایشِ مرحلهٔ
   *  تأیید: همان فیلتر فعال فرم (گزینه‌های وابسته + بخش‌های strict سر باغ/سلف) */
  const attrSelection = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const a of leafAttrs) {
      const raw = draft.features.find((x) => (x.key === a.key || x.key === a.label) && x.value?.trim())?.value;
      if (raw) out[a.key] = [raw];
    }
    return out;
  }, [leafAttrs, draft.features]);
  const previewAttrs = useMemo(
    () => leafAttrs.filter((a) => attrActive(a, attrSelection)),
    [leafAttrs, attrSelection],
  );

  // ─── پیش‌پر کردن استان/شهر از پروفایل کاربر (خواسته مالک) ───
  // الگوی تنظیم state هنگام رندر (مثل فرم ویرایش پروفایل) — فقط وقتی
  // کاربر خودش چیزی انتخاب نکرده؛ هر وقت خواست عوض می‌کند.
  if (draft.provinceId === '' && draft.cityId === '' && profile?.userInfo.provinceId != null) {
    const pid = profile.userInfo.provinceId;
    const cid = profile.userInfo.cityId;
    setDraft((d) =>
      d.provinceId || d.cityId
        ? d
        : {
            ...d,
            provinceId: String(pid),
            ...(cid != null ? { cityId: String(cid) } : {}),
          },
    );
  }

  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));

  const goTo = (s: number) => {
    setStep(s);
    setMaxReached((m) => Math.max(m, s));
    setError('');
    setAttempted(false);
    scrollPanelTop('smooth');
  };

  // ─── اعتبارسنجی هر مرحله ───
  const stepError = (s: number): string | null => {
    const leaf = draft.leaf;
    if (s === 0 && !leaf) return 'دسته بندی محصول را انتخاب کنید.';
    if (s === 1) {
      if (!draft.productType.trim()) return `نوع ${leaf?.categoryName ?? 'کالا'} خود را وارد کنید.`;
      if (!draft.provinceId) return 'استان مبدا را انتخاب کنید.';
      if (!draft.cityId) return 'شهر مبدا را انتخاب کنید.';
    }
    if (s === 2) {
      if (num(draft.stock) < 1) return 'میزان موجودی محصول را وارد کنید.';
      if (num(draft.minSaleAmount) < 1) return 'حداقل سفارش را وارد کنید.';
      if (num(draft.minSaleAmount) > num(draft.stock)) return 'حداقل سفارش نمی‌تواند از موجودی بیشتر باشد.';
      if (num(draft.minSalePrice) < 1000) return 'قیمت صحیح را وارد کنید.';
      // (۳۰-۱۲) قیمت مصرف‌کننده/پله‌ها — فقط وقتی بخش پر شده اعتبارسنجی می‌شود
      // (۳۰-۱۲ بازنگری) کف قیمت عمده هم می‌رود تا «قیمت پس از تخفیف» با آن سنجیده شود
      const cErr = consumerError(draft.consumer, draft.minSalePrice);
      if (cErr) return cErr;
    }
    if (s === 3 && readyPhotos.length === 0 && !photosPreparing) return 'حداقل یک تصویر برای محصول بارگذاری کنید.';
    if (s === 4 && draft.description.trim().length < 30) return 'توضیحات محصول را کامل‌تر بنویسید (حداقل ۳۰ حرف).';
    return null;
  };

  const next = () => {
    // عکس‌ها هنوز در حال سبک‌شدن‌اند — دکمه قفل است ولی محض احتیاط
    if (step === 3 && photosPreparing) return;
    const err = stepError(step);
    setAttempted(true);
    if (err) return;
    if (step < 6) goTo(step + 1);
    else void finalize();
  };

  const finalize = async () => {
    const err = stepError(6);
    setAttempted(true);
    if (err) return;
    // برند اختیاری به آخر عنوان می‌چسبد (خواسته مالک ۲-۱۱ دور ۱۸):
    // «تنقلات چیپس چییتوز» — و به‌صورت ویژگی «برند» ذخیره می‌شود تا ویرایش
    // و جستجوی برند (contains روی نام) هر دو درست کار کنند؛
    // واژهٔ «برند» ورودی همین‌جا هم پاک می‌شود (خواسته مالک ۳-۱۱)؛
    // دسته‌های برند-اتریبیوتی (مثل برنج — دور ۴): برند را چیپ‌های «ویژگی‌های
    // کالا» مدیریت می‌کنند (key=brand)؛ نام و feature «برند» آزاد نمی‌چسبد
    const brand = hasBrandAttr ? '' : stripBrandWord(draft.brand);
    const fullName = [draft.leaf!.categoryName, draft.productType.trim(), brand].filter(Boolean).join(' ');
    // بدون عکسِ آماده، آگهیِ بی‌عکس ثبت می‌شود و همان «چند بار زدم ثبت شد»
    // قدیم برمی‌گردد — جلویش را همین‌جا می‌گیریم
    if (readyPhotos.length === 0) {
      toast({ description: 'ابتدا تصویر محصول را بارگذاری کنید.' });
      return;
    }
    setSubmitProgress(null);
    try {
      const result = await submit.mutateAsync({
        productName: fullName,
        v2Key: draft.leaf!.key ?? draft.leaf!.slug,
        provinceId: num(draft.provinceId),
        cityId: num(draft.cityId),
        stock: num(draft.stock),
        minSaleAmount: num(draft.minSaleAmount),
        minSalePrice: num(draft.minSalePrice),
        description: draft.description,
        features: [
          ...draft.features.filter((f) => f.key && f.value.trim()),
          ...(brand ? [{ key: 'برند', value: brand }] : []),
        ],
        photos: readyPhotos.map((p) => p.file!),
        // (دور ۵/۷؛ ۲۹-۱۱) شرایط معاملهٔ عمده — فیلتر پیشرفته همین‌ها را فیلتر می‌کند
        sellerType: draft.trade.sellerType ?? undefined,
        paymentTypes: draft.trade.paymentTypes,
        hasAnalysis: draft.trade.hasAnalysis === true,
        shipping: draft.trade.shipping === true,
        shippingPayer: draft.trade.shipping ? (draft.trade.shippingPayer ?? undefined) : undefined,
        commissionSale: draft.trade.commissionSale === true,
        // (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — فقط قیمت‌گذاری اعلام‌شده
        ...consumerSubmitValue(draft.consumer, draft.leaf!.unit || 'کیلوگرم'),
        // (۲۷-۱۲) پیشرفت واقعی روی دکمه — فاز create/upload + درصد آپلود
        onProgress: (p) => setSubmitProgress(p),
      });
      setFailedPhotos(result.failedPhotos);
      setCreatedId(result.id);
      setDone(true);
    } catch (err) {
      setSubmitProgress(null);
      toast({ description: err instanceof Error && err.message ? err.message : 'خطا در ثبت محصول — دوباره تلاش کنید.' });
    }
  };

  // ─── تلاش دوباره عکس‌های ناموفق — محصول ثبت شده، فقط عکس‌ها مانده ───
  const retryPhotos = async () => {
    if (createdId == null || failedPhotos.length === 0) return;
    setRetryingPhotos(true);
    setSubmitProgress(null);
    try {
      const { failed } = await retryProductPhotos(createdId, failedPhotos, (p) => setSubmitProgress(p));
      setFailedPhotos(failed);
      if (failed.length === 0) {
        toast({ description: 'تصاویر محصول با موفقیت ذخیره شدند.' });
      } else {
        toast({ description: 'باز هم ذخیره نشد — دوباره تلاش کنید یا بعداً از ویرایش آگهی عکس بگذارید.' });
      }
    } finally {
      setRetryingPhotos(false);
      setSubmitProgress(null);
    }
  };

  // ─── تصاویر — هر نوع عکسی پذیرفته می‌شود؛ بهینه‌سازی خودکار سمت کلاینت ───
  // (گزارش مالک ۲۷-۱۲: «به حجم یا اندازهٔ تصویر گیر می‌دهد» — ریشه: ولیدیشن
  // jpeg-only/۱۵MB + بهینه‌سازی بی‌صدای چندثانیه‌ای. حالا هیچ گیری به کاربر
  // نمی‌دهیم؛ کاشیِ «بهینه‌سازی» همان لحظه می‌نشیند و هر عکس آماده شد، زنده می‌شود)
  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const picked = Array.from(files);
    if (picked.length === 0) return;
    const slots = Math.max(0, 4 - draft.photos.length);
    const nonImages = picked.filter((f) => !isLikelyImageFile(f));
    if (nonImages.length > 0) {
      toast({ description: 'فقط فایل تصویری (عکس) قابل بارگذاری است.' });
    }
    const accepted = picked.filter((f) => isLikelyImageFile(f)).slice(0, slots);
    if (picked.length - nonImages.length > slots) {
      toast({ description: 'حداکثر ۴ تصویر برای هر محصول — موارد اضافه نادیده گرفته شدند.' });
    }
    if (accepted.length === 0) return;

    // کاشی‌های نیمه‌آماده همان لحظه می‌نشینند — کاربر می‌بیند کار در جریان است
    const placeholders = accepted.map(() => ({
      id: Date.now() + Math.random(),
      url: null,
      file: null,
      status: 'preparing' as const,
    }));
    setDraft((d) => ({ ...d, photos: [...d.photos, ...placeholders].slice(0, 4) }));

    // بهینه‌سازی موازی — عکس‌های سنگین موبایل (۴-۱۵MB) سبک می‌شوند و هر کدام
    // که آماده شد پیش‌نمایشش همان لحظه ظاهر می‌شود
    void Promise.allSettled(
      accepted.map(async (file, i) => {
        const ph = placeholders[i];
        const fail = (message: string) =>
          setDraft((d) => ({
            ...d,
            photos: d.photos.map((p) =>
              p.id === ph.id ? { ...p, status: 'error' as const, error: message } : p,
            ),
          }));
        try {
          const optimized = await optimizeProductImage(file);
          // مرورگر نتوانست تبدیل کند و فایل هم برای بک فرستنی نیست (heic روی کروم)
          if (optimized === file && !isBackendFriendlyImage(file)) {
            fail('این قالب در مرورگر شما قابل پردازش نیست — عکس را از گالری انتخاب کنید.');
            return;
          }
          const url = URL.createObjectURL(optimized);
          setDraft((d) => ({
            ...d,
            photos: d.photos.map((p) =>
              p.id === ph.id ? { ...p, url, file: optimized, status: 'ready' as const } : p,
            ),
          }));
        } catch {
          fail('پردازش این عکس ممکن نشد — عکس دیگری انتخاب کنید.');
        }
      }),
    );
  };

  const removePhoto = (id: number) => {
    setDraft((d) => {
      const gone = d.photos.find((p) => p.id === id);
      if (gone?.url?.startsWith('blob:')) URL.revokeObjectURL(gone.url);
      return { ...d, photos: d.photos.filter((p) => p.id !== id) };
    });
  };

  const descLen = draft.description.trim().length;

  // ─── صفحه موفقیت ───
  if (done) {
    return (
      <div className="mx-auto max-w-xl">
        <PanelCard className="text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <PartyPopper size={28} />
          </span>
          <h1 className="mt-4 text-base font-extrabold">محصول شما با موفقیت ثبت شد</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            آگهی «{[draft.leaf?.categoryName, draft.productType, draft.brand.trim()].filter(Boolean).join(' ')}» ثبت شد و پس از بررسی کارشناسان آیمچ، در «محصولات من»
            و نتایج بازار منتشر می‌شود.
          </p>

          {/* هشدار عکس‌های ذخیره‌نشده — دیگر بی‌صدا گم نمی‌شوند */}
          {failedPhotos.length > 0 && (
            <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-right">
              <p className="text-sm font-bold text-amber-800">
                ذخیره {failedPhotos.length.toLocaleString('fa-IR')} تصویر از{' '}
                {(failedPhotos.length + readyPhotos.length).toLocaleString('fa-IR')} تصویر ناموفق بود
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-700">
                آگهی ثبت شد اما تصاویر ذخیره نشدند — اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.
              </p>
              <Button
                size="sm"
                className="mt-2 rounded-md"
                disabled={retryingPhotos}
                onClick={() => void retryPhotos()}
              >
                {retryingPhotos
                  ? submitProgress?.percent != null
                    ? `در حال تلاش… ٪${toFa(Math.round(submitProgress.percent))}`
                    : 'در حال تلاش…'
                  : 'تلاش دوباره ذخیره تصاویر'}
              </Button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              className="rounded-md"
              onClick={() => {
                draft.photos.forEach((p) => {
                  if (p.url?.startsWith('blob:')) URL.revokeObjectURL(p.url);
                });
                setDraft(EMPTY_DRAFT);
                setStep(0);
                setMaxReached(0);
                setDone(false);
                setFailedPhotos([]);
                setCreatedId(null);
              }}
            >
              <RotateCcw size={15} /> ثبت محصول دیگر
            </Button>
            <Button className="rounded-md" onClick={() => router.push('/panel/products?tab=pending')}>
              مشاهده محصول در لیست محصولات
            </Button>
          </div>
        </PanelCard>
      </div>
    );
  }

  // خطای ولیدیشن مرحله — derived: به محض اصلاح ورودی همان لحظه پاک می‌شود
  // (خواسته مالک ۳-۱۱)؛ error فقط پیام‌های لحظه‌ای (مثل رد تصویر) است
  const shownStepError = attempted ? stepError(step) : null;
  // (۲۷-۱۲) متن فاز جاری برای نوار پیشرفت/دکمهٔ ثبت — «در حال ثبت» دیگر
  // بی‌نهایت نیست: می‌گویم کجای کار هستیم
  const submitPhaseLabel =
    submitProgress?.phase === 'upload'
      ? `بارگذاری تصاویر — ${toFa(submitProgress.done)} از ${toFa(submitProgress.total)}`
      : submitProgress?.phase === 'cleanup'
        ? 'به‌روزرسانی تصاویر…'
        : 'در حال ثبت آگهی…';
  // مبدأ بار برای پیش‌نمایش مرحلهٔ تأیید (۲۱-۱۲)
  const provinceName = (provinces ?? []).find((p) => String(p.id) === draft.provinceId)?.name;
  const cityName = (cities ?? []).find((c) => String(c.id) === draft.cityId)?.name;
  const originLabel = [provinceName, cityName].filter(Boolean).join(' / ') || 'نامشخص';

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="hidden text-lg font-extrabold lg:block">ثبت محصول</h1>
      <ProductStepper current={step} maxReached={maxReached} onJump={goTo} />

      {/* ─── مرحله ۱: انتخاب دسته بندی ─── */}
      {step === 0 && (
        <PanelCard>
          <CategoryCascade value={{ path: draft.path, leaf: draft.leaf }} onChange={(v) => patch({ path: v.path, leaf: v.leaf })} />
        </PanelCard>
      )}

      {/* ─── مرحله ۲: اطلاعات محصول ─── */}
      {step === 1 && (
        <PanelCard className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="product-type">
              نوع <span className="text-primary">{leaf?.categoryName}</span> خود را وارد کنید <span className="text-red-500">*</span>
            </Label>
            <Input
              id="product-type"
              value={draft.productType}
              onChange={(e) => patch({ productType: e.target.value })}
              placeholder={leaf?.example ? `مثلا : ${leaf.example}` : 'مثلا : اکبری'}
            />
            <p className="text-[11px] text-muted-foreground">
              {leaf?.example ? `مثلا : ${leaf.example}` : 'نوع/واریته دقیق کالا را بنویسید تا خریداران مرتبط پیدا شوید.'}
            </p>
          </div>

          {/* برند — (۲۹-۱۱ بازخورد مالک) همیشه جزو ویژگی‌های کالا (مرحلهٔ
              «ویژگی‌ها»): بدون برند / دارای برند (نام) یا لیست برندهای همین دسته؛
              بدون تقسیم ایرانی/خارجی */}
          <p className="rounded-lg bg-secondary/60 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
            برند این کالا در مرحلهٔ «ویژگی‌ها» انتخاب می‌شود — بدون برند / دارای برند / برندهای همین دسته.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>
                استان مبدا <span className="text-red-500">*</span>
              </Label>
              <Select value={draft.provinceId} onValueChange={(v) => patch({ provinceId: v, cityId: '' })}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="انتخاب استان" />
                </SelectTrigger>
                <SelectContent>
                  {(provinces ?? []).map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>
                شهر مبدا <span className="text-red-500">*</span>
              </Label>
              <Select value={draft.cityId} onValueChange={(v) => patch({ cityId: v })} disabled={!draft.provinceId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={draft.provinceId ? 'انتخاب شهر' : 'ابتدا استان را انتخاب کنید'} />
                </SelectTrigger>
                <SelectContent>
                  {(cities ?? []).map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </PanelCard>
      )}

      {/* ─── مرحله ۳: موجودی و قیمت ─── */}
      {step === 2 && (
        <PanelCard className="space-y-6">
          <div className="space-y-2.5">
            <Label htmlFor="stock">
              میزان موجودی محصول <span className="text-muted-foreground">({leaf?.unit ?? 'کیلوگرم'})</span>{' '}
              <span className="text-red-500">*</span>
            </Label>
            <UnitInput
              id="stock"
              kind="weight"
              value={draft.stock}
              onValueChange={(v) => patch({ stock: v })}
              unit={leaf?.unit ?? 'کیلوگرم'}
            />
            <p className="text-[11px] text-muted-foreground">مقیاس عمده — مقیاس‌های خرده‌فروشی قابل قبول نیستند.</p>
          </div>
          <div className="space-y-2.5">
            <Label htmlFor="min-amount">
              حداقل سفارش <span className="text-muted-foreground">({leaf?.unit ?? 'کیلوگرم'})</span>{' '}
              <span className="text-red-500">*</span>
            </Label>
            <UnitInput
              id="min-amount"
              kind="weight"
              value={draft.minSaleAmount}
              onValueChange={(v) => patch({ minSaleAmount: v })}
              unit={leaf?.unit ?? 'کیلوگرم'}
            />
          </div>
          <div className="space-y-2.5">
            <Label htmlFor="price">
              حداقل قیمت محصول <span className="text-muted-foreground">(تومان)</span> <span className="text-red-500">*</span>
            </Label>
            <UnitInput
              id="price"
              kind="price"
              value={draft.minSalePrice}
              onValueChange={(v) => patch({ minSalePrice: v })}
              unit={`هر ${leaf?.unit ?? 'کیلوگرم'}`}
              invalid={Boolean(draft.minSalePrice) && num(draft.minSalePrice) < 1000}
            />
            {Boolean(draft.minSalePrice) && num(draft.minSalePrice) < 1000 && (
              <p className="text-[11px] text-red-500">قیمت صحیح را وارد کنید.</p>
            )}
          </div>
          {/* (۳۰-۱۲ سلام‌تامین) قیمت مصرف‌کننده + سود خریدار + تخفیف پله‌ای —
              بخش اختیاری؛ فقط قیمت مصرف‌کننده پر شود فعال می‌شود */}
          <ConsumerPricingCard
            value={draft.consumer}
            onChange={(consumer) => patch({ consumer })}
            wholesaleUnit={leaf?.unit ?? 'کیلوگرم'}
            wholesalePrice={draft.minSalePrice}
          />
        </PanelCard>
      )}

      {/* ─── مرحله ۴: بارگذاری تصویر — (۲۹-۱۱ بازخورد مالک) دکتهٔ هم‌اندازهٔ
          خودِ تصاویر («تصویر جدید») کنار بقیه؛ کل کادر ناحیهٔ رهاسازی است ─── */}
      {step === 3 && (
        <PanelCard className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
                <ImageIcon size={14} />
              </span>
              تصاویر محصول
            </h2>
            <span className="shrink-0 text-[10.5px] text-muted-foreground">
              حداکثر {toFa(4)} تصویر — {toFa(draft.photos.length)} فعلی
            </span>
          </div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOn(true);
            }}
            onDragLeave={() => setDragOn(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOn(false);
              addFiles(e.dataTransfer.files);
            }}
            className={cn(
              'flex flex-wrap gap-3 rounded-lg p-1 transition-colors',
              dragOn && 'bg-primary/5 ring-1 ring-primary/30',
            )}
          >
            {draft.photos.map((ph) => (
              <div
                key={ph.id}
                className={cn(
                  'relative size-24 overflow-hidden rounded-md border bg-secondary',
                  ph.status === 'preparing' && 'border-2 border-dashed border-primary/40',
                  ph.status === 'error' && 'border-red-300 bg-red-50',
                )}
              >
                {ph.status === 'ready' && ph.url ? (
                  <>
                    {/* پیش‌نمایش محلی آپلود */}
                    <img src={imgSrc(ph.url)} alt="تصویر محصول" className="size-full object-cover" />
                    <button
                      type="button"
                      aria-label="حذف تصویر"
                      onClick={() => removePhoto(ph.id)}
                      className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-500"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                ) : ph.status === 'preparing' ? (
                  // (۲۷-۱۲) بهینه‌سازی دیگر بی‌صدا نیست — کاشی خودش می‌گوید چه می‌گذرد
                  <div className="grid size-full place-items-center gap-1 text-center">
                    <Loader2 size={18} className="animate-spin text-primary" aria-hidden />
                    <span className="text-[9.5px] font-bold text-muted-foreground">بهینه‌سازی…</span>
                  </div>
                ) : (
                  <div className="grid size-full place-items-center p-1.5 text-center">
                    <span className="text-[9px] font-bold leading-4 text-red-600">{ph.error}</span>
                    <button
                      type="button"
                      aria-label="حذف تصویر"
                      onClick={() => removePhoto(ph.id)}
                      className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-500"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {/* «تصویر جدید» — مربع دقیقاً هم‌اندازهٔ بقیهٔ تصاویر */}
            {draft.photos.length < 4 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="افزودن تصویر جدید"
                className="grid size-24 cursor-pointer place-items-center gap-0.5 rounded-md border-2 border-dashed border-border bg-secondary/40 text-center transition-colors hover:border-primary/50 hover:bg-secondary/70"
              >
                <ImagePlus size={18} className="text-primary" aria-hidden />
                <span className="text-[10px] font-bold text-muted-foreground">تصویر جدید</span>
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="mt-4 rounded-md bg-secondary/60 p-3">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-bold">
              <ImageIcon size={14} className="text-muted-foreground" /> قواعد بارگذاری تصویر
            </p>
            <ul className="space-y-1">
              {IMAGE_RULES.map((r) => (
                <li key={r} className="flex items-start gap-1.5 text-[11px] leading-5 text-muted-foreground">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground/60" aria-hidden />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </PanelCard>
      )}

      {/* ─── مرحله ۵: توضیحات محصول ─── */}
      {step === 4 && (
        <PanelCard className="space-y-3">
          <Label htmlFor="description">توضیحات محصول</Label>
          <Textarea
            id="description"
            dir="rtl"
            rows={18}
            value={draft.description}
            onChange={(e) => {
              if (e.target.value.length <= DESCRIPTION_MAX) patch({ description: e.target.value });
            }}
            className="min-h-72 resize-none text-sm leading-8 md:min-h-80"
            placeholder="کیفیت ویژگیها، بسته بندی، قیمت در حجم های مختلف، شرایط ارسال، محدوده ارسال، تخفیفات همکاری و هر چیزی که خریداران محصولات شما باید بدانند"
            maxLength={DESCRIPTION_MAX}
          />
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-num text-muted-foreground">
              {toFa(descLen)} / {toFa(DESCRIPTION_MAX)} نویسه
            </span>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 font-bold',
                descLen >= 100 ? 'bg-emerald-50 text-emerald-600' : 'bg-secondary text-muted-foreground',
              )}
            >
              {descLen >= 100 ? 'کافی' : 'کوتاه'}
            </span>
          </div>
        </PanelCard>
      )}

      {/* ─── مرحله ۶ (۲۹-۱۱): ویژگی‌های کالا + شرایط معامله — مرحلهٔ مستقل
          (خواستهٔ مالک: «یه مرحله به اسم ویژگی‌ها به ادد کردن کالا هم اضافه کن»)؛
          اتریبیوت‌های کامل تاکسونومی (یونیورسال ریشه + خانواده + تخصصی برگ) —
          همین‌ها فیلتر پیشرفته می‌شوند؛ بدون ست‌کردن = مقدار پیشفرض/نامشخص ─── */}
      {step === 5 && (
        <PanelCard className="space-y-6">
          <TradeTermsCard
            value={draft.trade}
            onChange={(trade) => patch({ trade })}
            leafKey={draft.leaf?.key ?? draft.leaf?.slug}
            showCommission={Boolean(draft.leaf?.key?.startsWith('agri'))}
          />
          {draft.leaf && (
            <ProductAttrsCard
              leafKey={draft.leaf.key ?? draft.leaf.slug}
              features={draft.features}
              onChange={(features) => patch({ features })}
            />
          )}
        </PanelCard>
      )}

      {/* ─── مرحله ۷: تایید نهایی — پیش‌نمایش کامل (خواستهٔ مالک ۲۱-۱۲: «هم
      مشخصات آگهی رو نشون بده و هم ویژگیهای کامل رو»)؛ ست‌نشده = «نامشخص» ─── */}
      {step === 6 && (
        <PanelCard className="space-y-4">
          {/* عنوان نهایی آگهی — برند به انتهایش چسبیده (خواسته مالک ۲-۱۱ دور ۱۸) */}
          <div className="rounded-md border border-dashed bg-secondary/50 px-4 py-3">
            <p className="text-[11px] text-muted-foreground">عنوان آگهی شما:</p>
            <p className="mt-0.5 text-sm font-extrabold">
              {[leaf?.categoryName, draft.productType.trim(), stripBrandWord(draft.brand)].filter(Boolean).join(' ')}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {[...draft.path.map((c) => c.categoryName), leaf?.categoryName].filter(Boolean).join(' ‹ ')}
            </p>
          </div>

          {/* خلاصهٔ نهایی — مرور سریع قبل از ثبت */}
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-md bg-secondary/50 p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">موجودی</p>
              <p className="mt-1 font-extrabold">{toFa(num(draft.stock))} {leaf?.unit ?? 'کیلوگرم'}</p>
            </div>
            <div className="rounded-md bg-secondary/50 p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">حداقل سفارش</p>
              <p className="mt-1 font-extrabold">{toFa(num(draft.minSaleAmount))} {leaf?.unit ?? 'کیلوگرم'}</p>
            </div>
            <div className="rounded-md bg-secondary/50 p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">کف قیمت</p>
              <p className="mt-1 font-num font-extrabold">{toFa(num(draft.minSalePrice))}</p>
            </div>
            <div className="rounded-md bg-secondary/50 p-2.5 text-center">
              <p className="text-[10px] text-muted-foreground">تصاویر</p>
              <p className="mt-1 font-num font-extrabold">{toFa(readyPhotos.length)}</p>
            </div>
          </div>

          {/* ── (۳۰-۱۲ سلام‌تامین) اقتصاد مصرف‌کننده — چیزی که کاربر اعلام کرد ── */}
          {(num(draft.consumer.consumerPrice) > 0 || draft.consumer.tiers.length > 0) && (
            <div className="space-y-1.5 rounded-md border border-success/30 bg-success-soft/50 p-3">
              <p className="text-[12.5px] font-extrabold text-success-deep">قیمت مصرف‌کننده و تخفیف‌ها</p>
              {num(draft.consumer.consumerPrice) > 0 && (() => {
                // نسبت واقعی (جدول واحدها) — نه ورودی خام؛ واحد یکسان = ۱
                const r = resolveConsumerAmount(
                  leaf?.unit ?? 'کیلوگرم',
                  draft.consumer.consumerUnit,
                  draft.consumer.consumerUnitAmount,
                );
                return (
                  <div className="flex items-center justify-between gap-3 text-[11.5px]">
                    <span className="shrink-0 text-muted-foreground">قیمت مصرف‌کننده</span>
                    <span className="font-num font-bold">
                      {toFa(num(draft.consumer.consumerPrice))} تومان / {r.unit}
                      {r.amount > 1 &&
                        ` (هر ${leaf?.unit ?? 'واحد'} ${toFa(r.amount.toLocaleString('en-US'))} ${r.unit})`}
                    </span>
                  </div>
                );
              })()}
              {draft.consumer.tiers.length > 0 && (
                <div className="flex items-center justify-between gap-3 text-[11.5px]">
                  <span className="shrink-0 text-muted-foreground">تخفیف پله‌ای</span>
                  <span className="font-num font-bold">
                    {draft.consumer.tiers
                      .map(
                        (t) =>
                          `از ${toFa(num(t.min))} ${leaf?.unit ?? 'واحد'} → ${toFa(num(t.percent))}٪` +
                          (num(t.price) > 0
                            ? ` (${toFa(num(t.price).toLocaleString('en-US'))} تومان)`
                            : ''),
                      )
                      .join(' ، ')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* مشخصات آگهی — خواستهٔ مالک ۲۱-۱۲: مشخصات هم در پیش‌نمایش کامل دیده شود */}
          <div className="space-y-1.5 rounded-md border bg-secondary/40 p-3">
            <p className="text-[12.5px] font-extrabold">مشخصات آگهی</p>
            <div className="flex items-start justify-between gap-3 text-[11.5px]">
              <span className="shrink-0 text-muted-foreground">مبدأ بار</span>
              <span className="text-end font-bold">{originLabel}</span>
            </div>
            <div className="flex items-start justify-between gap-3 text-[11.5px]">
              <span className="shrink-0 text-muted-foreground">واحد فروش</span>
              <span className="font-bold">{leaf?.unit ?? 'کیلوگرم'}</span>
            </div>
            <div className="flex items-start justify-between gap-3 text-[11.5px]">
              <span className="shrink-0 text-muted-foreground">توضیحات</span>
              <span className="line-clamp-2 max-w-[72%] text-end font-medium" title={draft.description}>
                {draft.description.trim() || 'نامشخص'}
              </span>
            </div>
          </div>

          {/* ── شرایط معامله (دور ۵/۷) — چیپ‌های چیزی که کاربر ست کرده ── */}
          {(draft.trade.sellerType ||
            (draft.trade.paymentTypes?.length ?? 0) > 0 ||
            draft.trade.hasAnalysis ||
            draft.trade.shipping ||
            draft.trade.commissionSale) && (
            <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
              {draft.trade.sellerType && (
                <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">{draft.trade.sellerType}</span>
              )}
              {(draft.trade.paymentTypes?.length ?? 0) > 0 && (
                <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">
                  {draft.trade.paymentTypes?.join('، ')}
                </span>
              )}
              {draft.trade.hasAnalysis && (
                <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">گواهی/آنالیز: دارد</span>
              )}
              {draft.trade.shipping && (
                <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">
                  ارسال بار به محل خریدار{draft.trade.shippingPayer ? ` (هزینه با ${draft.trade.shippingPayer})` : ''}
                </span>
              )}
              {draft.trade.commissionSale && (
                <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">فروش حق‌العمل‌کاری</span>
              )}
            </div>
          )}

          {/* ── ویژگی‌های کامل کالا (خواستهٔ مالک ۲۱-۱۲) — همهٔ ویژگی‌های فعالِ همین
              دسته، ست‌شده و ست‌نشده؛ بخش‌بندی‌شده بر سرتیتر بخش‌ها مثل خود فرم؛
              عددی با واحد؛ ست‌نشده = «نامشخص» ── */}
          <div className="rounded-md border p-3">
            <p className="flex items-center justify-between text-[12.5px] font-extrabold">
              <span>ویژگی‌های کالا</span>
              <span className="text-[10.5px] font-normal text-muted-foreground">
                {toFa(draft.features.filter((f) => f.key && f.value.trim()).length)} از {toFa(previewAttrs.length)} تکمیل شده
              </span>
            </p>
            {previewAttrs.length === 0 ? (
              <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                دستهٔ انتخابی ویژگی ساخت‌یافته ندارد — نکات مهم را در توضیحات نوشته‌اید.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-border/70">
                {previewAttrs.map((attr, i) => {
                  const prevGroup = i > 0 ? previewAttrs[i - 1].group : undefined;
                  const showGroupHeader = attr.group && attr.group !== prevGroup;
                  const raw = draft.features
                    .find((x) => (x.key === attr.key || x.key === attr.label) && x.value?.trim())
                    ?.value?.trim();
                  return (
                    <Fragment key={attr.key}>
                      {showGroupHeader && (
                        <p className="bg-secondary/60 px-2 py-1 text-[11px] font-extrabold text-foreground/75">
                          {attr.group}
                        </p>
                      )}
                      <div className="flex items-start justify-between gap-3 py-1.5">
                        <span className="shrink-0 text-[11.5px] text-muted-foreground">
                          {attr.label}
                          {attr.unit && <span className="text-[10px]"> ({attr.unit})</span>}
                        </span>
                        <span
                          className={cn(
                            'text-end text-[11.5px]',
                            raw ? 'font-bold text-foreground' : 'text-muted-foreground/60',
                          )}
                        >
                          {raw ?? 'نامشخص'}
                        </span>
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            )}
          </div>

          {/* همهٔ مشخصات بالا + مقادیر تکمیل‌شدهٔ ویژگی‌ها با «ثبت نهایی» ذخیره
              می‌شود؛ «نامشخص» = خالی می‌ماند (خلأ داده — مقدار جعلی نمی‌سازیم) */}
          <p className="text-[10.5px] leading-5 text-muted-foreground">
            با «ثبت نهایی» همهٔ مشخصات بالا و مقادیر تکمیل‌شدهٔ ویژگی‌ها ذخیره می‌شود؛ ویژگی‌های «نامشخص» خالی می‌مانند و
            بعداً از «ویرایش آگهی» قابل تکمیل‌اند.
          </p>
        </PanelCard>
      )}

      {/* خطا + دکمه‌های ناوبری */}
      <div className="sticky bottom-16 z-10 rounded-lg border bg-card/95 p-3 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] backdrop-blur lg:bottom-4">
        {shownStepError ?? error ? (
          <p className="mb-2 rounded-md bg-red-50 px-3 py-2 text-xs font-bold text-red-600">
            {shownStepError ?? error}
          </p>
        ) : null}
        {/* (۲۷-۱۲) پیشرفت واقعی ثبت — کاربر می‌بیند چه می‌گذرد؛ «چند بار باید
            دکمه را بزنم» دیگر معنا ندارد؛ درصد واقعی آپلود + فاز جاری */}
        {submit.isPending && (
          <div className="mb-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Loader2 size={12} className="animate-spin text-primary" /> {submitPhaseLabel}
              </span>
              {submitProgress?.percent != null && (
                <span className="font-num text-primary">٪{toFa(Math.round(submitProgress.percent))}</span>
              )}
            </div>
            {submitProgress?.percent != null ? (
              <Progress value={Math.min(100, Math.round(submitProgress.percent))} />
            ) : (
              <div className="h-2 w-full overflow-hidden rounded-full bg-primary/15">
                <div className="h-full w-1/3 animate-pulse rounded-full bg-primary/60" />
              </div>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-md"
            disabled={step === 0 || submit.isPending}
            onClick={() => goTo(Math.max(0, step - 1))}
          >
            <ArrowRight size={15} /> مرحله قبل
          </Button>
          {step < 6 ? (
            /* ادامه — بزرگ‌تر + فلش رو‌به‌بیرون/چپ = جهت پیشرفت RTL (خواسته مالک ۳-۱۱)؛
                تا سبک‌شدن عکس‌های تازه قفل است و متنش می‌گوید چرا (۲۷-۱۲) */
            <Button
              type="button"
              className="h-12 min-w-32 rounded-md px-6 text-sm font-extrabold md:h-13"
              onClick={next}
              disabled={photosPreparing}
            >
              {photosPreparing ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> در حال آماده‌سازی تصاویر…
                </>
              ) : (
                <>
                  ادامه <ArrowLeft size={17} />
                </>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              className="h-12 min-w-32 rounded-md px-6 text-sm font-extrabold md:h-13"
              onClick={() => void finalize()}
              disabled={submit.isPending}
            >
              {submit.isPending ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> {submitPhaseLabel}
                </>
              ) : (
                'ثبت نهایی'
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
