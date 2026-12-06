import React from 'react';
import { createPortal } from 'react-dom';
import qrisImage from '../assets/qris-kopiruangkita.png';
import PromoPrice from './PromoPrice';
import ActivePromoBanner from './ActivePromoBanner';
import PromoQuickAddBlocks from './PromoQuickAddBlocks';

const CATEGORIES = ['Coffee', 'Non-Coffee', 'Snack', 'Food', 'Dessert'];

const TABLE_OPTIONS = [
  'Takeaway',
  ...Array.from({ length: 15 }, (_, i) => `Meja ${String(i + 1).padStart(2, '0')}`),
];

/** Baris item di ringkasan pesanan (mendukung harga coret & item gratis). */
function SummaryLine({ item, formatPrice }) {
  const hasPromo = item.normalPrice > item.price;

  return (
    <div className="flex justify-between gap-3 text-sm border-b border-[#E9DDCD] pb-2">
      <div>
        <p className="font-semibold text-[#4A3728]">{item.name}</p>
        <p className="text-xs text-[#806F60]">
          {item.quantity} x{' '}
          {hasPromo && (
            <span className="line-through text-gray-400 mr-1">
              {formatPrice(item.normalPrice)}
            </span>
          )}
          <span className={hasPromo ? 'text-red-600 font-semibold' : ''}>
            {item.isFree ? 'GRATIS' : formatPrice(item.price)}
          </span>
        </p>
      </div>

      <p className="font-semibold text-[#765640] whitespace-nowrap">
        {formatPrice(item.subtotal)}
      </p>
    </div>
  );
}

/** Info penghematan dari promo (harga item di atas sudah termasuk potongan). */
function PromoSavings({ discountTotal = 0, appliedPromos = [], formatPrice }) {
  if (discountTotal <= 0) return null;

  return (
    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
      <p className="font-bold">🎉 Kamu hemat {formatPrice(discountTotal)}</p>
      {appliedPromos.map((promo) => (
        <p key={promo.code} className="flex justify-between gap-2">
          <span>{promo.title}</span>
          <span>{formatPrice(promo.amount)}</span>
        </p>
      ))}
    </div>
  );
}

export default function OrderModal({
  isOpen,
  onClose,
  menuData = [],
  cart = {},
  updateCart,

  customerName,
  setCustomerName,
  tableNumber,
  setTableNumber,
  phoneNumber,
  setPhoneNumber,

  paymentMethod,
  setPaymentMethod,
  paymentProof,
  setPaymentProof,

  handleProcessOrder,
  cartItems = [],
  subtotalPrice = 0,
  taxPrice = 0,
  grandTotalPrice = 0,
  discountTotal = 0,
  appliedPromos = [],
  activePromos = {},

  errorMessage,
  isSubmitting = false,

  isConfirmationOpen = false,
  onCancelConfirmation,
  onConfirmOrder,
}) {
  const formatPrice = (price) =>
    `Rp ${Number(price || 0).toLocaleString('id-ID')}`;

  const paymentLabel = {
    qris: 'QRIS',
    transfer: 'Transfer Bank',
    cash: 'Tunai di Kasir',
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('File harus berupa gambar.');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran gambar maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onloadend = () => {
      setPaymentProof(reader.result);
    };

    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (typeof handleProcessOrder === 'function') {
      handleProcessOrder(e);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm overflow-y-auto p-3 md:p-6">
        <div className="max-w-6xl mx-auto my-4 bg-[#FFFDF9] rounded-2xl shadow-2xl overflow-hidden">

          {/* Header */}
          <div className="bg-[#765640] text-white p-5 md:p-6 flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold font-serif-custom">
                Pesan Sekarang
              </h2>
              <p className="text-sm text-white/80 mt-1">
                Pilih menu favoritmu dan selesaikan pembayaran.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl transition disabled:opacity-50"
              aria-label="Tutup pemesanan"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-5 md:p-7">

              {/* Daftar Menu */}
              <div className="lg:col-span-2">
                <div className="mb-5">
                  <h3 className="text-xl font-bold text-[#4A3728]">
                    1. Pilih Menu
                  </h3>
                  <p className="text-sm text-[#806F60] mt-1">
                    Tekan tombol tambah untuk memasukkan menu ke pesanan.
                  </p>
                </div>

                <ActivePromoBanner activePromos={activePromos} className="mb-5" />

                <PromoQuickAddBlocks
                  activePromos={activePromos}
                  menuData={menuData}
                  cart={cart}
                  updateCart={updateCart}
                  isSubmitting={isSubmitting}
                />

                <div className="space-y-8">
                  {CATEGORIES.map((category) => {
                    const items = menuData.filter(
                      (item) => item.category === category
                    );

                    if (items.length === 0) return null;

                    return (
                      <section key={category}>
                        <h4 className="font-bold text-[#765640] text-lg mb-3 border-b border-[#E9DDCD] pb-2">
                          {category}
                        </h4>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {items.map((item) => {
                            const quantity = cart[item.id] || 0;
                            const isAvailable = item.is_available !== false;

                            return (
                              <div
                                key={item.id}
                                className="bg-white border border-[#E9DDCD] rounded-xl p-3 flex gap-3"
                              >
                                <img
                                  src={item.img}
                                  alt={item.name}
                                  className="w-20 h-20 object-cover rounded-lg"
                                />

                                <div className="flex-1 min-w-0 flex flex-col justify-between">
                                  <div>
                                    <h5 className="font-bold text-[#4A3728] text-sm">
                                      {item.name}
                                    </h5>

                                    <div className="mt-1">
                                      <PromoPrice item={item} activePromos={activePromos} size="sm" />
                                    </div>

                                    {!isAvailable && (
                                      <span className="text-xs text-red-600 font-medium">
                                        Stok habis
                                      </span>
                                    )}
                                  </div>

                                  {isAvailable && (
                                    <div className="flex items-center gap-3 mt-2">
                                      <button
                                        type="button"
                                        onClick={() => updateCart(item.id, -1)}
                                        disabled={quantity === 0 || isSubmitting}
                                        className="w-7 h-7 rounded-full border border-[#D8C5B2] text-[#765640] font-bold disabled:opacity-30"
                                      >
                                        −
                                      </button>

                                      <span className="text-sm font-bold text-[#4A3728] min-w-3 text-center">
                                        {quantity}
                                      </span>

                                      <button
                                        type="button"
                                        onClick={() => updateCart(item.id, 1)}
                                        disabled={isSubmitting}
                                        className="w-7 h-7 rounded-full bg-[#765640] text-white font-bold hover:bg-[#60432F] disabled:opacity-50"
                                      >
                                        +
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>

              {/* Ringkasan dan Pembayaran */}
              <div className="space-y-5">
                <div className="bg-[#F8F1E7] rounded-xl p-4 border border-[#E9DDCD]">
                  <h3 className="text-lg font-bold text-[#4A3728] mb-3">
                    2. Ringkasan Pesanan
                  </h3>

                  {cartItems.length === 0 ? (
                    <p className="text-sm text-[#806F60] py-4 text-center">
                      Belum ada menu yang dipilih.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {cartItems.map((item) => (
                        <SummaryLine key={item.key} item={item} formatPrice={formatPrice} />
                      ))}
                    </div>
                  )}

                  <div className="border-t border-[#D8C5B2] mt-4 pt-3 space-y-2 text-sm">
                    <PromoSavings
                      discountTotal={discountTotal}
                      appliedPromos={appliedPromos}
                      formatPrice={formatPrice}
                    />

                    <div className="flex justify-between text-[#5F5146]">
                      <span>Subtotal</span>
                      <span>{formatPrice(subtotalPrice)}</span>
                    </div>

                    <div className="flex justify-between text-[#5F5146]">
                      <span>Pajak (10%)</span>
                      <span>{formatPrice(taxPrice)}</span>
                    </div>

                    <div className="flex justify-between font-bold text-[#4A3728] text-base pt-2 border-t border-[#D8C5B2]">
                      <span>Total</span>
                      <span>{formatPrice(grandTotalPrice)}</span>
                    </div>
                  </div>
                </div>

                {/* Data Pemesan */}
                <div className="bg-white rounded-xl p-4 border border-[#E9DDCD] space-y-3">
                  <h3 className="text-lg font-bold text-[#4A3728]">
                    3. Data Pemesan
                  </h3>

                  <div>
                    <label className="block text-sm font-medium text-[#5F5146] mb-1">
                      Nama Pemesan
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName || ''}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Masukkan nama"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D8C5B2] text-[#4A3728] bg-white focus:outline-none focus:border-[#765640]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#5F5146] mb-1">
                      Nomor Meja / Takeaway
                    </label>
                    <select
                      required
                      value={tableNumber || ''}
                      onChange={(e) => setTableNumber(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D8C5B2] text-[#4A3728] bg-white focus:outline-none focus:border-[#765640]"
                    >
                      <option value="" disabled>
                        -- Pilih Meja / Takeaway --
                      </option>
                      {TABLE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#5F5146] mb-1">
                      Nomor HP
                    </label>
                    <input
                      type="tel"
                      required
                      value={phoneNumber || ''}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="Masukkan nomor HP"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D8C5B2] text-[#4A3728] bg-white focus:outline-none focus:border-[#765640]"
                    />
                  </div>
                </div>

                {/* Pembayaran */}
                <div className="bg-white rounded-xl p-4 border border-[#E9DDCD] space-y-3">
                  <h3 className="text-lg font-bold text-[#4A3728]">
                    4. Pembayaran
                  </h3>

                  <select
                    value={paymentMethod}
                    onChange={(e) => {
                      setPaymentMethod(e.target.value);
                      setPaymentProof('');
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D8C5B2] text-[#4A3728] bg-white focus:outline-none focus:border-[#765640]"
                  >
                    <option value="qris">QRIS</option>
                    <option value="transfer">Transfer Bank</option>
                    <option value="cash">Tunai di Kasir</option>
                  </select>

                  {paymentMethod === 'qris' && (
                    <div className="bg-[#F8F1E7] rounded-lg p-4 text-center">
                      <p className="text-sm font-semibold text-[#4A3728] mb-3">
                        Pembayaran QRIS
                      </p>

                      <div className="bg-white rounded-lg p-3 flex justify-center">
                        <img
                          src={qrisImage}
                          alt="QRIS Kopi Ruang Kita"
                          className="w-48 h-48 object-contain"
                        />
                      </div>

                      <p className="text-xs text-[#806F60] mt-3">
                        Scan QRIS di atas untuk melakukan pembayaran.
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'transfer' && (
                    <div className="bg-[#F8F1E7] rounded-lg p-4">
                      <p className="text-sm font-semibold text-[#4A3728] mb-3">
                        Informasi Transfer
                      </p>

                      <div className="bg-white rounded-lg p-3 space-y-2">
                        <p className="text-xs text-[#806F60]">Bank Mandiri</p>
                        <p className="text-xl font-bold tracking-wide text-[#4A3728]">
                          1060020855535
                        </p>
                        <p className="text-xs text-[#806F60]">
                          a.n. AZRIEL ZAIDAN ARVA
                        </p>
                      </div>

                      <p className="text-xs text-[#806F60] mt-3">
                        Silakan transfer sesuai total pembayaran.
                      </p>
                    </div>
                  )}

                  {(paymentMethod === 'qris' || paymentMethod === 'transfer') && (
                    <div>
                      <label className="block text-sm font-medium text-[#5F5146] mb-2">
                        Upload Bukti Pembayaran
                      </label>

                      <input
                        type="file"
                        accept="image/*"
                        required
                        onChange={handleFileChange}
                        className="w-full text-xs text-[#5F5146] file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#765640] file:text-white"
                      />

                      {paymentProof && (
                        <img
                          src={paymentProof}
                          alt="Preview bukti pembayaran"
                          className="mt-3 h-28 mx-auto rounded-lg border border-[#E9DDCD] object-contain"
                        />
                      )}
                    </div>
                  )}

                  {paymentMethod === 'cash' && (
                    <p className="text-xs text-[#806F60]">
                      Pembayaran dilakukan langsung kepada kasir.
                    </p>
                  )}
                </div>

                {/* Error */}
                {errorMessage && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {errorMessage}
                  </div>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={isSubmitting || cartItems.length === 0}
                  className="w-full py-3 rounded-xl bg-[#765640] hover:bg-[#60432F] text-white font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Memproses...' : 'Konfirmasi Pesanan'}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="w-full py-2 text-sm font-medium text-[#765640] hover:underline disabled:opacity-50"
                >
                  Kembali
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* POPUP KONFIRMASI PESANAN */}
      {isConfirmationOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto bg-[#FFFDF9] rounded-2xl shadow-2xl my-auto">

              <div className="bg-[#765640] text-white p-5 rounded-t-2xl">
                <h2 className="text-xl font-bold">
                  Konfirmasi Pesanan
                </h2>
                <p className="text-sm text-white/80 mt-1">
                  Pastikan semua pesanan dan data sudah benar.
                </p>
              </div>

              <div className="p-5 space-y-5">

                {/* Detail Pesanan */}
                <div>
                  <h3 className="font-bold text-[#4A3728] mb-3">
                    Detail Pesanan
                  </h3>

                  <div className="space-y-3">
                    {cartItems.map((item) => (
                      <SummaryLine key={item.key} item={item} formatPrice={formatPrice} />
                    ))}
                  </div>
                </div>

                {/* Data Pemesan */}
                <div className="bg-[#F8F1E7] rounded-xl p-4 space-y-2">
                  <h3 className="font-bold text-[#4A3728] mb-2">
                    Data Pemesan
                  </h3>

                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-[#806F60]">Nama</span>
                    <span className="font-semibold text-[#4A3728] text-right">
                      {customerName}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-[#806F60]">Meja / Pesanan</span>
                    <span className="font-semibold text-[#4A3728] text-right">
                      {tableNumber}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-[#806F60]">Nomor HP</span>
                    <span className="font-semibold text-[#4A3728] text-right">
                      {phoneNumber}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-[#806F60]">Pembayaran</span>
                    <span className="font-semibold text-[#4A3728] text-right">
                      {paymentLabel[paymentMethod]}
                    </span>
                  </div>

                  {paymentMethod !== 'cash' && (
                    <p className="text-xs text-green-700 pt-1">
                      {paymentProof
                        ? 'Bukti pembayaran sudah diunggah.'
                        : 'Bukti pembayaran belum diunggah.'}
                    </p>
                  )}
                </div>

                {/* Total */}
                <div className="border-t border-[#D8C5B2] pt-3 space-y-2">
                  <PromoSavings
                    discountTotal={discountTotal}
                    appliedPromos={appliedPromos}
                    formatPrice={formatPrice}
                  />

                  <div className="flex justify-between text-sm text-[#5F5146]">
                    <span>Subtotal</span>
                    <span>{formatPrice(subtotalPrice)}</span>
                  </div>

                  <div className="flex justify-between text-sm text-[#5F5146]">
                    <span>Pajak (10%)</span>
                    <span>{formatPrice(taxPrice)}</span>
                  </div>

                  <div className="flex justify-between text-lg font-bold text-[#4A3728] border-t border-[#D8C5B2] pt-3">
                    <span>Total Pembayaran</span>
                    <span>{formatPrice(grandTotalPrice)}</span>
                  </div>
                </div>

                {/* Error */}
                {errorMessage && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {errorMessage}
                  </div>
                )}

                {/* Tombol */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onCancelConfirmation}
                    disabled={isSubmitting}
                    className="py-3 rounded-xl border border-[#765640] text-[#765640] font-bold hover:bg-[#F8F1E7] transition disabled:opacity-50"
                  >
                    Kembali
                  </button>

                  <button
                    type="button"
                    onClick={onConfirmOrder}
                    disabled={isSubmitting}
                    className="py-3 rounded-xl bg-[#765640] hover:bg-[#60432F] text-white font-bold transition disabled:opacity-50"
                  >
                    {isSubmitting ? 'Memproses...' : 'Ya, Pesan Sekarang'}
                  </button>
                </div>

              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}