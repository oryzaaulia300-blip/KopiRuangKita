import React from 'react';

const CATEGORIES = ['Coffee', 'Non-Coffee', 'Snack', 'Food', 'Dessert'];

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

  errorMessage,
  isSubmitting,
}) {
  if (!isOpen) return null;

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

  const formatPrice = (price) =>
    `Rp ${Number(price || 0).toLocaleString('id-ID')}`;

  return (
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
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl transition"
            aria-label="Tutup pemesanan"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleProcessOrder}>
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

                                  <p className="text-sm font-semibold text-[#765640] mt-1">
                                    {formatPrice(item.price)}
                                  </p>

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
                                      disabled={quantity === 0}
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
                                      className="w-7 h-7 rounded-full bg-[#765640] text-white font-bold hover:bg-[#60432F]"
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
                      <div
                        key={item.id}
                        className="flex justify-between gap-3 text-sm border-b border-[#E9DDCD] pb-2"
                      >
                        <div>
                          <p className="font-semibold text-[#4A3728]">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#806F60]">
                            {item.quantity} x {formatPrice(item.price)}
                          </p>
                        </div>

                        <p className="font-semibold text-[#765640] whitespace-nowrap">
                          {formatPrice(item.subtotal)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-[#D8C5B2] mt-4 pt-3 space-y-2 text-sm">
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
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Masukkan nama"
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D8C5B2] text-[#4A3728] bg-white focus:outline-none focus:border-[#765640]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#5F5146] mb-1">
                    Nomor Meja / Takeaway
                  </label>
                  <input
                    type="text"
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="Contoh: Meja 04"
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D8C5B2] text-[#4A3728] bg-white focus:outline-none focus:border-[#765640]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#5F5146] mb-1">
                    Nomor HP
                  </label>
                  <input
                    type="tel"
                    required
                    value={phoneNumber}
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
                  <div className="bg-[#F8F1E7] rounded-lg p-3 text-center">
                    <p className="text-sm font-semibold text-[#4A3728]">
                      Pembayaran QRIS
                    </p>
                    <p className="text-xs text-[#806F60] mt-2">
                      QRIS resmi kedai perlu ditambahkan oleh pengelola.
                    </p>
                  </div>
                )}

                {paymentMethod === 'transfer' && (
                  <div className="bg-[#F8F1E7] rounded-lg p-3">
                    <p className="text-sm font-semibold text-[#4A3728]">
                      Informasi Transfer
                    </p>
                    <p className="text-xs text-[#806F60] mt-2">
                      Informasi rekening resmi perlu dikonfigurasi oleh pengelola kedai.
                    </p>
                  </div>
                )}

                {(paymentMethod === 'qris' ||
                  paymentMethod === 'transfer') && (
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
                {isSubmitting
                  ? 'Memproses Pesanan...'
                  : 'Konfirmasi Pesanan'}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 text-sm font-medium text-[#765640] hover:underline"
              >
                Kembali
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}