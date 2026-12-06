/**
 * Helper notifikasi WhatsApp (wa.me) untuk pelanggan Kopi Ruang Kita.
 * Mengubah nomor HP Indonesia (08xx / +628xx / 8xx) ke format wa.me (628xx)
 * dan menyusun teks pesan sesuai status pesanan (PAID / COMPLETED).
 */

export const normalizeWaPhone = (rawPhone) => {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 8) return null;

  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('62')) {
    return digits;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }

  return digits;
};

const getOrderCode = (order) =>
  order?.order_code || order?.order_number || `KRK-${order?.id ?? ''}`;

const getOrderItemsText = (order) => {
  if (!Array.isArray(order?.items) || order.items.length === 0) {
    return 'pesanan Anda';
  }

  return order.items
    .map((item) => `${item.name || item.menu_name} x${item.quantity}`)
    .join(', ');
};

const formatRupiah = (amount) =>
  `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;

/**
 * Menyusun pesan WhatsApp sesuai status pesanan.
 * Bisa diedit langsung di sini kalau ingin mengubah kata-kata notifikasi.
 */
export const buildOrderWaMessage = (order, statusOverride) => {
  const status = (statusOverride || order?.status || '').toUpperCase();
  const name = order?.customer_name || 'Pelanggan';
  const code = getOrderCode(order);
  const itemsText = getOrderItemsText(order);
  const rawTable = String(order?.table_number || '').trim();
  const tableText = rawTable
    ? rawTable.toLowerCase().startsWith('meja')
      ? ` di ${rawTable}`
      : ` (${rawTable})`
    : '';
  const totalAmount =
    order?.total_amount ?? order?.total ?? order?.grand_total ?? 0;

  if (status === 'PAID') {
    return (
      `Halo ${name},\n\n` +
      `Pembayaran untuk pesanan ${code} (${itemsText}) sebesar ${formatRupiah(totalAmount)} ` +
      `di Kopi Ruang Kita telah berhasil dikonfirmasi. ` +
      `Pesanan Anda sedang diproses oleh barista kami. Mohon ditunggu${tableText}.\n\n` +
      `Terima kasih telah memesan di Kopi Ruang Kita.`
    );
  }

  if (status === 'COMPLETED') {
    return (
      `Halo ${name},\n\n` +
      `Pesanan Anda dengan nomor ${code} (${itemsText}) telah selesai diproses ` +
      `dan siap dinikmati${tableText}.\n\n` +
      `Terima kasih telah memesan di Kopi Ruang Kita.`
    );
  }

  if (status === 'CANCELLED') {
    return (
      `Halo ${name},\n\n` +
      `Mohon maaf, pesanan Anda dengan nomor ${code} (${itemsText}) di Kopi Ruang Kita telah dibatalkan. ` +
      `Silakan hubungi kasir apabila ada pertanyaan lebih lanjut.\n\n` +
      `Terima kasih.`
    );
  }

  return (
    `Halo ${name},\n\n` +
    `Pesanan Anda dengan nomor ${code} (${itemsText}) di Kopi Ruang Kita telah kami terima ` +
    `dan sedang menunggu verifikasi pembayaran.\n\n` +
    `Terima kasih.`
  );
};

/**
 * Menghasilkan URL wa.me beserta isi pesan. Mengembalikan null jika nomor HP tidak valid.
 */
export const getOrderWaUrl = (order, statusOverride) => {
  const waPhone = normalizeWaPhone(order?.phone_number);
  if (!waPhone) return null;

  const message = buildOrderWaMessage(order, statusOverride);
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
};
