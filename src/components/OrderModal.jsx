import React, { useState } from 'react';

const OrderModal = ({ isOpen, onClose, cart = [], clearCart, onOrderSuccess }) => {
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('qris');
  const [paymentProof, setPaymentProof] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isOpen) return null;

  const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPaymentProof(reader.result);
        setPreviewUrl(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (!customerName || !tableNumber) {
      setErrorMessage('Harap isi nama pelanggan dan nomor meja Anda.');
      return;
    }

    if ((paymentMethod === 'qris' || paymentMethod === 'transfer') && !paymentProof) {
      setErrorMessage('Silakan unggah bukti pembayaran terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    const payload = {
      customer_name: customerName,
      table_number: tableNumber,
      payment_method: paymentMethod,
      payment_proof: paymentProof,
      items: cart.map(item => ({
        menu_id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity
      }))
    };

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (response.ok && result.success) {
        if (clearCart) clearCart();
        onClose();
        if (onOrderSuccess) {
          onOrderSuccess(result.data);
        }
      } else {
        setErrorMessage(result.message || 'Gagal mengirim pesanan.');
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Terjadi kesalahan jaringan. Coba beberapa saat lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-[#FFFDF9] border border-[#E6D5C3] rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 font-bold text-lg w-8 h-8 rounded-full flex items-center justify-center bg-stone-100 transition-colors"
        >
          ✕
        </button>

        <h2 className="text-2xl font-serif font-bold text-[#3A2312] mb-1">Checkout Pesanan</h2>
        <p className="text-xs text-stone-500 mb-4">Lengkapi informasi meja & metode pembayaran Anda</p>

        {errorMessage && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmitOrder} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-stone-600 mb-1">Nama Pemesan</label>
            <input
              type="text"
              required
              placeholder="Masukkan nama Anda"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5C2B1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8C6239]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-stone-600 mb-1">Nomor Meja</label>
            <input
              type="text"
              required
              placeholder="Contoh: Meja 04 / Takeaway"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5C2B1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8C6239]"
            />
          </div>

          <div className="bg-[#F9F5F0] p-3.5 rounded-xl border border-[#EBE0D3]">
            <span className="block text-xs font-semibold text-stone-600 mb-2">Ringkasan Pesanan ({cart.length} Item)</span>
            <div className="max-h-28 overflow-y-auto space-y-1 text-xs text-stone-700 pr-1">
              {cart.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center py-1 border-b border-stone-200/60">
                  <span>{item.name} x{item.quantity}</span>
                  <span className="font-semibold text-stone-800">Rp {(item.price * item.quantity).toLocaleString('id-ID')}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center mt-3 pt-2 border-t border-[#D5C2B1] font-bold text-[#3A2312] text-sm">
              <span>Total Pembayaran:</span>
              <span>Rp {totalAmount.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-stone-600 mb-1">Metode Pembayaran</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5C2B1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8C6239]"
            >
              <option value="qris">QRIS (Scan Barcode All Payment)</option>
              <option value="transfer">Transfer Bank (BCA / Mandiri)</option>
              <option value="cash">Tunai (Bayar Langsung di Kasir)</option>
            </select>
          </div>

          {paymentMethod === 'qris' && (
            <div className="bg-[#F4EBE1] p-3 rounded-xl text-center border border-[#DECDBB]">
              <p className="text-xs font-bold text-[#3A2312] mb-1">Scan QRIS Kopi Ruang Kita</p>
              <div className="bg-white p-2 rounded-lg inline-block my-1 border border-stone-200 shadow-sm">
                <img
                  src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=KOPI-RUANG-KITA-PAYMENT"
                  alt="QRIS Code"
                  className="w-32 h-32 mx-auto"
                />
              </div>
              <p className="text-[11px] text-stone-500">Mendukung BCA, GoPay, OVO, ShopeePay, & DANA</p>
            </div>
          )}

          {paymentMethod === 'transfer' && (
            <div className="bg-[#F4EBE1] p-3 rounded-xl text-xs space-y-1 border border-[#DECDBB] text-stone-700">
              <p className="font-bold text-[#3A2312]">Nomor Rekening Tujuan:</p>
              <p>BCA: <span className="font-mono font-bold text-[#3A2312]">7890-123-456</span> a.n. Kopi Ruang Kita</p>
              <p>Mandiri: <span className="font-mono font-bold text-[#3A2312]">137-000-888-99</span> a.n. Kopi Ruang Kita</p>
            </div>
          )}

          {(paymentMethod === 'qris' || paymentMethod === 'transfer') && (
            <div>
              <label className="block text-xs font-semibold uppercase text-stone-600 mb-1">Upload Bukti Transfer / QRIS</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="w-full text-xs text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#5C3D2E] file:text-white hover:file:bg-[#3A2312] cursor-pointer"
              />
              {previewUrl && (
                <div className="mt-2 text-center">
                  <img src={previewUrl} alt="Preview Bukti" className="h-24 mx-auto rounded-lg border border-stone-300 shadow-sm object-cover" />
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-[#5C3D2E] hover:bg-[#3A2312] text-white font-semibold rounded-xl text-sm transition-colors shadow-md disabled:opacity-50 mt-2"
          >
            {isSubmitting ? 'Memproses Pesanan...' : 'Konfirmasi & Kirim Pesanan'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default OrderModal;