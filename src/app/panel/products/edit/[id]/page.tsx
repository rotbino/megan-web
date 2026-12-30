'use client';


/**
 * ویرایش آگهی — فرم بازِ تک‌صفحه‌ای (خواسته مالک ۴-۱۱؛ جایگزین ویزارد):
 *  • همهٔ بخش‌های ویزارد زیر هم آمده‌اند و کاربر هر بخش را که خواست جداگانه
 *    ویرایش می‌کند — دسکتاپ دو ستونه (ویرایش راحت‌تر)، موبایل تک‌ستونه.
 *  • دسته‌بندی فشرده: فقط مسیر فعلی + مداد ویرایش که کسکید انتخاب را باز
 *    می‌کند و با انتخاب برگ تازه جمع می‌شود (خواسته مالک ۱۱-۱۱).
 *  • بدون تایید مجدد: آگهی تاییدشده تاییدشده می‌ماند و تغییرات بلافاصله
 *    زنده است؛ فقط آگهی ردشده برای بازبینی اصلاحات «در انتظار» می‌شود.
 *  • خطای اعتبارسنجی هر بخش زیر همان بخش می‌نشیند و به محض اصلاح ورودی
 *    همان لحظه پاک می‌شود (قانون §۹ RULES — derived state).
 *  • برند: پاک‌سازی واژهٔ «برند» موقع blur و ذخیره (خواسته مالک ۳-۱۱).
 */

import { useEffect, useRef, useState } from 'react';
import { imgSrc } from '@/lib/image-host';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { findCategoryPath } from '@/lib/categories';
import {
  ArrowRight,
  ChevronLeft,
  ImageIcon,
  ImagePlus,
  Loader2,
  PartyPopper,
  Pencil,
  Save,
  Tag,
  Trash2,
  Warehouse,
} from 'lucide-react';
import { useCategoryTree, useCities, useMyProductDetail, useProvinces, useUpdateMyProduct } from '@/lib/mock/hooks';
import { retryProductPhotos, type ProductSubmitProgress } from '@/lib/mock/api';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CategoryCascade } from '@/components/panel/product-form/category-cascade';
import { PriceValidityPicker } from '@/components/panel/product-form/price-validity-picker';
import { ProductAttrsCard, useLeafAttrs } from '@/components/panel/product-form/product-attrs';
import { TradeTermsCard, type TradeTermsValue } from '@/components/panel/product-form/trade-terms';
import {
  ConsumerPricingCard,
  EMPTY_CONSUMER,
  consumerError,
  consumerSubmitValue,
  type ConsumerPricingValue,
} from '@/components/panel/product-form/consumer-pricing-card';
import { PanelCard } from '@/components/panel/panel-parts';
import { UnitInput } from '@/components/shared/unit-input';
import { isBackendFriendlyImage, isLikelyImageFile, optimizeProductImage } from '@/lib/image-optimize';
import { toFa } from '@/lib/format';
import { cn, scrollPanelTop, stripBrandWord } from '@/lib/utils';
import type { Category, ProductFeature, ProductStatus } from '@/lib/types';

const num = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0;

const DESCRIPTION_MAX = 3000;

interface ExistingPhoto {
  id: string;
  url: string;
}
interface NewPhoto {
  id: number;
  /** (۲۷-۱۲) تا آماده‌شدن فایل سبک‌شده null است و کاشی اسپینرِ «بهینه‌سازی» است */
  url: string | null;
  file: File | null;
  status: 'preparing' | 'ready' | 'error';
  error?: string;
}

interface EditDraft {
  path: Category[];
  leaf: Category | null;
  productType: string;
  /** برند اختیاری — از ویژگی «برند» پیش‌پر می‌شود، به انتهای عنوان می‌چسبد */
  brand: string;
  provinceId: string;
  cityId: string;
  stock: string;
  minSaleAmount: string;
  minSalePrice: string;
  /** اعتبار قیمت به روز (۷-۱۱ دور هفدهم) — سقف ۳۰ روز = حداکثر یک ماه
   *  (خواسته مالک ۱۹-۱۱ عصر): رکورد بالای ۳۰ (ایمپورتی‌های ۱۰ ساله = ۳۶۵۰)
   *  با ۳۰ پیش‌پر و در ذخیره به ۳۰ محدود می‌شود؛ ثبت‌نشده = پیش‌فرض ۳ روز */
  priceValidityDays: number | null;
  description: string;
  features: ProductFeature[];
  /** (۲۸-۱۱ دور ۵) شرایط معاملهٔ عمده — نوع فروشنده/پرداخت/گواهی/باربری */
  trade: TradeTermsValue;
  /** (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده + تخفیف پله‌ای */
  consumer: ConsumerPricingValue;
}

/** مسیر دسته در درخت v2 — (۲۶-۱۱) با کلید v2 آگهی حل می‌شود */
function buildPath(tree: Category[], v2Key: string | null | undefined): { path: Category[]; leaf: Category | null } {
  if (!v2Key) return { path: [], leaf: null };
  const path = findCategoryPath(tree, v2Key) ?? [];
  return { path, leaf: path.at(-1) ?? null };
}

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const productId = Number(params?.id);
  const { toast } = useToast();
  const { data: detail, isLoading: loadingDetail, error: detailError } = useMyProductDetail(
    Number.isFinite(productId) && productId > 0 ? productId : null,
  );
  const { data: tree } = useCategoryTree();
  const { data: provinces } = useProvinces();
  const submit = useUpdateMyProduct();

  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [existingPhotos, setExistingPhotos] = useState<ExistingPhoto[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([]);
  /** وضعیت پس از ذخیره — بدون تایید مجدد: تاییدشده همان‌جا زنده می‌ماند */
  const [doneStatus, setDoneStatus] = useState<ProductStatus | null>(null);
  // عکس‌های ناموفق آپلود در ویرایش — هشدار + تلاش دوباره
  const [failedPhotos, setFailedPhotos] = useState<File[]>([]);
  const [retryingPhotos, setRetryingPhotos] = useState(false);
  /** (۲۷-۱۲) پیشرفت ذخیره — فاز + درصد واقعی آپلود (حس گیر کردن نمی‌ماند) */
  const [submitProgress, setSubmitProgress] = useState<ProductSubmitProgress | null>(null);
  /** تلاش برای ذخیره — تا آن موقع خطای بخش‌ها نشان داده نمی‌شود و بعد
   *  از آن، هر خطا به محض اصلاح همان ورودی پاک می‌شود (derived) */
  const [attempted, setAttempted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /** دسته‌بندی فشرده (خواسته مالک ۱۱-۱۱): به‌طور پیش‌فرض فقط مسیر فعلی +
   *  مداد ویرایش دیده می‌شود؛ مداد کسکید انتخاب را باز می‌کند و «انصراف»
   *  به دستهٔ لحظهٔ باز شدن برمی‌گرداند */
  const [catEditing, setCatEditing] = useState(false);
  const [catBackup, setCatBackup] = useState<{ path: Category[]; leaf: Category | null }>({
    path: [],
    leaf: null,
  });
  /** کشیدن‌ورهاختن تصویر روی کادر تصاویر — بازخورد بصری کادر */
  const [dragOn, setDragOn] = useState(false);

  const provinceIdNum = draft ? num(draft.provinceId) : 0;
  const { data: cities } = useCities(provinceIdNum || undefined);

  /** ویژگی‌های تعریف‌شدهٔ دستهٔ فعلی (دور ۴) — برای فرم: کادر دسته‌بندی تمام‌عرض
   *  + بخش «ویژگی‌های کالا» زیر فرم + مخفی‌کردن ورودی برند آزاد وقتی برند
   *  جزو اتریبیوت‌های دسته است (مثل برنج: «بدون برند»/برندهای ایرانی/خارجی) */
  const leafAttrs = useLeafAttrs(draft?.leaf?.key ?? draft?.leaf?.slug);
  const hasBrandAttr = leafAttrs.some((a) => a.key === 'brand');

  // ─── پیش‌پر کردن فرم از دیتای واقعی آگهی (الگوی controlled-late) ───
  if (detail && tree && !draft) {
    const p = detail.product;
    const { path, leaf } = buildPath(tree, p.v2Key);
    const brandFeature = (p.features ?? []).find((f) => f.key === 'برند' && f.value?.trim());
    const brand = brandFeature?.value.trim() ?? '';
    const leafName = leaf?.categoryName ?? '';
    let remainder = p.productName.startsWith(leafName)
      ? p.productName.slice(leafName.length).trim()
      : p.productName;
    if (brand && remainder.toLowerCase().endsWith(brand.toLowerCase())) {
      remainder = remainder.slice(0, remainder.length - brand.length).trim();
    }
    setDraft({
      path,
      leaf,
      productType: remainder,
      brand,
      provinceId: String(p.provinceId),
      cityId: String(p.cityId),
      stock: p.stock ? p.stock.toLocaleString('en-US') : '',
      minSaleAmount: p.minSaleAmount ? p.minSaleAmount.toLocaleString('en-US') : '',
      minSalePrice: p.minSalePrice ? p.minSalePrice.toLocaleString('en-US') : '',
      // اعتبار با سقف ۳۰ روز پیش‌پر می‌شود (خواسته مالک ۱۹-۱۱ عصر) — رکورد
      // بالای ۳۰ (مثل ۳۶۵۰ آگهی‌های ایمپورتی) به ۳۰ بریده و ثبت‌نشده = ۳ روز
      priceValidityDays: Math.min(
        p.priceValidityDays && p.priceValidityDays >= 1 ? p.priceValidityDays : 3,
        30,
      ),
      description: p.description ?? '',
      // «برند» هم داخل features می‌ماند (دور ۴): اگر دسته برند-اتریبیوتی دارد
      // (مثل برنج) بخش «ویژگی‌های کالا» همان را مصرف/مدیریت می‌کند؛ وگرنه
      // ورودی آزاد برند + انتهای عنوان — منطق ذخیره به hasBrandAttr تصمیم می‌گیرد
      features: (p.features ?? []).map((f) => ({ ...f })),
      // (۲۸-۱۱ دور ۵) شرایط معاملهٔ عمده — پیش‌پر از رکورد
      trade: {
        sellerType: p.sellerType ?? null,
        paymentTypes: p.paymentTypes ?? [],
        hasAnalysis: p.hasAnalysis ?? false,
        shipping: p.shipping ?? false,
        shippingPayer: p.shippingPayer ?? null,
        commissionSale: p.commissionSale ?? false,
      },
      // (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — پیش‌پر از رکورد؛
      // آگهی‌های قدیمی/ایمپورتی خالی می‌آیند (بخش اختیاری)
      consumer: {
        consumerUnitAmount:
          p.consumerUnitAmount && p.consumerUnitAmount > 0
            ? p.consumerUnitAmount.toLocaleString('en-US')
            : '',
        // (۳۰-۱۲ بازنگری) رکوردهای قدیمی بدون واحدِ مصرف با تعداد > ۱ یعنی
        // «عدد در بسته» (نمایش همیشه عدد فرض می‌کرد) — همان را صریح می‌کنیم تا
        // قانون «واحد یکسان = نسبت ۱» آن‌ها را له نکند
        consumerUnit:
          p.consumerUnit ?? (p.consumerUnitAmount && p.consumerUnitAmount > 1 ? 'عدد' : ''),
        consumerPrice:
          p.consumerPrice && p.consumerPrice > 0 ? p.consumerPrice.toLocaleString('en-US') : '',
        tiers: (p.tieredDiscounts ?? []).map((t) => ({
          min: t.min.toLocaleString('en-US'),
          percent: t.percent.toLocaleString('en-US'),
          // (۳۰-۱۲ بازنگری) قیمت دقیقِ ذخیره‌شدهٔ پله — اگر فروشنده با قیمت وارد کرده
          price: t.price && t.price > 0 ? t.price.toLocaleString('en-US') : '',
          lastEdit: (t.price && t.price > 0 ? 'price' : 'percent') as 'price' | 'percent',
        })),
      },
    });
    setExistingPhotos(detail.photoFiles.map((f) => ({ id: f.id, url: f.thumbUrl ?? f.url })));
  }

  const patch = (p: Partial<EditDraft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  const totalPhotos = existingPhotos.length + newPhotos.length;
  /** (۲۷-۱۲) عکس‌های تازهٔ در حال سبک‌شدن / آمادهٔ ارسال */
  const newPhotosPreparing = newPhotos.some((p) => p.status === 'preparing');
  const readyNewPhotos = newPhotos.filter((p) => p.status === 'ready');

  // آزادسازی آدرس‌های blob پیش‌نمایش هنگام ترک صفحه + قفل خروج هنگام ذخیره
  const newPhotosRef = useRef<NewPhoto[]>([]);
  useEffect(() => {
    newPhotosRef.current = newPhotos;
  }, [newPhotos]);
  useEffect(
    () => () => {
      newPhotosRef.current.forEach((p) => {
        if (p.url?.startsWith('blob:')) URL.revokeObjectURL(p.url);
      });
    },
    [],
  );
  useEffect(() => {
    if (!submit.isPending) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [submit.isPending]);

  // ─── اعتبارسنجی هر بخش — derived: با اصلاح ورودی همان لحظه پاک می‌شود ───
  const sectionErrors = (d: EditDraft | null): Record<string, string | null> => {
    if (!d) return {};
    const leaf = d.leaf;
    return {
      category: !leaf ? 'دسته بندی محصول را انتخاب کنید.' : null,
      info: !d.productType.trim()
        ? `نوع ${leaf?.categoryName ?? 'کالا'} خود را وارد کنید.`
        : !d.provinceId
          ? 'استان مبدا را انتخاب کنید.'
          : !d.cityId
            ? 'شهر مبدا را انتخاب کنید.'
            : null,
      pricing:
        num(d.stock) < 1
          ? 'میزان موجودی محصول را وارد کنید.'
          : num(d.minSaleAmount) < 1
            ? 'حداقل سفارش را وارد کنید.'
            : num(d.minSaleAmount) > num(d.stock)
              ? 'حداقل سفارش نمی‌تواند از موجودی بیشتر باشد.'
              : num(d.minSalePrice) < 1000
                ? 'قیمت صحیح را وارد کنید.'
                : consumerError(d.consumer, d.minSalePrice) || null,
      photos: existingPhotos.length + readyNewPhotos.length === 0 && !newPhotosPreparing ? 'حداقل یک تصویر برای محصول نگه دارید.' : null,
      description:
        d.description.trim().length < 30 ? 'توضیحات محصول را کامل‌تر بنویسید (حداقل ۳۰ حرف).' : null,
    };
  };

  const save = async () => {
    if (!draft?.leaf) return;
    setAttempted(true);
    const errs = sectionErrors(draft);
    if (Object.values(errs).some(Boolean)) {
      scrollPanelTop('smooth');
      return;
    }
    // برند به آخر عنوان می‌چسبد + به‌صورت ویژگی «برند» ذخیره می‌شود؛
    // واژهٔ «برند» ورودی همین‌جا هم پاک می‌شود (خواسته مالک ۳-۱۱) —
    // مگر آن‌که دسته برند را جزو اتریبیوت‌هایش تعریف کرده باشد (برنج — دور ۴):
    // برند را چیپ‌های «ویژگی‌های کالا» می‌گیرند (بدون برند/برندهای کشور) و
    // نه ورودی آزاد؛ features همان بخش مدیریتش می‌کند
    const brand = hasBrandAttr ? '' : stripBrandWord(draft.brand);
    const fullName = [draft.leaf.categoryName, draft.productType.trim(), brand].filter(Boolean).join(' ');
    setSubmitProgress(null);
    try {
      const result = await submit.mutateAsync({
        id: productId,
        productName: fullName,
        v2Key: draft.leaf.key ?? draft.leaf.slug,
        provinceId: num(draft.provinceId),
        cityId: num(draft.cityId),
        stock: num(draft.stock),
        minSaleAmount: num(draft.minSaleAmount),
        minSalePrice: num(draft.minSalePrice),
        // اعتبار همیشه عددی ۱..۳۰ است (سقف ۳۰ روز — خواسته مالک ۱۹-۱۱ عصر)
        priceValidityDays: draft.priceValidityDays ?? undefined,
        description: draft.description,
        features: [
          ...draft.features.filter(
            (f) => f.key && f.value.trim() && (hasBrandAttr ? true : f.key !== 'برند'),
          ),
          ...(!hasBrandAttr && brand ? [{ key: 'برند', value: brand }] : []),
        ],
        newPhotos: readyNewPhotos.map((p) => p.file!),
        removedPhotoIds,
        // (۲۷-۱۲) پیشرفت واقعی روی دکمه — فاز create/cleanup/upload + درصد آپلود
        onProgress: (p) => setSubmitProgress(p),
        // (دور ۵/۷/۲۹-۱۱) شرایط معاملهٔ عمده — فرم مقدار واقعی می‌فرستد (خالی = پاک‌شدن)
        sellerType: draft.trade.sellerType ?? undefined,
        paymentTypes: draft.trade.paymentTypes,
        hasAnalysis: draft.trade.hasAnalysis === true,
        shipping: draft.trade.shipping === true,
        shippingPayer: draft.trade.shipping ? (draft.trade.shippingPayer ?? undefined) : undefined,
        commissionSale: draft.trade.commissionSale === true,
        // (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — مقدار واقعی فرستاده می‌شود
        // (خالی = پاک‌شدن اعلام قبلی؛ مثل بقیهٔ فیلدهای فرم)
        ...consumerSubmitValue(draft.consumer, draft.leaf?.unit || 'کیلوگرم'),
      });
      setFailedPhotos(result.failedPhotos);
      setDoneStatus(result.status ?? 'pending');
      // عکس‌های تازه رفتند — کاشی‌ها جمع می‌شوند تا ذخیرهٔ بعدی تکراری نفرستند
      newPhotos.forEach((p) => {
        if (p.url?.startsWith('blob:')) URL.revokeObjectURL(p.url);
      });
      setNewPhotos([]);
    } catch (err) {
      setSubmitProgress(null);
      toast({ description: err instanceof Error && err.message ? err.message : 'خطا در ذخیره ویرایش — دوباره تلاش کنید.' });
    }
  };

  // ─── تلاش دوباره عکس‌های ناموفق ویرایش ───
  const retryPhotos = async () => {
    if (failedPhotos.length === 0) return;
    setRetryingPhotos(true);
    setSubmitProgress(null);
    try {
      const { failed } = await retryProductPhotos(productId, failedPhotos, (p) => setSubmitProgress(p));
      setFailedPhotos(failed);
      if (failed.length === 0) {
        toast({ description: 'تصاویر محصول با موفقیت ذخیره شدند.' });
      } else {
        toast({ description: 'باز هم ذخیره نشد — دوباره تلاش کنید یا بعداً دوباره ویرایش کنید.' });
      }
    } finally {
      setRetryingPhotos(false);
      setSubmitProgress(null);
    }
  };

  // ─── تصاویر جدید — هر نوع عکسی پذیرفته می‌شود؛ بهینه‌سازی خودکار سمت کلاینت
  //     (گزارش مالک ۲۷-۱۲: «به حجم یا اندازهٔ تصویر گیر می‌دهد» — دیگر هیچ
  //     گیری به فرمت/حجم نمی‌دهیم؛ کاشیِ «بهینه‌سازی» همان لحظه می‌نشیند) ───
  const addFiles = (files: FileList | null) => {
    if (!files || !draft) return;
    const picked = Array.from(files);
    if (picked.length === 0) return;
    const slots = Math.max(0, 4 - totalPhotos);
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
    setNewPhotos((prev) => [...prev, ...placeholders].slice(0, 4));

    // بهینه‌سازی موازی — عکس سنگین موبایل سبک می‌شود و کاشی زنده می‌شود
    void Promise.allSettled(
      accepted.map(async (file, i) => {
        const ph = placeholders[i];
        const fail = (message: string) =>
          setNewPhotos((prev) =>
            prev.map((p) => (p.id === ph.id ? { ...p, status: 'error' as const, error: message } : p)),
          );
        try {
          const optimized = await optimizeProductImage(file);
          if (optimized === file && !isBackendFriendlyImage(file)) {
            fail('این قالب در مرورگر شما قابل پردازش نیست — عکس را از گالری انتخاب کنید.');
            return;
          }
          const url = URL.createObjectURL(optimized);
          setNewPhotos((prev) =>
            prev.map((p) => (p.id === ph.id ? { ...p, url, file: optimized, status: 'ready' as const } : p)),
          );
        } catch {
          fail('پردازش این عکس ممکن نشد — عکس دیگری انتخاب کنید.');
        }
      }),
    );
  };

  const removeNewPhoto = (id: number) => {
    setNewPhotos((prev) => {
      const gone = prev.find((p) => p.id === id);
      if (gone?.url?.startsWith('blob:')) URL.revokeObjectURL(gone.url);
      return prev.filter((p) => p.id !== id);
    });
  };

  // (۲۷-۱۲) متن فاز جاری برای نوار پیشرفت/دکمهٔ ذخیره
  const submitPhaseLabel =
    submitProgress?.phase === 'upload'
      ? `بارگذاری تصاویر — ${toFa(submitProgress.done)} از ${toFa(submitProgress.total)}`
      : submitProgress?.phase === 'cleanup'
        ? 'به‌روزرسانی تصاویر…'
        : 'در حال ذخیره…';

  // ─── حالت‌های بارگذاری/خطا ───
  if (loadingDetail) {
    return (
      <div className="grid h-64 place-items-center text-sm text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }
  if (detailError || (!detail && !loadingDetail)) {
    return (
      <div className="mx-auto max-w-xl">
        <PanelCard className="text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-red-50 text-red-500">
            <ImageIcon size={24} />
          </span>
          <h1 className="mt-3 text-base font-extrabold">آگهی یافت نشد</h1>
          <p className="mt-2 text-sm text-muted-foreground">این آگهی متعلق به شما نیست یا حذف شده است.</p>
          <Button asChild className="mt-4 rounded-md">
            <Link href="/panel/products">بازگشت به محصولات من</Link>
          </Button>
        </PanelCard>
      </div>
    );
  }

  // ─── صفحه موفقیت — بدون تایید مجدد (خواسته مالک ۴-۱۱) ───
  if (doneStatus) {
    const live = doneStatus === 'confirmed';
    return (
      <div className="mx-auto max-w-xl">
        <PanelCard className="text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <PartyPopper size={28} />
          </span>
          <h1 className="mt-4 text-base font-extrabold">تغییرات آگهی ذخیره شد</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {live ? (
              <>
                آگهی «{draft?.leaf?.categoryName} {draft?.productType}» ویرایش شد و تغییرات{' '}
                <b className="text-emerald-600">بلافاصله</b> روی آگهی شما اعمال شد — نیازی به تایید مجدد نیست.
              </>
            ) : (
              <>آگهی «{draft?.leaf?.categoryName} {draft?.productType}» ویرایش شد و در انتظار تایید کارشناسان آیمچ است.</>
            )}
          </p>

          {/* هشدار عکس‌های ذخیره‌نشده — دیگر بی‌صدا گم نمی‌شوند */}
          {failedPhotos.length > 0 && (
            <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-right">
              <p className="text-sm font-bold text-amber-800">
                ذخیره {failedPhotos.length.toLocaleString('fa-IR')} تصویر ناموفق بود
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-700">
                ویرایش ذخیره شد اما تصاویر جدید ذخیره نشدند — دوباره تلاش کنید.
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
            <Button className="rounded-md" onClick={() => router.push(`/panel/products?tab=${live ? 'confirmed' : 'pending'}`)}>
              مشاهده محصول در لیست محصولات
            </Button>
            {/* ادامهٔ ویرایش — فرم باز است، برگشت سریع */}
            <Button variant="outline" className="rounded-md" onClick={() => setDoneStatus(null)}>
              ادامه ویرایش
            </Button>
          </div>
        </PanelCard>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="grid h-64 place-items-center text-sm text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  const leaf = draft.leaf;
  // خطاهای بخش‌ها — فقط بعد از تلاش ذخیره؛ derived و خوداصلاح (قانون §۹)
  const errs = attempted ? sectionErrors(draft) : {};
  const SectionError = ({ id }: { id: string }) =>
    errs[id] ? (
      <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-bold text-red-600">{errs[id]}</p>
    ) : null;

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-24 lg:pb-20">
      {/* سربرگ — بازگشت + عنوان */}
      <div className="flex items-center gap-3">
        <Button
          asChild
          variant="outline"
          size="icon"
          className="size-10 shrink-0 rounded-full"
          aria-label="بازگشت به محصولات من"
          title="بازگشت"
        >
          <Link href="/panel/products">
            <ArrowRight size={17} />
          </Link>
        </Button>
        <div className="min-w-0">
          <h1 className="text-base font-extrabold sm:text-lg">ویرایش محصول</h1>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            هر بخش را که خواستید جداگانه ویرایش کنید و در پایان ذخیره کنید — بدون تایید مجدد.
          </p>
        </div>
      </div>

      {/* فرم باز — دسکتاپ دو ستونه، موبایل تک‌ستونه (خواسته مالک ۴-۱۱)؛
          دسته‌بندی تمام‌عرض بالای دو ستون (خواستهٔ مالک ۲۸-۱۱ دور ۴: نیم‌صفحه
          کسکید را جمع و زشت می‌کرد) */}
      <PanelCard className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-extrabold">
          <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
            <Tag size={14} />
          </span>
          دسته بندی
        </h2>

        {/* حالت فشرده — فقط دستهٔ فعلی + مداد ویرایش (خواسته مالک ۱۱-۱۱) */}
        {!catEditing ? (
          <button
            type="button"
            onClick={() => {
              setCatBackup({ path: draft.path, leaf: draft.leaf });
              setCatEditing(true);
            }}
            title="تغییر دسته بندی"
            aria-label="تغییر دسته بندی محصول"
            className="group flex w-full items-center gap-2 rounded-md border bg-secondary/40 px-3.5 py-3 text-start transition-colors hover:border-primary/40 hover:bg-secondary/70"
          >
            {draft.path.length > 0 ? (
              <span className="flex min-w-0 flex-wrap items-center gap-1 text-[13px] font-bold text-primary">
                {draft.path.map((c, i) => (
                  <span key={c.id} className="flex items-center gap-1">
                    {i > 0 && <ChevronLeft size={12} className="text-muted-foreground/60" aria-hidden />}
                    {c.categoryName}
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-[13px] font-bold text-muted-foreground">انتخاب دسته بندی محصول</span>
            )}
            <Pencil
              size={15}
              className="ms-auto shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
              aria-hidden
            />
          </button>
        ) : (
          /* حالت ویرایش — کسکید کامل تمام‌عرض + انصراف به دستهٔ قبلی */
          <div className="space-y-2">
            <CategoryCascade
              value={{ path: draft.path, leaf: draft.leaf }}
              onChange={(v) => {
                patch({ path: v.path, leaf: v.leaf });
                // برگ تازه انتخاب شد → جمع کن و مسیر جدید را فشرده نشان بده
                if (v.leaf) setCatEditing(false);
              }}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  patch({ path: catBackup.path, leaf: catBackup.leaf });
                  setCatEditing(false);
                }}
                className="text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
              >
                انصراف و بازگشت
              </button>
            </div>
          </div>
        )}
        <SectionError id="category" />
      </PanelCard>

      {/* (۲۹-۱۱ بازخورد مالک) دسکتاپ دو ستونه — ستون راست: اطلاعات + تصاویر
          (کادر تصاویر زیر اطلاعات تا با ستون موجودی/قیمت تراز شود)؛ ستون چپ:
          موجودی و قیمت؛ «ویژگی‌های کالا» بلافاصله زیر همین گرید می‌آید */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* ستون راست: اطلاعات محصول + تصاویر */}
        <div className="space-y-4">
          <PanelCard className="space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
                <Tag size={14} />
              </span>
              اطلاعات محصول
            </h2>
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

            {/* برند — (۲۹-۱۱ بازخورد مالک) همیشه جزو ویژگی‌های کالاست؛ بدون
                تقسیم ایرانی/خارجی: بدون برند / دارای برند (نام) یا لیست برندهای دسته */}
            <p className="rounded-lg bg-secondary/60 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
              برند این کالا در بخش <b className="font-bold text-foreground/70">«ویژگی‌های کالا»</b> (زیر همین فرم)
              انتخاب می‌شود — بدون برند / دارای برند / برندهای همین دسته.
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
            <SectionError id="info" />
          </PanelCard>

          {/* تصاویر — (۲۹-۱۱ بازخورد مالک) زیر کادر اطلاعات؛ دکمهٔ انتخاب =
              مربع هم‌اندازهٔ بقیهٔ تصاویر با عنوان «تصویر جدید»؛ کل کادر = ناحیهٔ
              رهاسازی عکس (کشیدن‌ورهاختن) */}
          <PanelCard className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
                  <ImageIcon size={14} />
                </span>
                تصاویر محصول
              </h2>
              <span className="shrink-0 text-[10.5px] text-muted-foreground">
                حداکثر {toFa(4)} تصویر — {toFa(totalPhotos)} فعلی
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
              {existingPhotos.map((ph) => (
                <div key={ph.id} className="relative size-20 overflow-hidden rounded-md border bg-secondary">
                  <img src={imgSrc(ph.url)} alt="تصویر فعلی محصول" className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label="حذف تصویر"
                    onClick={() => {
                      setExistingPhotos((prev) => prev.filter((x) => x.id !== ph.id));
                      setRemovedPhotoIds((prev) => [...prev, ph.id]);
                    }}
                    className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-500"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {newPhotos.map((ph) => (
                <div
                  key={ph.id}
                  className={cn(
                    'relative size-20 overflow-hidden rounded-md border-2 border-primary/40 bg-secondary',
                    ph.status === 'preparing' && 'border-dashed',
                    ph.status === 'error' && 'border-red-300 bg-red-50',
                  )}
                >
                  {ph.status === 'ready' && ph.url ? (
                    <>
                      <img src={imgSrc(ph.url)} alt="تصویر جدید محصول" className="size-full object-cover" />
                      <button
                        type="button"
                        aria-label="حذف تصویر جدید"
                        onClick={() => removeNewPhoto(ph.id)}
                        className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-500"
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  ) : ph.status === 'preparing' ? (
                    // (۲۷-۱۲) بهینه‌سازی دیگر بی‌صدا نیست — کاشی خودش می‌گوید چه می‌گذرد
                    <div className="grid size-full place-items-center gap-1 text-center">
                      <Loader2 size={16} className="animate-spin text-primary" aria-hidden />
                      <span className="text-[9px] font-bold text-muted-foreground">بهینه‌سازی…</span>
                    </div>
                  ) : (
                    <div className="grid size-full place-items-center p-1.5 text-center">
                      <span className="text-[8.5px] font-bold leading-4 text-red-600">{ph.error}</span>
                      <button
                        type="button"
                        aria-label="حذف تصویر جدید"
                        onClick={() => removeNewPhoto(ph.id)}
                        className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-500"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {/* «تصویر جدید» — مربع دقیقاً هم‌اندازهٔ بقیهٔ تصاویر؛ حذف دکمهٔ بزرگ
                  قدیمی ارتفاع کادر را نصف کرد */}
              {totalPhotos < 4 && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="افزودن تصویر جدید"
                  className="grid size-20 cursor-pointer place-items-center gap-0.5 rounded-md border-2 border-dashed border-border bg-secondary/40 text-center transition-colors hover:border-primary/50 hover:bg-secondary/70"
                >
                  <ImagePlus size={16} className="text-primary" aria-hidden />
                  <span className="text-[9.5px] font-bold text-muted-foreground">تصویر جدید</span>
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
            <SectionError id="photos" />
          </PanelCard>
        </div>

        {/* ستون چپ: موجودی و قیمت */}
        <div className="space-y-4">
          <PanelCard className="space-y-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
                <Warehouse size={14} />
              </span>
              موجودی و قیمت
            </h2>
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
            {/* اعتبار قیمت (خواسته مالک ۷-۱۱ دور هفدهم) — بعد از این پنجره بدون
                آپدیت، آگهی بج «قیمت منقضی شده» می‌گیرد؛ ۱ تا ۵ روز + سایر،
                پیش‌فرض ۳ روز */}
            <div className="space-y-2.5">
              <Label>
                اعتبار قیمت <span className="text-muted-foreground">(به روز)</span>
              </Label>
              <PriceValidityPicker
                value={draft.priceValidityDays}
                onChange={(d) => patch({ priceValidityDays: d })}
                ariaLabel="اعتبار قیمت به روز"
              />
              <p className="text-[11px] leading-5 text-muted-foreground">
                بعد از این مهلت، اگر قیمت را تازه نکنید روی آگه‌تان «قیمت منقضی شده» نمایش داده می‌شود.
              </p>
            </div>
            {/* (۳۰-۱۲ سلام‌تامین) قیمت مصرف‌کننده + سود خریدار + تخفیف پله‌ای —
                بخش اختیاری؛ خالی‌گذاشتن = پاک‌شدن اعلام قبلی */}
            <ConsumerPricingCard
              value={draft.consumer}
              onChange={(consumer) => patch({ consumer })}
              wholesaleUnit={leaf?.unit ?? 'کیلوگرم'}
              wholesalePrice={draft.minSalePrice}
            />
            <SectionError id="pricing" />
          </PanelCard>
        </div>
      </div>

      {/* ═══ ویژگی‌های کالا — (۲۹-۱۱ بازخورد مالک) بلافاصله زیر دو ستون
          (اطلاعات+تصاویر / موجودی و قیمت) تا بهتر جلوی چشم باشد؛ چیپ‌های
          تک‌انتخابی از اتریبیوت‌های همین دسته (تاکسونومی v2) — همین‌ها فیلتر
          پیشرفتهٔ عمده می‌گیرند ═══ */}
      {draft.leaf && (
        <PanelCard>
          <ProductAttrsCard
            leafKey={draft.leaf.key ?? draft.leaf.slug}
            features={draft.features}
            onChange={(features) => patch({ features })}
          />
        </PanelCard>
      )}

      {/* توضیحات — تمام‌عرض */}
      <PanelCard className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-extrabold">
          <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
            <Tag size={14} />
          </span>
          توضیحات محصول
        </h2>
        <Textarea
          dir="rtl"
          rows={14}
          value={draft.description}
          onChange={(e) => {
            if (e.target.value.length <= DESCRIPTION_MAX) patch({ description: e.target.value });
          }}
          className="min-h-56 resize-none text-sm leading-8 md:min-h-64"
          placeholder="کیفیت ویژگیها، بسته بندی، قیمت در حجم های مختلف، شرایط ارسال، محدوده ارسال، تخفیفات همکاری و هر چیزی که خریداران محصولات شما باید بدانند"
          maxLength={DESCRIPTION_MAX}
        />
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-num text-muted-foreground">
            {toFa(draft.description.trim().length)} / {toFa(DESCRIPTION_MAX)} نویسه
          </span>
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 font-bold',
              draft.description.trim().length >= 100 ? 'bg-emerald-50 text-emerald-600' : 'bg-secondary text-muted-foreground',
            )}
          >
            {draft.description.trim().length >= 100 ? 'کافی' : 'کوتاه'}
          </span>
        </div>
        <SectionError id="description" />
      </PanelCard>

      {/* ═══ شرایط معامله (دور ۵؛ ۲۹-۱۱) — «شما کدام هستید؟» متناسب با شاخهٔ
          کالا + پرداخت چکی/حق‌العمل‌کاری/گواهی/«ارسال بار به محل فروشنده» با
          رادیوی هزینهٔ ارسال؛ همان چیزی که فیلتر پیشرفتهٔ عمده فیلتر می‌کند ═══ */}
      <PanelCard>
        <TradeTermsCard
          value={draft.trade}
          onChange={(trade) => patch({ trade })}
          leafKey={draft.leaf?.key ?? draft.leaf?.slug}
          showCommission={Boolean(draft.leaf?.key?.startsWith('agri'))}
        />
      </PanelCard>

      {/* نوار ذخیره — چسبان پایین؛ فرم باز، همهٔ بخش‌ها یک‌جا ذخیره می‌شوند */}
      <div className="sticky bottom-16 z-10 rounded-lg border bg-card/95 p-3 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] backdrop-blur lg:bottom-4">
        {/* (۲۷-۱۲) پیشرفت واقعی ذخیره — فاز + درصد آپلود عکس‌ها؛ حس گیر کردن نمی‌ماند */}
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
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            className="h-12 min-w-40 rounded-md px-6 text-sm font-extrabold"
            onClick={() => void save()}
            disabled={submit.isPending || newPhotosPreparing}
          >
            {submit.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" /> {submitPhaseLabel}
              </>
            ) : newPhotosPreparing ? (
              <>
                <Loader2 size={16} className="animate-spin" /> در حال آماده‌سازی تصاویر…
              </>
            ) : (
              <>
                <Save size={16} /> ذخیره تغییرات
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
