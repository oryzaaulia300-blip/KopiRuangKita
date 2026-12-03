import React, { useState, useEffect } from 'react';
import ReceiptModal from './ReceiptModal';

const getOrderTotal = (order) => {
  // Cek beberapa kemungkinan nama field total dari backend
  const possibleTotals = [
    order.total_amount,
    order.total_price,
    order.grand_total,
    order.final_total,
    order.total,
    order.amount,
  ];

  for (const value of possibleTotals) {
    if (value !== null && value !== undefined && value !== '') {
      const amount = Number(value);

      if (Number.isFinite(amount)) {
        return amount;
      }
    }
  }

  // Jika total tidak tersedia, hitung dari detail pesanan
  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items.reduce((total, item) => {
      const quantity = Number(item.quantity) || 0;

      const itemSubtotal =
        item.subtotal ??
        item.total_price ??
        item.item_total;

      if (itemSubtotal !== null && itemSubtotal !== undefined) {
        const subtotal = Number(itemSubtotal);

        if (Number.isFinite(subtotal)) {
          return total + subtotal;
        }
      }

      const price = Number(
        item.price ?? item.menu_price ?? item.unit_price
      );

      return total + (
        Number.isFinite(price) ? price * quantity : 0
      );
    }, 0);
  }

  return null;
};

const formatPrice = (value) => {
  if (value === null || !Number.isFinite(value)) {
    return 'Belum tersedia';
  }

  return `Rp ${value.toLocaleString('id-ID')}`;
};

const OrderQueueModal = ({ isOpen, onClose }) => {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [selectedReceiptOrder, setSelectedReceiptOrder] = useState(null);
  const [previewProofUrl, setPreviewProofUrl] = useState(null);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/orders');
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders(data.data || []);
      }
    } catch (err) {
      console.error('Gagal mengambil data antrean pesanan:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchOrders();
      const interval = setInterval(fetchOrders, 10000); // Auto-refresh antrean setiap 10 detik
      return () => clearInterval(interval);
    }
  }, [isOpen]);

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      } else {
        alert(data.message || 'Gagal mengubah status pesanan');
      }
    } catch (err) {
      console.error('Error update status:', err);
    }
  };

  if (!isOpen) return null;

  const filteredOrders = filterStatus === 'ALL'
    ? orders
    : orders.filter(o => o.status === filterStatus);

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
        <div className="bg-[#FFFDF9] border border-[#E6D5C3] rounded-2xl max-w-5xl w-full p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
          {/* Header Modal */}
          <div className="flex justify-between items-center mb-4 pb-3 border-b border-[#E6D5C3]">
            <div>
              <h2 className="text-2xl font-serif font-bold text-[#3A2312]">Antrean Pesanan Masuk</h2>
              <p className="text-xs text-stone-500">Kelola status pembayaran, konfirmasi transaksi, & cetak struk</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchOrders}
                className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-lg border border-stone-300 transition-colors"
              >
                🔄 Refresh
              </button>
              <button
                onClick={onClose}
                className="text-stone-400 hover:text-stone-700 font-bold text-xl w-8 h-8 rounded-full flex items-center justify-center bg-stone-100"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Filter Status */}
          <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
            {['ALL', 'PENDING', 'PAID', 'COMPLETED', 'CANCELLED'].map(status => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors ${
                  filterStatus === status
                    ? 'bg-[#5C3D2E] text-white shadow-sm'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* Tabel Antrean */}
          <div className="flex-1 overflow-y-auto border border-[#E6D5C3] rounded-xl bg-white">
            {isLoading && orders.length === 0 ? (
              <div className="p-8 text-center text-stone-500 text-sm">Memuat daftar antrean...</div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-8 text-center text-stone-500 text-sm">Belum ada pesanan dalam status ini.</div>
            ) : (
              <table className="w-full text-left text-xs text-stone-700">
                <thead className="bg-[#F9F5F0] text-[#3A2312] uppercase font-bold border-b border-[#E6D5C3] sticky top-0">
                  <tr>
                    <th className="p-3">No. Order</th>
                    <th className="p-3">Meja</th>
                    <th className="p-3">Pelanggan</th>
                    <th className="p-3">Detail Pesanan</th>
                    <th className="p-3">Total</th>
                    <th className="p-3">Metode</th>
                    <th className="p-3">Bukti</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredOrders.map(order => (
                    <tr key={order.id} className="hover:bg-stone-50 transition-colors">
                      <td className="p-3 font-mono font-bold text-[#3A2312]">{order.order_number || `KRK-${order.id}`}</td>
                      <td className="p-3 font-semibold">{order.table_number || '-'}</td>
                      <td className="p-3">{order.customer_name || 'Pelanggan'}</td>
                      <td className="p-3">
                        <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                          {order.items && order.items.map((item, i) => (
                            <li key={i}>{item.name || item.menu_name} x{item.quantity}</li>
                          ))}
                        </ul>
                      </td>
                      <td className="p-3 font-bold whitespace-nowrap">{formatPrice(getOrderTotal(order))}</td>
                      <td className="p-3 uppercase font-semibold text-[11px]">{order.payment_method}</td>
                      <td className="p-3">
                        {order.payment_proof ? (
                          <button
                            onClick={() => setPreviewProofUrl(order.payment_proof)}
                            className="text-xs text-amber-700 underline hover:text-amber-900 font-semibold"
                          >
                            Lihat Bukti
                          </button>
                        ) : (
                          <span className="text-stone-400 italic text-[11px]">Tidak ada</span>
                        )}
                      </td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          order.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.status === 'COMPLETED'
                            ? 'bg-blue-100 text-blue-800'
                            : order.status === 'CANCELLED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1 items-center">
                          {order.status === 'PENDING' && (
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'PAID')}
                              className="w-full px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition-colors"
                            >
                              Set PAID
                            </button>
                          )}
                          {order.status === 'PAID' && (
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'COMPLETED')}
                              className="w-full px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold transition-colors"
                            >
                              Selesaikan
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedReceiptOrder(order)}
                            className="w-full px-2 py-1 bg-stone-700 hover:bg-stone-900 text-white rounded text-[11px] font-semibold transition-colors"
                          >
                            Struk
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Pop-up Preview Bukti Bayar */}
      {previewProofUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white p-4 rounded-2xl max-w-md w-full relative">
            <button
              onClick={() => setPreviewProofUrl(null)}
              className="absolute top-2 right-2 text-stone-500 font-bold text-lg w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center"
            >
              ✕
            </button>
            <h3 className="text-xs font-bold uppercase text-stone-600 mb-3">Bukti Pembayaran Pelanggan</h3>
            <img src={previewProofUrl} alt="Bukti Transfer" className="w-full rounded-xl max-h-96 object-contain border" />
          </div>
        </div>
      )}

      {/* Modal Cetak Struk */}
      {selectedReceiptOrder && (
        <ReceiptModal
          isOpen={!!selectedReceiptOrder}
          onClose={() => setSelectedReceiptOrder(null)}
          order={selectedReceiptOrder}
        />
      )}
    </>
  );
};

export default OrderQueueModal;