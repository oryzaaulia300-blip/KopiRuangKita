import { formatRupiah, getMenuItemPricing, PROMOS } from '../utils/promo';

const findMenuByName = (menuData, targetName) =>
  menuData.find(
    (item) =>
      String(item.name || '').trim().toLowerCase() ===
      String(targetName || '').trim().toLowerCase()
  );

/**
 * Blok promo cepat di dalam modal Pesan Sekarang.
 * Muncul otomatis sesuai promo yang sedang aktif (Paket Nyore, Happy Hour, Monday Deal)
 * supaya pelanggan bisa langsung tekan untuk menambah menu promo ke keranjang.
 */
export default function PromoQuickAddBlocks({
  activePromos = {},
  menuData = [],
  cart = {},
  updateCart,
  isSubmitting = false,
}) {
  // 1. PAKET NYORE (15.00–18.00 WIB): Kopi Susu Gula Aren + Roti Bakar Coklat = Rp 29.000
  const bundleParts = PROMOS.PAKET_NYORE.itemNames.map((name) =>
    findMenuByName(menuData, name)
  );
  const canOrderPaketNyore =
    Boolean(activePromos.PAKET_NYORE) &&
    bundleParts.every((item) => item && item.is_available !== false);
  const paketNyoreNormalTotal = canOrderPaketNyore
    ? bundleParts.reduce((sum, item) => sum + Number(item.price || 0), 0)
    : 0;
  const paketNyoreCount = canOrderPaketNyore
    ? Math.min(...bundleParts.map((item) => cart[item.id] || 0))
    : 0;

  const updatePaketNyore = (delta) => {
    if (!canOrderPaketNyore) return;
    if (delta < 0 && paketNyoreCount <= 0) return;
    bundleParts.forEach((item) => updateCart(item.id, delta));
  };

  // 2. HAPPY HOUR (13.00–15.00 WIB): Buy 1 Get 1 Kopi Susu Gula Aren
  const happyHourItems = PROMOS.HAPPY_HOUR.itemNames
    .map((name) => findMenuByName(menuData, name))
    .filter((item) => item && item.is_available !== false);
  const canOrderHappyHour =
    Boolean(activePromos.HAPPY_HOUR) && happyHourItems.length > 0;

  const updateHappyHourPair = (item, deltaPairs) => {
    const currentPairs = Math.floor((cart[item.id] || 0) / 2);
    if (deltaPairs < 0 && currentPairs <= 0) return;
    updateCart(item.id, deltaPairs * 2);
  };

  // 3. MONDAY DEAL (Setiap Senin): Diskon 10% semua menu (kecuali yang sedang Happy Hour)
  const mondayQuickItems = activePromos.MONDAY_DEAL
    ? menuData
        .filter((item) => {
          if (item.is_available === false) return false;
          const pricing = getMenuItemPricing(item, activePromos);
          return pricing.isDiscounted;
        })
        .slice(0, 4)
    : [];
  const canOrderMondayDeal =
    Boolean(activePromos.MONDAY_DEAL) && mondayQuickItems.length > 0;

  if (!canOrderPaketNyore && !canOrderHappyHour && !canOrderMondayDeal) {
    return null;
  }

  return (
    <div className="space-y-4 mb-6">
      {/* Blok 1: Paket Nyore */}
      {canOrderPaketNyore && (
        <div className="rounded-2xl border-2 border-[#765640] bg-[#F8F1E7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-[#765640] text-white px-2.5 py-0.5 rounded-full mb-1.5">
              Promo Bundling • {PROMOS.PAKET_NYORE.schedule}
            </span>
            <h4 className="font-bold text-[#4A3728] text-base">
              {PROMOS.PAKET_NYORE.bundleName}:{' '}
              {bundleParts.map((part) => part.name).join(' + ')}
            </h4>
            <div className="flex flex-wrap items-baseline gap-2 mt-1">
              {paketNyoreNormalTotal > PROMOS.PAKET_NYORE.bundlePrice && (
                <span className="text-xs text-gray-400 line-through">
                  {formatRupiah(paketNyoreNormalTotal)}
                </span>
              )}
              <span className="text-base font-bold text-red-600">
                {formatRupiah(PROMOS.PAKET_NYORE.bundlePrice)}
              </span>
              {paketNyoreNormalTotal > PROMOS.PAKET_NYORE.bundlePrice && (
                <span className="text-xs font-semibold text-emerald-700">
                  Hemat{' '}
                  {formatRupiah(
                    paketNyoreNormalTotal - PROMOS.PAKET_NYORE.bundlePrice
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {paketNyoreCount > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => updatePaketNyore(-1)}
                  disabled={isSubmitting}
                  className="w-8 h-8 rounded-full border border-[#765640] bg-white text-[#765640] font-bold disabled:opacity-30"
                >
                  −
                </button>
                <span className="text-sm font-bold text-[#4A3728] min-w-4 text-center">
                  {paketNyoreCount}
                </span>
                <button
                  type="button"
                  onClick={() => updatePaketNyore(1)}
                  disabled={isSubmitting}
                  className="w-8 h-8 rounded-full bg-[#765640] text-white font-bold hover:bg-[#60432F] disabled:opacity-50"
                >
                  +
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => updatePaketNyore(1)}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-[#765640] hover:bg-[#60432F] text-white text-xs font-bold transition disabled:opacity-50"
              >
                + Tambah Paket
              </button>
            )}
          </div>
        </div>
      )}

      {/* Blok 2: Happy Hour (Buy 1 Get 1) */}
      {canOrderHappyHour &&
        happyHourItems.map((item) => {
          const singlePrice = Number(item.price || 0);
          const normalPairPrice = singlePrice * 2;
          const pairCount = Math.floor((cart[item.id] || 0) / 2);

          return (
            <div
              key={item.id}
              className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-amber-600 text-white px-2.5 py-0.5 rounded-full mb-1.5">
                  Buy 1 Get 1 • {PROMOS.HAPPY_HOUR.schedule}
                </span>
                <h4 className="font-bold text-[#4A3728] text-base">
                  Happy Hour: 2x {item.name} (Beli 1 Gratis 1)
                </h4>
                <div className="flex flex-wrap items-baseline gap-2 mt-1">
                  <span className="text-xs text-gray-400 line-through">
                    {formatRupiah(normalPairPrice)}
                  </span>
                  <span className="text-base font-bold text-red-600">
                    {formatRupiah(singlePrice)}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    Hemat {formatRupiah(singlePrice)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {pairCount > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => updateHappyHourPair(item, -1)}
                      disabled={isSubmitting}
                      className="w-8 h-8 rounded-full border border-amber-600 bg-white text-amber-700 font-bold disabled:opacity-30"
                    >
                      −
                    </button>
                    <span className="text-sm font-bold text-[#4A3728] min-w-4 text-center">
                      {pairCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateHappyHourPair(item, 1)}
                      disabled={isSubmitting}
                      className="w-8 h-8 rounded-full bg-amber-600 text-white font-bold hover:bg-amber-700 disabled:opacity-50"
                    >
                      +
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => updateHappyHourPair(item, 1)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    + Tambah Promo (2 Cup)
                  </button>
                )}
              </div>
            </div>
          );
        })}

      {/* Blok 3: Monday Deal (Diskon 10% Semua Menu) */}
      {canOrderMondayDeal && (
        <div className="rounded-2xl border-2 border-rose-300 bg-rose-50/70 p-4 space-y-3">
          <div>
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-rose-600 text-white px-2.5 py-0.5 rounded-full mb-1.5">
              Monday Deal • {PROMOS.MONDAY_DEAL.schedule}
            </span>
            <h4 className="font-bold text-[#4A3728] text-base">
              {PROMOS.MONDAY_DEAL.title} — Diskon {PROMOS.MONDAY_DEAL.discountPercent}% Semua Menu
            </h4>
            <p className="text-xs text-[#5F5146] mt-0.5">
              Semua harga di bawah sudah otomatis terpotong {PROMOS.MONDAY_DEAL.discountPercent}%.
              Tekan untuk tambah cepat:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {mondayQuickItems.map((item) => {
              const { basePrice, price } = getMenuItemPricing(item, activePromos);
              const qty = cart[item.id] || 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateCart(item.id, 1)}
                  disabled={isSubmitting}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white border border-rose-200 hover:border-rose-400 px-3 py-2 text-left transition disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#4A3728] truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px]">
                      <span className="text-gray-400 line-through mr-1.5">
                        {formatRupiah(basePrice)}
                      </span>
                      <span className="font-bold text-red-600">
                        {formatRupiah(price)}
                      </span>
                    </p>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">
                    {qty > 0 ? `+ (${qty})` : '+ Tambah'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
