import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';

// Helper untuk membaca berbagai kemungkinan field total dari backend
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

const formatRupiah = (amount) =>
  `Rp ${Math.round(Number(amount || 0)).toLocaleString('id-ID')}`;

// Helper untuk mengubah 'YYYY-MM' menjadi label 'Desember 2026'
const formatMonthLabel = (ym) => {
  if (!ym || !ym.includes('-')) return ym;
  const [year, month] = ym.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
};

export default function SalesReportModal({ isOpen, onClose }) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('today'); // 'today' | '7days' | 'month' | 'all'
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [onlyPaid, setOnlyPaid] = useState(false); // Filter khusus PAID & COMPLETED

  const fetchOrdersReport = async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await api.getOrders();
      const rawOrders = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : Array.isArray(response?.orders)
            ? response.orders
            : [];
      setOrders(rawOrders);
    } catch (err) {
      setError(err.message || 'Gagal memuat data laporan omset.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchOrdersReport();
    }
  }, [isOpen]);

  // Daftar bulan unik yang tersedia dari data pesanan (diurutkan dari terbaru)
  const availableMonths = useMemo(() => {
    const monthSet = new Set();
    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    monthSet.add(currentYm);

    orders.forEach((order) => {
      const rawDate = order.created_at || order.order_date || order.date;
      if (!rawDate) return;
      const d = new Date(rawDate);
      if (!Number.isNaN(d.getTime())) {
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthSet.add(ym);
      }
    });

    return Array.from(monthSet).sort((a, b) => b.localeCompare(a));
  }, [orders]);

  // Filter pesanan berdasarkan periode waktu (tanpa membuang PENDING dulu agar kartu Pending tetap akurat)
  const periodFilteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    return orders.filter((order) => {
      const status = (order.status || '').toUpperCase();
      if (status === 'CANCELLED') return false;

      if (filterPeriod === 'all') return true;

      const rawDate = order.created_at || order.order_date || order.date;
      if (!rawDate) return true;

      const orderDate = new Date(rawDate);
      if (Number.isNaN(orderDate.getTime())) return true;

      if (filterPeriod === 'today') return orderDate >= startOfToday;
      if (filterPeriod === '7days') return orderDate >= sevenDaysAgo;
      if (filterPeriod === 'month') {
        const orderYm = `${orderDate.getFullYear()}-${String(
          orderDate.getMonth() + 1
        ).padStart(2, '0')}`;
        return orderYm === selectedMonth;
      }
      return true;
    });
  }, [orders, filterPeriod, selectedMonth]);

  // Pesanan yang masuk hitungan utama (mempertimbangkan checkbox onlyPaid)
  const filteredOrders = useMemo(() => {
    if (!onlyPaid) return periodFilteredOrders;
    return periodFilteredOrders.filter((order) => {
      const status = (order.status || '').toUpperCase();
      return status === 'PAID' || status === 'COMPLETED';
    });
  }, [periodFilteredOrders, onlyPaid]);

  // Kalkulasi ringkasan omset, metode pembayaran, dan 5 menu terlaris
  const summary = useMemo(() => {
    let totalRevenue = 0;
    let confirmedRevenue = 0;
    let pendingRevenue = 0;

    // Hitung total pending dari periodFilteredOrders agar tetap terbaca walau onlyPaid dicentang
    periodFilteredOrders.forEach((order) => {
      const status = (order.status || '').toUpperCase();
      if (status === 'PENDING') {
        pendingRevenue += getOrderTotal(order);
      }
    });

    const paymentBreakdown = {
      QRIS: 0,
      TRANSFER: 0,
      CASH: 0,
    };
    const menuCounts = {};

    filteredOrders.forEach((order) => {
      const total = getOrderTotal(order);
      const status = (order.status || '').toUpperCase();

      totalRevenue += total;
      if (status === 'PAID' || status === 'COMPLETED') {
        confirmedRevenue += total;
      }

      const method = (order.payment_method || 'CASH').toUpperCase();
      if (method.includes('QRIS')) {
        paymentBreakdown.QRIS += total;
      } else if (method.includes('TRANSFER') || method.includes('BANK')) {
        paymentBreakdown.TRANSFER += total;
      } else {
        paymentBreakdown.CASH += total;
      }

      if (Array.isArray(order.items)) {
        order.items.forEach((item) => {
          const name = item.name || item.menu_name || 'Menu';
          const qty = Number(item.quantity) || 0;
          const unitPrice = Number(item.price ?? item.menu_price ?? item.unit_price) || 0;
          const subtotal =
            Number(item.subtotal ?? item.total_price ?? item.item_total) || unitPrice * qty;

          if (!menuCounts[name]) {
            menuCounts[name] = { name, quantity: 0, revenue: 0 };
          }
          menuCounts[name].quantity += qty;
          menuCounts[name].revenue += subtotal;
        });
      }
    });

    const topMenus = Object.values(menuCounts)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const avgOrderValue =
      filteredOrders.length > 0 ? totalRevenue / filteredOrders.length : 0;

    return {
      totalRevenue,
      confirmedRevenue,
      pendingRevenue,
      totalTransactions: filteredOrders.length,
      avgOrderValue,
      paymentBreakdown,
      topMenus,
    };
  }, [filteredOrders, periodFilteredOrders]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-[#FDFBF7] rounded-3xl p-6 sm:p-7 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E9DDCD] relative">
        {/* Tombol Tutup */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup laporan omset"
          className="absolute top-5 right-5 w-8 h-8 flex items-center justify-center rounded-full text-[#8C7A6B] hover:bg-[#EFE7DC] hover:text-[#4A3728] transition font-bold"
        >
          ✕
        </button>

        {/* Header */}
        <div className="border-b border-[#E9DDCD] pb-4 mb-5 flex flex-col md:flex-row md:items-end md:justify-between gap-3 pr-8">
          <div className="shrink-0">
            <span className="inline-block px-3 py-0.5 rounded-full border bg-amber-100 text-amber-900 border-amber-300 text-xs font-bold uppercase tracking-wider mb-1.5">
              OWNER • LAPORAN KEUANGAN
            </span>
            <h3 className="text-2xl font-bold font-serif-custom text-[#4A3728]">
              Laporan Omset Penjualan
            </h3>
            <p className="text-xs text-[#6E5D4F] mt-0.5">
              Ringkasan pendapatan, metode bayar, dan menu terlaris
            </p>
          </div>

          {/* Filter Periode: 1 Baris Rapi */}
          <div className="inline-flex items-center gap-1 bg-[#EFE7DC] p-1 rounded-xl self-start md:self-end shrink-0">
            <button
              type="button"
              onClick={() => setFilterPeriod('today')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                filterPeriod === 'today'
                  ? 'bg-[#4A3728] text-[#FDFBF7] shadow-xs'
                  : 'text-[#6E5D4F] hover:text-[#4A3728]'
              }`}
            >
              Hari Ini
            </button>

            <button
              type="button"
              onClick={() => setFilterPeriod('7days')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                filterPeriod === '7days'
                  ? 'bg-[#4A3728] text-[#FDFBF7] shadow-xs'
                  : 'text-[#6E5D4F] hover:text-[#4A3728]'
              }`}
            >
              7 Hari
            </button>

            {/* Dropdown Pilih Bulan */}
            <div className="relative flex items-center">
              <select
                aria-label="Pilih bulan laporan"
                value={filterPeriod === 'month' ? selectedMonth : ''}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedMonth(e.target.value);
                    setFilterPeriod('month');
                  }
                }}
                className={`appearance-none pl-2.5 pr-6 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer outline-none ${
                  filterPeriod === 'month'
                    ? 'bg-[#4A3728] text-[#FDFBF7] shadow-xs'
                    : 'bg-transparent text-[#6E5D4F] hover:text-[#4A3728]'
                }`}
              >
                <option value="" disabled className="text-[#4A3728] bg-[#FDFBF7]">
                  Per Bulan
                </option>
                {availableMonths.map((ym) => (
                  <option key={ym} value={ym} className="text-[#4A3728] bg-[#FDFBF7]">
                    {formatMonthLabel(ym)}
                  </option>
                ))}
              </select>
              <span
                className={`pointer-events-none absolute right-2 text-[10px] ${
                  filterPeriod === 'month' ? 'text-[#FDFBF7]' : 'text-[#6E5D4F]'
                }`}
              >
                ▾
              </span>
            </div>

            <button
              type="button"
              onClick={() => setFilterPeriod('all')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                filterPeriod === 'all'
                  ? 'bg-[#4A3728] text-[#FDFBF7] shadow-xs'
                  : 'text-[#6E5D4F] hover:text-[#4A3728]'
              }`}
            >
              Semua
            </button>
          </div>
        </div>

        {/* Toggle Filter Status Terkonfirmasi */}
        <div className="flex items-center justify-between mb-4 bg-[#F8F3EB] px-4 py-2.5 rounded-2xl border border-[#E9DDCD]">
          <span className="text-xs text-[#6E5D4F]">
            Hitung hanya pesanan lunas (<strong className="text-[#4A3728]">PAID & COMPLETED</strong>)
          </span>
          <input
            type="checkbox"
            checked={onlyPaid}
            onChange={(e) => setOnlyPaid(e.target.checked)}
            className="w-4 h-4 accent-[#4A3728] cursor-pointer"
          />
        </div>

        {/* Konten Utama */}
        {isLoading ? (
          <div className="py-12 text-center text-sm text-[#6E5D4F]">
            Memuat data laporan omset...
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl text-sm flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchOrdersReport}
              className="px-3 py-1.5 bg-red-100 hover:bg-red-200 rounded-xl text-xs font-semibold"
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* 4 Kartu Statistik Utama */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-[#E9DDCD] flex flex-col justify-center">
                <span className="text-xs text-[#8C7A6B]">Total Omset</span>
                <p className="text-lg font-bold text-[#4A3728] mt-1">
                  {formatRupiah(summary.totalRevenue)}
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#E9DDCD] flex flex-col justify-center">
                <span className="text-xs text-[#8C7A6B]">Terkonfirmasi (Lunas)</span>
                <p className="text-lg font-bold text-emerald-700 mt-1">
                  {formatRupiah(summary.confirmedRevenue)}
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#E9DDCD] flex flex-col justify-center">
                <span className="text-xs text-[#8C7A6B]">Menunggu (Pending)</span>
                <p className="text-lg font-bold text-amber-700 mt-1">
                  {formatRupiah(summary.pendingRevenue)}
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#E9DDCD] flex flex-col justify-center">
                <span className="text-xs text-[#8C7A6B]">Total Transaksi</span>
                <p className="text-lg font-bold text-[#4A3728] mt-1">
                  {summary.totalTransactions} Pesanan
                </p>
              </div>
            </div>

            {/* Rincian Metode Pembayaran */}
            <div className="bg-white p-5 rounded-2xl border border-[#E9DDCD]">
              <h4 className="text-sm font-bold text-[#4A3728] mb-3">
                Rincian Metode Pembayaran
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F8F3EB] border border-[#E9DDCD] flex justify-between items-center">
                  <span className="font-semibold text-[#6E5D4F]">QRIS</span>
                  <span className="font-bold text-[#4A3728]">
                    {formatRupiah(summary.paymentBreakdown.QRIS)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F3EB] border border-[#E9DDCD] flex justify-between items-center">
                  <span className="font-semibold text-[#6E5D4F]">Transfer Bank</span>
                  <span className="font-bold text-[#4A3728]">
                    {formatRupiah(summary.paymentBreakdown.TRANSFER)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F3EB] border border-[#E9DDCD] flex justify-between items-center">
                  <span className="font-semibold text-[#6E5D4F]">Tunai (Cash)</span>
                  <span className="font-bold text-[#4A3728]">
                    {formatRupiah(summary.paymentBreakdown.CASH)}
                  </span>
                </div>
              </div>
            </div>

            {/* 5 Menu Terlaris */}
            <div className="bg-white p-5 rounded-2xl border border-[#E9DDCD]">
              <h4 className="text-sm font-bold text-[#4A3728] mb-3">
                5 Menu Terlaris
              </h4>
              {summary.topMenus.length === 0 ? (
                <p className="text-xs text-[#8C7A6B] py-4 text-center">
                  Belum ada data penjualan menu pada periode ini.
                </p>
              ) : (
                <div className="divide-y divide-[#EFE7DC]">
                  {summary.topMenus.map((item, idx) => (
                    <div
                      key={item.name}
                      className="py-2.5 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#EFE7DC] text-[#4A3728] font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="font-semibold text-[#4A3728]">
                          {item.name}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-[#4A3728] block">
                          {formatRupiah(item.revenue)}
                        </span>
                        <span className="text-[11px] text-[#8C7A6B]">
                          Terjual {item.quantity} porsi
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-5 mt-6 border-t border-[#E9DDCD]">
          <button
            type="button"
            onClick={fetchOrdersReport}
            className="px-4 py-2 rounded-xl bg-[#F8F3EB] hover:bg-[#EFE7DC] text-[#765640] text-xs font-semibold border border-[#E9DDCD] transition"
          >
            ↻ Muat Ulang Data
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#EFE7DC] hover:bg-[#E2D5C3] text-[#4A3728] text-sm font-medium transition"
          >
            Tutup Laporan
          </button>
        </div>
      </div>
    </div>
  );
}