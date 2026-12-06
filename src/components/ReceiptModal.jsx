import React from 'react';

const ReceiptModal = ({ isOpen, onClose, order }) => {
  if (!isOpen || !order) return null;

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = order.created_at
    ? new Date(order.created_at).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : new Date().toLocaleString('id-ID');

  // Hitung subtotal dari database (order.subtotal) atau jumlahkan dari items
  const calculatedItemsSubtotal = (order.items || []).reduce(
    (sum, i) => sum + Number(i.quantity) * Number(i.price),
    0
  );

  const subtotalAmount = Number(order.subtotal ?? calculatedItemsSubtotal);
  const taxAmount = Number(order.tax ?? 0);
  const totalAmount = Number(
    order.total ??
    order.total_amount ??
    order.total_price ??
    (subtotalAmount + taxAmount)
  );

  // Ambil detail tunai & kembalian dari prop order atau localStorage
  const cashInfo = (() => {
    if (order.cashReceived !== undefined) {
      return {
        cashReceived: Number(order.cashReceived),
        changeAmount: Number(order.changeAmount ?? Number(order.cashReceived) - totalAmount),
      };
    }
    try {
      const saved = JSON.parse(localStorage.getItem('krk_cash_details') || '{}');
      return saved[order.id] || null;
    } catch {
      return null;
    }
  })();

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-stone-200 rounded-2xl max-w-sm w-full p-5 shadow-2xl relative text-stone-800 font-mono text-xs"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 font-bold text-base w-7 h-7 rounded-full flex items-center justify-center bg-stone-100 print:hidden"
        >
          ✕
        </button>

        {/* Tampilan Struk yang Dicetak */}
        <div id="receipt-content" className="p-2 bg-white text-stone-800 font-mono">
          <div className="text-center pb-3 border-b border-dashed border-stone-400">
            <h2 className="text-base font-bold uppercase tracking-wider text-black">KOPI RUANG KITA</h2>
            <p className="text-[10px] text-stone-600">Jl. Medan Kampus No. 27, Medan</p>
            <p className="text-[10px] text-stone-600">Telp: 0812-3456-7890</p>
          </div>

          <div className="py-2 border-b border-dashed border-stone-400 text-[11px] space-y-1">
            <div className="flex justify-between">
              <span>No. Struk:</span>
              <span className="font-bold">{order.order_code || order.order_number || `KRK-${order.id}`}</span>
            </div>
            <div className="flex justify-between">
              <span>Waktu:</span>
              <span>{formattedDate}</span>
            </div>
            <div className="flex justify-between">
              <span>Meja:</span>
              <span>{order.table_number || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span>Pelanggan:</span>
              <span>{order.customer_name || 'Pelanggan'}</span>
            </div>
            <div className="flex justify-between">
              <span>Metode:</span>
              <span className="uppercase font-semibold">{order.payment_method || 'CASH'}</span>
            </div>
          </div>

          {/* Daftar Item Pesanan */}
          <div className="py-2 border-b border-dashed border-stone-400 space-y-1.5">
            {order.items && order.items.length > 0 ? (
              order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-start text-[11px]">
                  <div className="flex-1 pr-2">
                    <div>{item.name || item.menu_name}</div>
                    <div className="text-[10px] text-stone-500">
                      {item.quantity} x Rp {Number(item.price).toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="font-semibold text-right">
                    Rp {(Number(item.quantity) * Number(item.price)).toLocaleString('id-ID')}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-stone-500 py-1">Item detail tidak tersedia</div>
            )}
          </div>

          {/* Subtotal, Pajak, Total, Tunai, Kembalian & Status */}
          <div className="pt-2 text-[11px] space-y-1">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal:</span>
              <span>Rp {subtotalAmount.toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Pajak (10%):</span>
              <span>Rp {taxAmount.toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between font-bold text-sm text-black pt-1 border-t border-dashed border-stone-300">
              <span>TOTAL:</span>
              <span>Rp {totalAmount.toLocaleString('id-ID')}</span>
            </div>

            {cashInfo && (
              <div className="pt-1 border-t border-dashed border-stone-300 space-y-1">
                <div className="flex justify-between text-stone-600">
                  <span>Tunai:</span>
                  <span>Rp {cashInfo.cashReceived.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between font-bold text-black">
                  <span>Kembalian:</span>
                  <span>Rp {Math.max(0, cashInfo.changeAmount).toLocaleString('id-ID')}</span>
                </div>
              </div>
            )}

            <div className="flex justify-between items-center text-[10px] text-stone-600 pt-1">
              <span>Status Pembayaran:</span>
              <span
                className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                  order.status === 'PAID' || order.status === 'COMPLETED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {order.status || 'PENDING'}
              </span>
            </div>
          </div>

          <div className="text-center pt-4 border-t border-dashed border-stone-400 mt-3 text-[10px] text-stone-500">
            <p>Terima kasih atas kunjungan Anda!</p>
            <p>Ruang nyaman untuk inspirasi & cita rasa.</p>
          </div>
        </div>

        {/* Tombol Aksi */}
        <div className="mt-4 flex gap-2 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 py-2.5 bg-[#5C3D2E] hover:bg-[#3A2312] text-white font-sans text-xs font-semibold rounded-xl transition-colors shadow"
          >
            Cetak Struk / PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-700 font-sans text-xs font-semibold rounded-xl transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReceiptModal;