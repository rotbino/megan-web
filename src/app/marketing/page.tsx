import { MarketingDashboard } from '@/components/marketing/dashboard';

/** نمای کلی پنل بازاریابی — قیف، کارتابل، سهمیه، رویدادها، تیم */
export const revalidate = 60; // (۲۸-۱۲) رنگ برند از ادمین — صفحهٔ ایستا هر ۶۰ث خودتازه شود تا رنگ جدید در همهٔ صفحات بنشیند

export default function MarketingPage() {
  return <MarketingDashboard />;
}
