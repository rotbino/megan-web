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

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  ImageIcon,
  ImagePlus,
  PartyPopper,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useCities, useMyProducts, usePanelProfile, useProvinces, useSubmitProduct, useWebImportStatus } from '@/lib/mock/hooks';
import { retryProductPhotos } from '@/lib/mock/api';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ProductAttrsCard, useLeafAttrs } from '@/components/panel/product-form/product-attrs';
import { TradeTermsCard, type TradeTermsValue } from '@/components/panel/product-form/trade-terms';
import { ProductStepper } from '@/components/panel/product-form/stepper';
import { CategoryCascade } from '@/components/panel/product-form/category-cascade';
import { WebImportModal } from '@/components/panel/web-import-modal';
import { PanelCard } from '@/components/panel/panel-parts';
import { UnitInput } from '@/components/shared/unit-input';
import { PRODUCT_FEATURE_KEYS } from '@/lib/mock/data';
import { optimizeProductImage } from '@/lib/image-optimize';
import { toFa } from '@/lib/format';
import { cn, scrollPanelTop, stripBrandWord } from '@/lib/utils';
import type { Category, ProductFeature } from '@/lib/types';

// ─── ورودی عددی — از این پس همه‌جا UnitInput (وسط‌چین + بادکنک تبدیل واحد) ──

const num = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0;

/** بخش ویژگی‌های ساخت‌یافتهٔ دسته (دور ۴): مرحلهٔ ۶ «ویژگی‌های کالا» از
 *  اتریبیوت‌های تاکسونومی v2 همان دسته می‌آید (مثل برنج: کشور/نوع/برند)؛
 *  ویژگی‌های آزاد قدیمی (PRODUCT_FEATURE_KEYS) کنار گذاشته شد. */
const FEATURES_STEP_ENABLED = false;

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
  photos: { id: number; url: string; file: File }[];
  description: string;
  features: ProductFeature[];
  /** (۲۸-۱۱ دور ۵) شرایط معاملهٔ عمده — نوع فروشنده/پرداخت/گواهی/باربری */
  trade: TradeTermsValue;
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
};

const IMAGE_RULES = [
  'فقط تصاویر مرتبط با محصول را بارگذاری کنید.',
  'از درج شماره تماس یا لوگو بر روی تصاویر خودداری کنید.',
  'حداکثر مجاز به انتخاب ۴ تصویر هستید.',
  'تصویر از نوع jpeg یا jpg باشد.',
  'تصاویر بزرگ خودکار به عرض حداکثر ۱۲۰۰ پیکسل و حجم ۵۰۰ کیلوبایت بهینه می‌شوند.',
];

/** سقف توضیحات محصول (خواسته مالک: ۳۰۰۰ نویسه) */
const DESCRIPTION_MAX = 3000;

export default function RegisterProductPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { data: mine } = useMyProducts();
  const { data: provinces } = useProvinces();
  const { data: profile } = usePanelProfile();
  const submit = useSubmitProduct();
  // گیت «اول ایمپورت» (۱۸-۱۱ دور ۲ — مالک): عضو واجد شرایطی که هنوز ایمپورت
  // نزده، فرم ثبت دستی را نمی‌بیند (مستقیم هم که آدرس را باز کند) — اول
  // کالاهایش را از وب جمع‌آوری کند؛ بعد از ایمپورت قفل خودش باز می‌شود.
  // gateHold: لحظهٔ «done» وضعیت از سرور برمی‌گردد و قفل باز می‌شود؛ ولی
  // مدال نباید همان لحظه از زیر پای کاربر unmount شود — قفل تا بسته‌شدن
  // مدال نگه داشته می‌شود تا خلاصهٔ ایمپورت را ببیند و بعد فرم بیاید
  const { data: webImportStatus, isLoading: importStatusLoading } = useWebImportStatus();
  const importLocked =
    !importStatusLoading && webImportStatus?.eligible === true && webImportStatus?.imported !== true;
  const [importOpen, setImportOpen] = useState(false);
  const [gateHold, setGateHold] = useState(false);
  const gateActive = importLocked || (gateHold && importOpen);
  const openGateImport = () => {
    setGateHold(true);
    setImportOpen(true);
  };
  const closeGateImport = () => {
    setGateHold(false);
    setImportOpen(false);
  };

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

  const { data: cities } = useCities(num(draft.provinceId) || undefined);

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
    }
    if (s === 3 && draft.photos.length === 0) return 'حداقل یک تصویر برای محصول بارگذاری کنید.';
    if (s === 4 && draft.description.trim().length < 30) return 'توضیحات محصول را کامل‌تر بنویسید (حداقل ۳۰ حرف).';
    return null;
  };

  const next = () => {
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
        photos: draft.photos.map((p) => p.file),
        // (دور ۵/۷؛ ۲۹-۱۱) شرایط معاملهٔ عمده — فیلتر پیشرفته همین‌ها را فیلتر می‌کند
        sellerType: draft.trade.sellerType ?? undefined,
        paymentTypes: draft.trade.paymentTypes,
        hasAnalysis: draft.trade.hasAnalysis === true,
        shipping: draft.trade.shipping === true,
        shippingPayer: draft.trade.shipping ? (draft.trade.shippingPayer ?? undefined) : undefined,
        commissionSale: draft.trade.commissionSale === true,
      });
      setFailedPhotos(result.failedPhotos);
      setCreatedId(result.id);
      setDone(true);
    } catch (err) {
      toast({ description: err instanceof Error && err.message ? err.message : 'خطا در ثبت محصول — دوباره تلاش کنید.' });
    }
  };

  // ─── تلاش دوباره عکس‌های ناموفق — محصول ثبت شده، فقط عکس‌ها مانده ───
  const retryPhotos = async () => {
    if (createdId == null || failedPhotos.length === 0) return;
    setRetryingPhotos(true);
    try {
      const { failed } = await retryProductPhotos(createdId, failedPhotos);
      setFailedPhotos(failed);
      if (failed.length === 0) {
        toast({ description: 'تصاویر محصول با موفقیت ذخیره شدند.' });
      } else {
        toast({ description: 'باز هم ذخیره نشد — دوباره تلاش کنید یا بعداً از ویرایش آگهی عکس بگذارید.' });
      }
    } finally {
      setRetryingPhotos(false);
    }
  };

  // ─── تصاویر ───
  const addFiles = (files: FileList | null) => {
    if (!files) return;
    let rejected = '';
    const slots = 4 - draft.photos.length;
    Array.from(files)
      .slice(0, Math.max(0, slots))
      .forEach((file) => {
        if (!/image\/jpe?g/.test(file.type)) {
          rejected = 'تصویر از نوع jpeg یا jpg باشد.';
          return;
        }
        if (file.size > 15 * 1024 * 1024) {
          rejected = 'حجم تصویر بسیار بالا است (بیش از ۱۵ مگابایت).';
          return;
        }
      });
    if (rejected) {
      setError(rejected);
      return;
    }

    // بهینه‌سازی سمت کلاینت (عرض ≤۱۲۰۰، حجم ≤۵۰۰KB) بعد پیش‌نمایش محلی
    void (async () => {
      const loaded: Draft['photos'] = [];
      for (const file of Array.from(files).slice(0, Math.max(0, slots))) {
        try {
          const optimized = await optimizeProductImage(file);
          const url = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.readAsDataURL(optimized);
          });
          loaded.push({ id: Date.now() + Math.random(), url, file: optimized });
        } catch {
          rejected = 'خواندن یکی از تصاویر ممکن نشد.';
        }
      }
      if (loaded.length > 0) {
        setDraft((d) => ({ ...d, photos: [...d.photos, ...loaded].slice(0, 4) }));
      }
      if (rejected) setError(rejected);
    })();
  };

  const featureOptions = (currentKey: string) =>
    PRODUCT_FEATURE_KEYS.filter((k) => k === currentKey || !draft.features.some((f) => f.key === k));

  const descLen = draft.description.trim().length;

  // ─── ظرفیت تکمیل — مودال «امکان ثبت محصول جدید را ندارید!» ───
  // هماهنگ با بک‌اند: فقط pending + confirmed ظرفیت می‌گیرند (رد شده و حذف
  // شده نه)؛ بسته فعال = نامحدود (capacity = -۱) و هرگز بلاک نمی‌شود
  const capacityFull = Boolean(
    mine && mine.capacity !== -1 &&
      mine.items.filter((p) => p.status === 'pending' || p.status === 'confirmed').length >= mine.capacity,
  );

  if (capacityFull && !done) {
    return (
      <div className="mx-auto max-w-xl">
        <PanelCard className="text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-red-50 text-red-500">
            <TrendingUp size={28} className="rotate-180" />
          </span>
          <h1 className="mt-4 text-base font-extrabold">امکان ثبت محصول جدید را ندارید!</h1>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            ظرفیت بسته رایگان شما (۲۰ آگهی) تکمیل شده است. با خرید یکی از بسته‌های اشتراک ایمچ،
            ثبت محصول برای شما نامحدود می‌شود.
          </p>
          <Button asChild className="mt-5 rounded-md">
            <Link href="/panel/pricing">خرید بسته اشتراک — ثبت نامحدود محصول</Link>
          </Button>
        </PanelCard>
      </div>
    );
  }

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
            آگهی «{[draft.leaf?.categoryName, draft.productType, draft.brand.trim()].filter(Boolean).join(' ')}» ثبت شد و پس از بررسی کارشناسان ایمچ، در «محصولات من»
            و نتایج بازار منتشر می‌شود.
          </p>

          {/* هشدار عکس‌های ذخیره‌نشده — دیگر بی‌صدا گم نمی‌شوند */}
          {failedPhotos.length > 0 && (
            <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-right">
              <p className="text-sm font-bold text-amber-800">
                ذخیره {failedPhotos.length.toLocaleString('fa-IR')} تصویر از {draft.photos.length.toLocaleString('fa-IR')} تصویر ناموفق بود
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
                {retryingPhotos ? 'در حال تلاش…' : 'تلاش دوباره ذخیره تصاویر'}
              </Button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              className="rounded-md"
              onClick={() => {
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

  const leaf = draft.leaf;
  /** ویژگی‌های تعریف‌شدهٔ دستهٔ فعلی (دور ۴) — ورودی برند آزاد فقط وقتی
   *  می‌ماند که دسته برند-اتریبیوتی نداشته باشد (مثل برنج) */
  const leafAttrs = useLeafAttrs(draft?.leaf?.key ?? draft?.leaf?.slug);
  const hasBrandAttr = leafAttrs.some((a) => a.key === 'brand');
  // خطای ولیدیشن مرحله — derived: به محض اصلاح ورودی همان لحظه پاک می‌شود
  // (خواسته مالک ۳-۱۱)؛ error فقط پیام‌های لحظه‌ای (مثل رد تصویر) است
  const shownStepError = attempted ? stepError(step) : null;

  // ─── گیت «اول ایمپورت» — قبل از فرم (۱۸-۱۱ دور ۲) ───
  if (gateActive) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="relative overflow-hidden rounded-lg border border-emphasis/25 bg-emphasis-soft p-6 text-center sm:p-8">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 start-1/2 w-40 -translate-x-1/2 text-emphasis/10"
          >
            <Globe className="size-full" strokeWidth={0.6} />
          </div>
          <div className="relative flex flex-col items-center gap-3">
            <span className="grid size-12 place-items-center rounded-xl bg-emphasis text-emphasis-foreground shadow-[0_2px_10px_rgba(249,115,22,0.35)]">
              <Globe size={24} />
            </span>
            <h1 className="text-base font-extrabold text-emphasis-deep">اول کالاهایتان را از وب جمع‌آوری کنید</h1>
            <p className="max-w-md text-xs leading-6 text-muted-foreground sm:text-[13px]">
              اگر در سایت‌ها و پلتفرم‌های عمده‌فروشی کالایی ثبت کرده‌اید، ایمچ آن‌ها را پیدا می‌کند و با قیمت، موجودی، حداقل سفارش و تصاویر، یک‌جا همین‌جا ثبت می‌کند. پس از پایان جمع‌آوری، ثبت محصول جدید برای شما باز می‌شود.
            </p>
            <Button
              onClick={openGateImport}
              className="mt-1 h-10 rounded-md bg-emphasis px-6 text-sm font-bold text-emphasis-foreground shadow-[0_2px_10px_rgba(249,115,22,0.4)] transition-all hover:bg-emphasis-deep"
            >
              <Globe size={16} />
              جستجو و ایمپورت از وب
            </Button>
          </div>
        </div>
        <WebImportModal open={importOpen} onClose={closeGateImport} autoMode="full" />
      </div>
    );
  }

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
              <div key={ph.id} className="relative size-24 overflow-hidden rounded-md border bg-secondary">
                {/* پیش‌نمایش محلی آپلود */}
                <img src={ph.url} alt="تصویر محصول" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label="حذف تصویر"
                  onClick={() => patch({ photos: draft.photos.filter((x) => x.id !== ph.id) })}
                  className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-500"
                >
                  <Trash2 size={13} />
                </button>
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
            accept="image/jpeg,image/jpg"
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

      {/* ─── مرحله ۷: تایید نهایی ─── */}
      {step === 6 && (
        <PanelCard className="space-y-4">
          {/* عنوان نهایی آگهی — برند به انتهایش چسبیده (خواسته مالک ۲-۱۱ دور ۱۸) */}
          <div className="rounded-md border border-dashed bg-secondary/50 px-4 py-3">
            <p className="text-[11px] text-muted-foreground">عنوان آگهی شما:</p>
            <p className="mt-0.5 text-sm font-extrabold">
              {[leaf?.categoryName, draft.productType.trim(), stripBrandWord(draft.brand)].filter(Boolean).join(' ')}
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
              <p className="mt-1 font-num font-extrabold">{toFa(draft.photos.length)}</p>
            </div>
          </div>

          {/* بخش ویژگی‌ها موقتاً خاموش (خواسته مالک ۳-۱۱) — کاربر ویژگی‌ها را در
              توضیحات می‌نویسد؛ بعداً تجربهٔ بهتر (مثلاً ویژگی‌های ساختاریافتهٔ دسته)
              پیاده می‌شود. برای فعال‌سازی: FEATURES_STEP_ENABLED = true */}
          {FEATURES_STEP_ENABLED && (
            <>
              <p className="text-sm leading-6 text-muted-foreground">
                ویژگی‌های محصول خود را با انتخاب «ویژگی» و نوشتن توضیح آن ثبت کنید — مثل: بسته‌بندی / کیسه ۵۰ کیلویی.
                (اختیاری است — تا {toFa(PRODUCT_FEATURE_KEYS.length)} ویژگی می‌توانید اضافه کنید.)
              </p>

              {draft.features.length === 0 && (
                <div className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
                  هنوز ویژگی‌ای اضافه نشده است (اختیاری).
                </div>
              )}

              {draft.features.map((f, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[220px_1fr_auto]">
                  <Select
                    value={f.key}
                    onValueChange={(v) => {
                      const features = [...draft.features];
                      features[i] = { ...features[i], key: v };
                      patch({ features });
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="یک مورد را انتخاب کنید" />
                    </SelectTrigger>
                    <SelectContent>
                      {featureOptions(f.key).map((k) => (
                        <SelectItem key={k} value={k}>
                          {k}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={f.value}
                    onChange={(e) => {
                      const features = [...draft.features];
                      features[i] = { ...features[i], value: e.target.value };
                      patch({ features });
                    }}
                    placeholder="توضیحات"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="حذف جزئیات"
                    className="text-red-500 hover:bg-red-50 hover:text-red-600"
                    onClick={() => patch({ features: draft.features.filter((_, j) => j !== i) })}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}

              {draft.features.length < PRODUCT_FEATURE_KEYS.length && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full rounded-md border-dashed"
                  onClick={() => patch({ features: [...draft.features, { key: '', value: '' }] })}
                >
                  <Plus size={15} /> افزودن ویژگی بیشتر
                  <span className="text-[10px] font-normal text-muted-foreground">
                    ({toFa(draft.features.length)} از {toFa(PRODUCT_FEATURE_KEYS.length)})
                  </span>
                </Button>
              )}
            </>
          )}

          {/* ── (دور ۵/۷) شرایط معامله و ویژگی‌های کالا (دور ۴) — حالا مرحلهٔ مستقل
              «ویژگی‌ها» (مرحلهٔ ۶) قبل از تأیید نهایی است؛ اینجا فقط خلاصه نشان
              داده می‌شود — تعداد ویژگی‌های ست‌شده و شرایط معامله ── */}
          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
            <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">
              ویژگی‌های ست‌شده: <b className="font-num">{toFa(draft.features.length)}</b>
            </span>
            {draft.trade.sellerType && (
              <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">
                {draft.trade.sellerType}
              </span>
            )}
            {(draft.trade.paymentTypes?.length ?? 0) > 0 && (
              <span className="rounded-full bg-secondary/60 px-3 py-1 font-bold">
                {draft.trade.paymentTypes?.join('، ')}
              </span>
            )}
          </div>
        </PanelCard>
      )}

      {/* خطا + دکمه‌های ناوبری */}
      <div className="sticky bottom-16 z-10 rounded-lg border bg-card/95 p-3 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] backdrop-blur lg:bottom-4">
        {shownStepError ?? error ? (
          <p className="mb-2 rounded-md bg-red-50 px-3 py-2 text-xs font-bold text-red-600">
            {shownStepError ?? error}
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-md"
            disabled={step === 0}
            onClick={() => goTo(Math.max(0, step - 1))}
          >
            <ArrowRight size={15} /> مرحله قبل
          </Button>
          {step < 6 ? (
            /* ادامه — بزرگ‌تر + فلش رو‌به‌بیرون/چپ = جهت پیشرفت RTL (خواسته مالک ۳-۱۱) */
            <Button
              type="button"
              className="h-12 min-w-32 rounded-md px-6 text-sm font-extrabold md:h-13"
              onClick={next}
            >
              ادامه <ArrowLeft size={17} />
            </Button>
          ) : (
            <Button
              type="button"
              className="h-12 min-w-32 rounded-md px-6 text-sm font-extrabold md:h-13"
              onClick={() => void finalize()}
              disabled={submit.isPending}
            >
              {submit.isPending ? 'در حال ثبت…' : 'ثبت نهایی'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
