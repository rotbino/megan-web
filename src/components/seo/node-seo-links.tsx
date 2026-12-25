import { chainAttrs, chainOf, type CatalogV2Tree } from '@/lib/catalog-v2';
import { SEED_CITIES, composePhrase, fnv1a, nodeVarieties } from '@/lib/search-universe';
import { resolveCityById, resolveCityByName, type ResolvedCity } from '@/lib/city-resolver';
import { pfCanonicalUrl, PF_DEFAULT_SORT, type PfUrlState } from '@/app/product-list/pf-url';

/**
 * «جستجوهای تخصصی همین بازار» — بخش سئوی سرور-رندر انتهای صفحات
 * /product-list و /product-filter (خواستهٔ مالک ۲۵-۱۲): به‌جای عبارت‌های
 * عمومیِ فوتر، ترکیب‌های «همان کالا × رقم واقعی × شهر» ساخته می‌شود:
 *
 *   فروش عمده سیب فوجی · خرید عمده سیب در همدان · فروش عمده سیب گالا در تبریز
 *
 * فرمول (همهٔ عبارت‌ها «عمده» دارند — خواستهٔ مالک):
 *  ۱) {خرید|فروش} عمده {کالا} {رقم}          → فیلتر ctype واقعی همان کالا
 *  ۲) {خرید|فروش} عمده {کالا} در {شهر}      → فیلتر شهر همان کالا
 *  ۳) {خرید|فروش} عمده {کالا} {رقم} در {شهر} → عمیق‌ترین long-tail؛ با
 *     فیلتر شهر فعال همهٔ ارقام همان شهر می‌آیند، وگرنه برش قطعی
 *     «رقم iام × شهر iام» — هر گره یک قاچ منحصر از ماتریس بدون اسپم لینک
 *
 * هوشمندی‌ها:
 *  • رقم‌ها از ctype درخت v2 می‌آیند — همان لیست‌هایی که در فرم فروشنده
 *    تکمیل می‌شوند (سیب: فوجی/گالا/…؛ انار: ملس یزدی/رباب/…)؛ هر رقم
 *    جدید خودش وارد عبارت‌ها می‌شود؛ کالای هنوز بی‌رقم (برنج) به لیست
 *    شاخص بازار فالبک می‌کند (هاشمی/طارم/هندی/صدری)؛
 *  • هر لینک به همان صفحهٔ «واقعاً فیلترشده» می‌رود (a=ctype / province+city
 *    روی کنونیکال‌های موجود) — نه صفحهٔ جستجوی شنی؛ نتیجه همیشه پُر است
 *    چون فیلتر خودِ همان گره است (ریسک doorway صفر)؛
 *  • پرانتز راهنما از متن لینک پاک می‌شود («سیب قرمز» نه «سیب قرمز (رد
 *    دلیشز)») ولی مقدار فیلتر عین برچسب می‌ماند؛
 *  • شهرها به‌جای فهرست ثابتِ هر صفحه، با چرخش قطعی بر اساس هش گره
 *    پخش می‌شوند تا مجموع صفحات، همهٔ ۳۱ مرکز استان را پوشش دهند؛
 *  • رندر کاملاً سروری — HTML اولیه گوگل لینک‌ها را بدون اجرای JS می‌بیند.
 */

const VARIETY_CAP = 10;
const CITY_CAP = 12;
const COMBO_CAP = 8;

interface SeoLink {
  phrase: string;
  url: string;
}

/** وضعیت حداقلی برای ساخت کنونیکال — بقیهٔ فیلدها خالی/پیش‌فرض */
function baseState(nodeKey: string): PfUrlState {
  return {
    nodeKey,
    provinceId: undefined,
    cityId: undefined,
    attrs: {},
    priceMin: undefined,
    priceMax: undefined,
    moqMin: undefined,
    moqMax: undefined,
    sellerTypes: [],
    chequeOnly: false,
    commissionOnly: false,
    analysisOnly: false,
    shippingOnly: false,
    shippingPayer: undefined,
    sort: PF_DEFAULT_SORT,
    q: '',
  };
}

export async function NodeSeoLinks({
  nodeKey,
  cityId,
  tree,
}: {
  nodeKey: string;
  cityId?: number;
  tree?: CatalogV2Tree;
}) {
  if (!tree || nodeKey === 'all') return null;
  const chain = chainOf(tree.roots, nodeKey);
  const leaf = chain.at(-1);
  if (!leaf) return null;

  const varieties = nodeVarieties(leaf.name, chainAttrs(chain)).slice(0, VARIETY_CAP);

  // شهر فعال صفحه — ترکیب‌های عمیق (گروه ۳) با همین شهر ساخته می‌شوند
  const activeCity = cityId ? await resolveCityById(cityId).catch(() => null) : null;

  // شهرهای مبادله — چرخش قطعی بر اساس گره تا پوشش ۳۱ شهر بین صفحات پخش شود
  const start = fnv1a(nodeKey) % SEED_CITIES.length;
  const rotatedNames = [...SEED_CITIES.slice(start), ...SEED_CITIES.slice(0, start)];
  const resolved = await Promise.all(rotatedNames.map((n) => resolveCityByName(n).catch(() => null)));
  const cities = resolved
    .filter((c): c is ResolvedCity => !!c && (!activeCity || c.name !== activeCity.name))
    .slice(0, CITY_CAP);

  const seen = new Set<string>();
  const add = (list: SeoLink[], phrase: string, url: string) => {
    if (seen.has(phrase)) return;
    seen.add(phrase);
    list.push({ phrase, url });
  };

  // ۱) نوع × نیت — «خرید عمده سیب فوجی» / «فروش عمده سیب فوجی» (فیلتر پیشرفته = خانهٔ کنونیکال a=)
  const varietyLinks: SeoLink[] = [];
  for (const v of varieties) {
    const url = pfCanonicalUrl({ ...baseState(nodeKey), attrs: { ctype: [v.raw] } });
    for (const intent of ['خرید', 'فروش'] as const) {
      add(varietyLinks, composePhrase(intent, v.product, null), url);
    }
  }

  // ۲) کالا × شهر — «خرید عمده سیب در همدان» (لیست ساده = بازار خودِ شهر)
  const cityLinks: SeoLink[] = [];
  cities.forEach((c, i) => {
    add(
      cityLinks,
      composePhrase(i % 2 === 0 ? 'خرید' : 'فروش', leaf.name, c.name),
      pfCanonicalUrl(
        { ...baseState(nodeKey), provinceId: c.provinceId, cityId: c.id },
        '/product-list',
      ),
    );
  });

  // ۳) نوع × شهر — عمیق‌ترین long-tail (عبارت همیشه با «عمده»)
  const comboLinks: SeoLink[] = [];
  if (activeCity) {
    varieties.slice(0, COMBO_CAP).forEach((v, i) => {
      add(
        comboLinks,
        composePhrase(i % 2 === 0 ? 'خرید' : 'فروش', v.product, activeCity.name),
        pfCanonicalUrl({
          ...baseState(nodeKey),
          attrs: { ctype: [v.raw] },
          provinceId: activeCity.provinceId,
          cityId: activeCity.id,
        }),
      );
    });
  } else {
    const n = Math.min(varieties.length, cities.length, COMBO_CAP);
    for (let i = 0; i < n; i++) {
      add(
        comboLinks,
        composePhrase(i % 2 === 0 ? 'خرید' : 'فروش', varieties[i].product, cities[i].name),
        pfCanonicalUrl({
          ...baseState(nodeKey),
          attrs: { ctype: [varieties[i].raw] },
          provinceId: cities[i].provinceId,
          cityId: cities[i].id,
        }),
      );
    }
  }

  const groups = [
    { label: `انواع ${leaf.name}`, links: varietyLinks },
    { label: `${leaf.name} در شهرها`, links: cityLinks },
    activeCity
      ? { label: `انواع ${leaf.name} در ${activeCity.name}`, links: comboLinks }
      : { label: `انواع ${leaf.name} در شهرهای ایران`, links: comboLinks },
  ].filter((g) => g.links.length > 0);

  if (!groups.length) return null;

  return (
    <section aria-label={`جستجوهای مرتبط ${leaf.name}`} className="border-t">
      <div className="mx-auto w-full max-w-[1240px] px-3 py-6 sm:px-4 lg:px-5">
        <h2 className="mb-3 text-sm font-bold">خرید و فروش عمده {leaf.name}</h2>
        {groups.map((g) => (
          <div key={g.label} className="mb-4 last:mb-0">
            <p className="mb-1.5 text-xs font-bold text-muted-foreground">{g.label}</p>
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              {g.links.map((l) => (
                <li key={l.phrase}>
                  <a href={l.url} className="hover:text-primary">
                    {l.phrase}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
