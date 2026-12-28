'use client';

/**
 * آواتار قابل تعویض — کامپوننت مشترک ویو و ویرایش پروفایل (خواسته مالک
 * ۲-۱۱ دور ۱۶: «کاری کن کاربر توی همون ویوی پروفایل بتونه تصویر پروفایلش
 * رو ست کنه یا عوض کنه؛ در صفحه ویرایش هم همینطور»):
 * کلیک روی آواتار = انتخاب فایل → بهینه‌سازی خودکار سمت کلاینت (هر نوع
 * تصویری — خواستهٔ مالک ۲۷-۱۲: هیچ‌وقت به فرمت/حجم/ابعاد گیر نده؛ عکس
 * موبایل ۱۰MB خودش به JPEG ≤۷۰۰KB و ضلع ≤۱۰۲۴ می‌رسد) → آپلود واقعی
 * (uploads/uploadImage با key=avatar و replace) با درصد واقعی روی خود
 * آواتار → updateProfile(avatar_url) → refreshUser (هدر همان لحظه به‌روز).
 */

import { useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { uploadImageWithProgress } from '@/lib/api/client';
import { isLikelyImageFile, optimizeImage } from '@/lib/image-optimize';
import { imgSrc } from '@/lib/image-host';
import { toFa } from '@/lib/format';
import { useUpdatePanelProfile } from '@/lib/mock/hooks';
import { useAuth } from '@/lib/mock/auth';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function AvatarUpload({
  userId,
  name,
  avatarUrl,
  className,
  initialClass = 'text-xl',
  title = 'تغییر تصویر پروفایل',
}: {
  userId: string;
  /** نام برای حرف اولِ حالت بدون‌عکس */
  name: string;
  avatarUrl: string | null;
  /** اندازهٔ دایره — مثلا size-16 / size-14 */
  className?: string;
  /** کلاس فونت حرف اول */
  initialClass?: string;
  title?: string;
}) {
  const save = useUpdatePanelProfile();
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<'idle' | 'preparing' | 'uploading'>('idle');
  const [percent, setPercent] = useState(0);
  const busy = phase !== 'idle';

  const pick = async (file: File) => {
    if (busy) return; // تا تعیین تکلیف، انتخاب جدید نه (درس باگ «چند بار کلیک»)
    if (!isLikelyImageFile(file)) {
      toast({ description: 'فایل انتخاب‌شده تصویر نیست.' });
      return;
    }
    setPhase('preparing');
    setPercent(0);
    try {
      // کاهش حجم خودکار — کاربر هیچ‌وقت خودش را درگیر حجم/ابعاد نمی‌کند
      const optimized = await optimizeImage(file, { maxEdge: 1024, maxBytes: 700 * 1024, minEdge: 64 });
      setPhase('uploading');
      const uploaded = await uploadImageWithProgress(
        optimized,
        { model: 'User', modelId: userId, key: 'avatar', replace: true },
        { onUploadProgress: (p) => setPercent(p.percent) },
      );
      await save.mutateAsync({ avatar_url: uploaded.url });
      await refreshUser(); // آواتار هدر همان لحظه به‌روز شود
      toast({ description: 'تصویر پروفایل به‌روزرسانی شد.' });
    } catch (err) {
      toast({ description: err instanceof Error ? err.message : 'آپلود تصویر ناموفق بود.' });
    } finally {
      setPhase('idle');
      setPercent(0);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => !busy && fileRef.current?.click()}
        aria-label={title}
        title={title}
        className={cn('group relative grid shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full', className)}
      >
        {avatarUrl ? (
          <img src={imgSrc(avatarUrl)} alt="تصویر پروفایل" className="size-full rounded-full object-cover" />
        ) : (
          <span className={cn('grid size-full place-items-center rounded-full bg-primary/10 font-extrabold text-primary', initialClass)}>
            {(name || 'ک').charAt(0)}
          </span>
        )}
        {/* اورلی دوربین — همیشه کمی پیدا تا «قابل کلیک» بودن معلوم باشد */}
        <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
          {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
        </span>
        {/* بازخورد زندهٔ بهینه‌سازی/آپلود — درصد واقعی روی خود آواتار */}
        {busy && (
          <span className="absolute inset-0 grid place-items-center gap-0.5 rounded-full bg-black/45 text-white">
            <Loader2 size={18} className="animate-spin" />
            {phase === 'uploading' && percent > 0 && (
              <span className="font-num text-[10px] font-bold leading-none">{toFa(Math.round(percent))}٪</span>
            )}
          </span>
        )}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void pick(file);
          e.target.value = '';
        }}
      />
    </>
  );
}
