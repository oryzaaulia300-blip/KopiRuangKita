import React, { useState, useEffect } from 'react';
import ReceiptModal from './ReceiptModal';
import { api } from '../services/api';
import {
  buildOrderWaMessage,
  getOrderWaUrl,
  normalizeWaPhone,
} from '../utils/whatsapp';

const getOrderTotal = (order) => {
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
      if (Number.isFinite(amount)) return amount;
    }
  }

  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items.reduce((total, item) => {
      const quantity = Number(item.quantity) || 0;
      const itemSubtotal = item.subtotal ?? item.total_price ?? item.item_total;
      if (itemSubtotal !== null && itemSubtotal !== undefined) {
        const subtotal = Number(itemSubtotal);
        if (Number.isFinite(subtotal)) return total + subtotal;
      }
      const price = Number(item.price ?? item.menu_price ?? item.unit_price);
      return total + (Number.isFinite(price) ? price * quantity : 0);
    }, 0);
  }

  return 0;
};

const formatPrice = (value) => {
  if (value === null || !Number.isFinite(value)) return 'Belum tersedia';
  return `Rp ${value.toLocaleString('id-ID')}`;
};

const OrderQueueModal = ({ isOpen, onClose }) => {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [selectedReceiptOrder, setSelectedReceiptOrder] = useState(null);
  const [previewProofUrl, setPreviewProofUrl] = useState(null);

  // State kalkulator pembayaran tunai
  const [cashModalOrder, setCashModalOrder] = useState(null);
  const [cashReceived, setCashReceived] = useState('');

  // State pop-up & banner notifikasi WhatsApp ke pelanggan
  const [waPrompt, setWaPrompt] = useState(null);
  const [waBanner, setWaBanner] = useState(null);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const data = await api.getOrders();
      if (data?.success) {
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
      const interval = setInterval(fetchOrders, 10000);
      return () => clearInterval(interval);
    }
  }, [isOpen]);

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      const data = await api.updateOrderStatus(orderId, newStatus);
      if (data?.success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
        );
        return true;
      } else {
        alert(data?.message || 'Gagal mengubah status pesanan');
        return false;
      }
    } catch (err) {
      console.error('Error update status:', err);
      alert(err.message || 'Gagal mengubah status pesanan');
      return false;
    }
  };

  const handleSetPaidClick = async (order) => {
    if ((order.payment_method || '').toUpperCase() === 'CASH') {
      setCashModalOrder(order);
      setCashReceived(String(getOrderTotal(order)));
    } else {
      const ok = await handleUpdateStatus(order.id, 'PAID');
      if (ok && normalizeWaPhone(order.phone_number)) {
        setWaPrompt({ order: { ...order, status: 'PAID' }, status: 'PAID' });
      }
    }
  };

  const handleSetCompletedClick = async (order) => {
    const ok = await handleUpdateStatus(order.id, 'COMPLETED');
    if (ok && normalizeWaPhone(order.phone_number)) {
      setWaPrompt({ order: { ...order, status: 'COMPLETED' }, status: 'COMPLETED' });
    }
  };

  const handleSetCancelledClick = async (order) => {
    const code = order.order_code || order.order_number || `KRK-${order.id}`;
    const confirmed = window.confirm(
      `Yakin ingin membatalkan pesanan ${code} atas nama ${order.customer_name || 'Pelanggan'}?`
    );
    if (!confirmed) return;

    const ok = await handleUpdateStatus(order.id, 'CANCELLED');
    if (ok && normalizeWaPhone(order.phone_number)) {
      setWaPrompt({ order: { ...order, status: 'CANCELLED' }, status: 'CANCELLED' });
    }
  };

  const handleConfirmCash = async (e) => {
    e.preventDefault();
    if (!cashModalOrder) return;

    const total = getOrderTotal(cashModalOrder);
    const received = Number(cashReceived) || 0;

    if (received < total) {
      alert('Uang yang dibayarkan kurang dari total tagihan!');
      return;
    }

    const ok = await handleUpdateStatus(cashModalOrder.id, 'PAID');
    if (ok) {
      const cashDetail = {
        cashReceived: received,
        changeAmount: received - total,
      };

      try {
        const saved = JSON.parse(localStorage.getItem('krk_cash_details') || '{}');
        saved[cashModalOrder.id] = cashDetail;
        localStorage.setItem('krk_cash_details', JSON.stringify(saved));
      } catch {}

      const updatedOrder = {
        ...cashModalOrder,
        status: 'PAID',
        ...cashDetail,
      };

      setCashModalOrder(null);
      setSelectedReceiptOrder(updatedOrder);
      if (normalizeWaPhone(updatedOrder.phone_number)) {
        setWaBanner({ order: updatedOrder, status: 'PAID' });
      }
    }
  };

  const handleOpenReceipt = (order) => {
    let cashDetail = {};
    try {
      const saved = JSON.parse(localStorage.getItem('krk_cash_details') || '{}');
      if (saved[order.id]) cashDetail = saved[order.id];
    } catch {}
    setSelectedReceiptOrder({ ...order, ...cashDetail });
  };

  if (!isOpen) return null;

  const filteredOrders =
    filterStatus === 'ALL'
      ? orders
      : orders.filter((o) => o.status === filterStatus);

  const modalTotal = cashModalOrder ? getOrderTotal(cashModalOrder) : 0;
  const modalChange = Math.max(0, (Number(cashReceived) || 0) - modalTotal);

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
        <div className="bg-[#FFFDF9] border border-[#E6D5C3] rounded-2xl max-w-5xl w-full p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
          {/* Header Modal */}
          <div className="flex justify-between items-center mb-4 pb-3 border-b border-[#E6D5C3]">
            <div>
              <h2 className="text-2xl font-serif font-bold text-[#3A2312]">
                Antrean Pesanan Masuk
              </h2>
              <p className="text-xs text-stone-500">
                Kelola status pembayaran, konfirmasi transaksi, & cetak struk
              </p>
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

          {/* Banner Notifikasi WA (muncul setelah konfirmasi CASH PAID) */}
          {waBanner && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-emerald-900">
                <span className="font-bold">Pembayaran {waBanner.order.customer_name}</span>{' '}
                berhasil dikonfirmasi. Kirim notifikasi ke WhatsApp pelanggan?
              </p>
              <div className="flex items-center gap-2">
                <a
                  href={getOrderWaUrl(waBanner.order, waBanner.status)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setWaBanner(null)}
                  className="px-3 py-1.5 bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold rounded-lg transition-colors"
                >
                  💬 Kirim WA
                </a>
                <button
                  type="button"
                  onClick={() => setWaBanner(null)}
                  className="text-xs text-stone-500 hover:text-stone-700 font-semibold px-2 py-1"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}

          {/* Filter Status */}
          <div className="flex flex-wrap items-center gap-2 mb-4 shrink-0">
            {['ALL', 'PENDING', 'PAID', 'COMPLETED', 'CANCELLED'].map((status) => (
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
              <div className="p-8 text-center text-stone-500 text-sm">
                Memuat daftar antrean...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-8 text-center text-stone-500 text-sm">
                Belum ada pesanan dalam status ini.
              </div>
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
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-stone-50 transition-colors">
                      <td className="p-3 font-mono font-bold text-[#3A2312]">
                        {order.order_code || order.order_number || `KRK-${order.id}`}
                      </td>
                      <td className="p-3 font-semibold">{order.table_number || '-'}</td>
                      <td className="p-3">
                        <div className="font-semibold text-[#3A2312]">
                          {order.customer_name || 'Pelanggan'}
                        </div>
                        {order.phone_number && (
                          <div className="text-[11px] text-stone-500">
                            {order.phone_number}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                          {order.items &&
                            order.items.map((item, i) => (
                              <li key={i}>
                                {item.name || item.menu_name} x{item.quantity}
                              </li>
                            ))}
                        </ul>
                      </td>
                      <td className="p-3 font-bold whitespace-nowrap">
                        {formatPrice(getOrderTotal(order))}
                      </td>
                      <td className="p-3 uppercase font-semibold text-[11px]">
                        {order.payment_method}
                      </td>
                      <td className="p-3">
                        {order.payment_proof ? (
                          <button
                            onClick={() => setPreviewProofUrl(order.payment_proof)}
                            className="text-xs text-amber-700 underline hover:text-amber-900 font-semibold"
                          >
                            Lihat Bukti
                          </button>
                        ) : (
                          <span className="text-stone-400 italic text-[11px]">
                            Tidak ada
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            order.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : order.status === 'COMPLETED'
                              ? 'bg-blue-100 text-blue-800'
                              : order.status === 'CANCELLED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1 items-center">
                          {order.status === 'PENDING' && (
                            <button
                              onClick={() => handleSetPaidClick(order)}
                              className="w-full px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition-colors"
                            >
                              Set PAID
                            </button>
                          )}
                          {order.status === 'PAID' && (
                            <button
                              onClick={() => handleSetCompletedClick(order)}
                              className="w-full px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold transition-colors"
                            >
                              Selesaikan
                            </button>
                          )}
                          {(order.status === 'PENDING' || order.status === 'PAID') && (
                            <button
                              onClick={() => handleSetCancelledClick(order)}
                              className="w-full px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-semibold transition-colors"
                            >
                              Batalkan
                            </button>
                          )}
                          {(order.status === 'PAID' ||
                            order.status === 'COMPLETED' ||
                            order.status === 'CANCELLED') &&
                            getOrderWaUrl(order, order.status) && (
                              <a
                                href={getOrderWaUrl(order, order.status)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full px-2 py-1 bg-[#25D366] hover:bg-[#1EBE5D] text-white rounded text-[11px] font-semibold text-center transition-colors"
                              >
                                💬 Kirim WA
                              </a>
                            )}
                          <button
                            onClick={() => handleOpenReceipt(order)}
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

      {/* Pop-up Kalkulator Kembalian Tunai */}
      {cashModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleConfirmCash}
            className="bg-[#FFFDF9] border border-[#E6D5C3] p-5 rounded-2xl max-w-sm w-full space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-center border-b border-[#E6D5C3] pb-2.5">
              <div>
                <h3 className="text-base font-serif font-bold text-[#3A2312]">
                  Pembayaran Tunai (CASH)
                </h3>
                <p className="text-[11px] text-stone-500">
                  {cashModalOrder.order_code ||
                    cashModalOrder.order_number ||
                    `KRK-${cashModalOrder.id}`}{' '}
                  • {cashModalOrder.customer_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCashModalOrder(null)}
                className="text-stone-400 hover:text-stone-700 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#F9F5F0] p-3 rounded-xl border border-[#E6D5C3] flex justify-between items-center">
              <span className="text-xs font-semibold text-stone-600">Total Tagihan:</span>
              <span className="text-sm font-bold text-[#3A2312]">
                {formatPrice(modalTotal)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3A2312] mb-1">
                Uang Dibayar Pelanggan (Rp)
              </label>
              <input
                type="number"
                min={modalTotal}
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                className="w-full p-2.5 border border-[#E6D5C3] rounded-xl text-sm font-bold text-[#3A2312] bg-white focus:outline-none focus:border-[#5C3D2E]"
                autoFocus
                required
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[modalTotal, 20000, 50000, 100000]
                  .filter((v, i, arr) => v >= modalTotal && arr.indexOf(v) === i)
                  .map((nominal) => (
                    <button
                      key={nominal}
                      type="button"
                      onClick={() => setCashReceived(String(nominal))}
                      className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 rounded-lg text-[11px] font-semibold text-stone-700"
                    >
                      {nominal === modalTotal
                        ? 'Uang Pas'
                        : `Rp ${nominal.toLocaleString('id-ID')}`}
                    </button>
                  ))}
              </div>
            </div>

            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 flex justify-between items-center">
              <span className="text-xs font-semibold text-emerald-800">Kembalian:</span>
              <span className="text-base font-bold text-emerald-800">
                {formatPrice(modalChange)}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCashModalOrder(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
              >
                Konfirmasi PAID & Cetak Struk
              </button>
            </div>
          </form>
        </div>
      )}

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
            <h3 className="text-xs font-bold uppercase text-stone-600 mb-3">
              Bukti Pembayaran Pelanggan
            </h3>
            <img
              src={previewProofUrl}
              alt="Bukti Transfer"
              className="w-full rounded-xl max-h-96 object-contain border"
            />
          </div>
        </div>
      )}

      {/* Pop-up Kirim Notifikasi WhatsApp ke Pelanggan */}
      {waPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-[#FFFDF9] border border-[#E6D5C3] p-5 rounded-2xl max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex justify-between items-start gap-3 border-b border-[#E6D5C3] pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-[#3A2312]">
                  {waPrompt.status === 'COMPLETED'
                    ? 'Pesanan Selesai — Kabari via WA'
                    : waPrompt.status === 'CANCELLED'
                    ? 'Pesanan Dibatalkan — Kabari via WA'
                    : 'Pembayaran Dikonfirmasi — Kabari via WA'}
                </h3>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {waPrompt.order.customer_name} • {waPrompt.order.phone_number}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaPrompt(null)}
                className="text-stone-400 hover:text-stone-700 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#F9F5F0] border border-[#E6D5C3] rounded-xl p-3 text-xs text-stone-700 whitespace-pre-line leading-relaxed">
              {buildOrderWaMessage(
                { ...waPrompt.order, total_amount: getOrderTotal(waPrompt.order) },
                waPrompt.status
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setWaPrompt(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold"
              >
                Nanti Saja
              </button>
              <a
                href={getOrderWaUrl(
                  { ...waPrompt.order, total_amount: getOrderTotal(waPrompt.order) },
                  waPrompt.status
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWaPrompt(null)}
                className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold shadow-sm transition-colors"
              >
                💬 Buka WhatsApp & Kirim
              </a>
            </div>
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