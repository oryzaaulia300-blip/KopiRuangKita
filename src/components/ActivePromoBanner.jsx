import { listActivePromos } from '../utils/promo';

/** Banner kecil yang memberi tahu promo apa saja yang sedang berlangsung. */
export default function ActivePromoBanner({ activePromos, className = '' }) {
  const promos = listActivePromos(activePromos);

  if (promos.length === 0) return null;

  return (
    <div
      className={`rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-[#4A3728] ${className}`}
    >
      <p className="font-bold mb-1">🎉 Promo sedang berlangsung</p>
      <ul className="space-y-0.5">
        {promos.map((promo) => (
          <li key={promo.code}>
            <span className="font-semibold">{promo.title}</span>
            <span className="text-[#806F60]"> · {promo.schedule}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
