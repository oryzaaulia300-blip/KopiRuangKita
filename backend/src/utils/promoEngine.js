/**
 * ==============================================================================
 * KOPI RUANG KITA - PROMO ENGINE
 * ------------------------------------------------------------------------------
 * File ini dipakai BERSAMA oleh:
 *   - Frontend (src/...)  -> untuk menampilkan harga promo di menu & keranjang
 *   - Backend (orderController) -> untuk menghitung harga final saat pesanan dibuat
 *
 * Dengan begitu harga yang dilihat pelanggan selalu sama dengan harga yang
 * disimpan di database. Semua jadwal memakai zona waktu Asia/Jakarta (WIB),
 * tidak peduli zona waktu perangkat pelanggan / server.
 *
 * Untuk mengubah jadwal / besaran promo, cukup ubah objek PROMOS di bawah.
 * File ini sengaja TIDAK memakai dependency apa pun agar bisa jalan di browser
 * maupun Node.js.
 * ==============================================================================
 */

export const PROMO_TIMEZONE = 'Asia/Jakarta';

const DRINK_CATEGORIES = ['Coffee', 'Non-Coffee'];

const toMinutes = (hour, minute = 0) => hour * 60 + minute;

export const PROMOS = {
  MONDAY_DEAL: {
    code: 'MONDAY_DEAL',
    label: 'MONDAY DEAL',
    title: 'Senin Lebih Hemat',
    schedule: 'Setiap Senin',
    days: [1], // 0 = Minggu, 1 = Senin, ... 6 = Sabtu
    discountPercent: 10,
  },
  HAPPY_HOUR: {
    code: 'HAPPY_HOUR',
    label: 'HAPPY HOUR',
    title: 'Beli 1, Gratis 1',
    schedule: 'Setiap hari 13.00–15.00 WIB',
    startMinute: toMinutes(13),
    endMinute: toMinutes(15),
    categories: DRINK_CATEGORIES,
  },
  PAKET_NYORE: {
    code: 'PAKET_NYORE',
    label: 'PAKET NYORE',
    title: 'Teman Santai Sore',
    schedule: 'Setiap hari 15.00–18.00 WIB',
    startMinute: toMinutes(15),
    endMinute: toMinutes(18),
    itemNames: ['Kopi Susu Gula Aren', 'Roti Bakar Coklat'],
    bundleName: 'Paket Nyore',
    bundlePrice: 29000,
  },
};

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const clockFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: PROMO_TIMEZONE,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const toNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const normalizeName = (name) => String(name || '').trim().toLowerCase();

const isWithin = (minutes, start, end) => minutes >= start && minutes < end;

export const formatRupiah = (value) => `Rp ${toNumber(value).toLocaleString('id-ID')}`;

/** Hari & menit saat ini dalam WIB. */
export const getJakartaClock = (date = new Date()) => {
  const parts = clockFormatter.formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;

  const day = WEEKDAY_INDEX[get('weekday')] ?? 0;
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));

  return { day, hour, minute, minutes: toMinutes(hour, minute) };
};

/** Mengembalikan status aktif setiap promo, contoh: { MONDAY_DEAL: true, HAPPY_HOUR: false, ... } */
export const getActivePromos = (date = new Date()) => {
  const { day, minutes } = getJakartaClock(date);
  const { MONDAY_DEAL, HAPPY_HOUR, PAKET_NYORE } = PROMOS;

  return {
    MONDAY_DEAL: MONDAY_DEAL.days.includes(day),
    HAPPY_HOUR: isWithin(minutes, HAPPY_HOUR.startMinute, HAPPY_HOUR.endMinute),
    PAKET_NYORE: isWithin(minutes, PAKET_NYORE.startMinute, PAKET_NYORE.endMinute),
  };
};

/** Daftar objek promo yang sedang aktif. */
export const listActivePromos = (activePromos) =>
  Object.keys(PROMOS)
    .filter((code) => activePromos?.[code])
    .map((code) => PROMOS[code]);

const isHappyHourItem = (item) => PROMOS.HAPPY_HOUR.categories.includes(item?.category);

const isBundleItem = (item) =>
  PROMOS.PAKET_NYORE.itemNames.some((name) => normalizeName(name) === normalizeName(item?.name));

/**
 * Harga satu menu sesuai promo yang sedang aktif (untuk ditampilkan di katalog).
 * - Monday Deal  -> harga satuan turun sesuai persentase diskon
 * - Happy Hour   -> harga satuan tetap, tapi tiap 2 minuman yang sama bayar 1
 * - Paket Nyore  -> berlaku jika Kopi Susu Gula Aren + Roti Bakar Coklat dibeli bersama
 */
export const getMenuItemPricing = (item, activePromos = {}) => {
  const basePrice = toNumber(item?.price);
  let price = basePrice;
  const tags = [];
  const happyHourApplies = Boolean(activePromos.HAPPY_HOUR && isHappyHourItem(item));

  // Promo tidak digabung: minuman saat Happy Hour hanya mendapat Beli 1 Gratis 1
  if (activePromos.MONDAY_DEAL && !happyHourApplies) {
    const { discountPercent } = PROMOS.MONDAY_DEAL;
    price = Math.round((basePrice * (100 - discountPercent)) / 100);
    tags.push({ code: 'MONDAY_DEAL', text: `Diskon ${discountPercent}%` });
  }

  if (happyHourApplies) {
    tags.push({ code: 'HAPPY_HOUR', text: 'Beli 1 Gratis 1' });
  }

  if (activePromos.PAKET_NYORE && isBundleItem(item)) {
    const { bundleName, bundlePrice } = PROMOS.PAKET_NYORE;
    tags.push({ code: 'PAKET_NYORE', text: `${bundleName} ${formatRupiah(bundlePrice)}` });
  }

  return { basePrice, price, isDiscounted: price < basePrice, tags };
};

/**
 * Menghitung pesanan lengkap dengan promo.
 *
 * @param {Array<{id, name, category, price, quantity}>} items  price = harga normal dari database
 * @param {Date} date  waktu pesanan (default: sekarang)
 * @returns {{
 *   activePromos: object,
 *   lines: Array<{key, menu_id, name, quantity, normalPrice, price, subtotal, isFree, promoCode}>,
 *   grossSubtotal: number,   // total jika tanpa promo
 *   discountTotal: number,   // total potongan promo
 *   subtotal: number,        // total setelah promo
 *   appliedPromos: Array<{code, label, title, amount}>
 * }}
 */
export const calculateOrder = (items = [], date = new Date()) => {
  const activePromos = getActivePromos(date);
  const savings = {};
  const addSaving = (code, amount) => {
    if (amount > 0) savings[code] = (savings[code] || 0) + amount;
  };

  const entries = items
    .map((item) => ({
      item,
      quantity: Math.max(0, Math.floor(toNumber(item.quantity))),
      pricing: getMenuItemPricing(item, activePromos),
    }))
    .filter((entry) => entry.quantity > 0)
    .map((entry) => ({ ...entry, remaining: entry.quantity }));

  const grossSubtotal = entries.reduce(
    (total, entry) => total + entry.pricing.basePrice * entry.quantity,
    0
  );

  const lines = [];

  // 1. Paket Nyore: pasangkan Kopi Susu Gula Aren + Roti Bakar Coklat menjadi harga paket
  if (activePromos.PAKET_NYORE) {
    const { itemNames, bundleName, bundlePrice, code } = PROMOS.PAKET_NYORE;
    const parts = itemNames.map((name) =>
      entries.find((entry) => normalizeName(entry.item.name) === normalizeName(name))
    );

    if (parts.every(Boolean)) {
      const bundleCount = Math.min(...parts.map((part) => part.remaining));
      const normalPrice = parts.reduce((total, part) => total + part.pricing.basePrice, 0);

      if (bundleCount > 0 && bundlePrice < normalPrice) {
        parts.forEach((part) => {
          part.remaining -= bundleCount;
        });

        lines.push({
          key: `bundle-${code}`,
          menu_id: null,
          name: `${bundleName} (${parts.map((part) => part.item.name).join(' + ')})`,
          quantity: bundleCount,
          normalPrice,
          price: bundlePrice,
          subtotal: bundlePrice * bundleCount,
          isFree: false,
          promoCode: code,
        });

        addSaving(code, (normalPrice - bundlePrice) * bundleCount);
      }
    }
  }

  // 2. Menu satuan: Monday Deal (harga satuan) + Happy Hour (gratis tiap kelipatan 2)
  entries.forEach(({ item, pricing, remaining }) => {
    if (remaining <= 0) return;

    const { basePrice, price, tags } = pricing;
    const happyHourApplies = tags.some((tag) => tag.code === 'HAPPY_HOUR');
    const freeQuantity = happyHourApplies ? Math.floor(remaining / 2) : 0;
    const paidQuantity = remaining - freeQuantity;

    lines.push({
      key: `menu-${item.id}`,
      menu_id: item.id,
      name: item.name,
      quantity: paidQuantity,
      normalPrice: basePrice,
      price,
      subtotal: price * paidQuantity,
      isFree: false,
      promoCode: price < basePrice ? 'MONDAY_DEAL' : null,
    });
    addSaving('MONDAY_DEAL', (basePrice - price) * paidQuantity);

    if (freeQuantity > 0) {
      lines.push({
        key: `menu-${item.id}-free`,
        menu_id: item.id,
        name: `${item.name} (Gratis Happy Hour)`,
        quantity: freeQuantity,
        normalPrice: basePrice,
        price: 0,
        subtotal: 0,
        isFree: true,
        promoCode: 'HAPPY_HOUR',
      });
      addSaving('HAPPY_HOUR', basePrice * freeQuantity);
    }
  });

  const subtotal = lines.reduce((total, line) => total + line.subtotal, 0);

  const appliedPromos = Object.keys(savings).map((code) => ({
    code,
    label: PROMOS[code].label,
    title: PROMOS[code].title,
    amount: savings[code],
  }));

  return {
    activePromos,
    lines,
    grossSubtotal,
    discountTotal: grossSubtotal - subtotal,
    subtotal,
    appliedPromos,
  };
};
