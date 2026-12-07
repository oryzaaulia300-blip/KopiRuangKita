import { formatRupiah, getMenuItemPricing } from '../utils/promo';

const TAG_STYLES = {
  MONDAY_DEAL: 'bg-red-100 text-red-700',
  HAPPY_HOUR: 'bg-amber-100 text-amber-800',
  PAKET_NYORE: 'bg-sky-100 text-sky-800',
};

/**
 * Menampilkan harga menu sesuai promo yang sedang aktif:
 * harga normal dicoret + harga promo, serta label promo yang berlaku.
 */
export default function PromoPrice({ item, activePromos, size = 'md' }) {
  const { basePrice, price, isDiscounted, tags } = getMenuItemPricing(item, activePromos);

  const priceClass = size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        {isDiscounted && (
          <span className="text-xs text-gray-400 line-through">{formatRupiah(basePrice)}</span>
        )}
        <span
          className={`font-bold ${priceClass} ${isDiscounted ? 'text-red-600' : 'text-[#765640]'}`}
        >
          {formatRupiah(price)}
        </span>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {tags.map((tag) => (
            <span
              key={tag.code}
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                TAG_STYLES[tag.code] || 'bg-[#F8F1E7] text-[#765640]'
              }`}
            >
              {tag.text}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
