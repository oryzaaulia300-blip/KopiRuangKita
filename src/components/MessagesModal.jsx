import React, { useState, useEffect, useCallback } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const getAuthToken = () =>
  localStorage.getItem('token') ||
  localStorage.getItem('authToken') ||
  localStorage.getItem('krk_token') ||
  '';

export default function MessagesModal({ isOpen, onClose, user, showToast }) {
  const [messages, setMessages] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const role = (user?.role || '').toLowerCase();
  const canAccess = role === 'owner' || role === 'staff';
  const isOwner = role === 'owner';

  const fetchMessages = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');

      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/contacts`, {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Gagal memuat pesan masuk.');

      setMessages(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat memuat pesan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && canAccess) {
      fetchMessages();
    }
  }, [isOpen, canAccess, fetchMessages]);

  if (!isOpen || !user) return null;

  const handleMarkAsRead = async (id) => {
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/contacts/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: 'READ' }),
      });

      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessages((prev) =>
          prev.map((msg) => (msg.id === id ? { ...msg, status: 'READ' } : msg))
        );
        if (showToast) showToast('Pesan ditandai sudah dibaca.');
      } else if (showToast) {
        showToast(json.message || 'Gagal memperbarui status.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (!isOwner) return;
    if (!window.confirm('Yakin ingin menghapus pesan ini secara permanen?')) return;

    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/contacts/${id}`, {
        method: 'DELETE',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });

      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessages((prev) => prev.filter((msg) => msg.id !== id));
        if (showToast) showToast('Pesan berhasil dihapus.');
      } else if (showToast) {
        showToast(json.message || 'Gagal menghapus pesan.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formatWhatsAppLink = (msg) => {
    if (!msg.no_hp) return null;
    const cleanPhone = msg.no_hp.replace(/[^0-9]/g, '').replace(/^0/, '62');
    const text = encodeURIComponent(
      `Halo Kak ${msg.nama}, terima kasih telah menghubungi Kopi Ruang Kita. `
    );
    return `https://wa.me/${cleanPhone}?text=${text}`;
  };

  const unreadCount = messages.filter((m) => m.status === 'UNREAD').length;
  const filteredMessages = messages.filter((m) => {
    if (filter === 'UNREAD') return m.status === 'UNREAD';
    if (filter === 'READ') return m.status === 'READ';
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm overflow-y-auto p-3 md:p-6">
      <div className="max-w-4xl mx-auto my-4 bg-[#FFFDF9] rounded-3xl shadow-2xl border border-[#E9DDCD] overflow-hidden">
        {/* Header Modal */}
        <div className="bg-[#765640] text-white p-5 md:p-6 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold font-serif-custom">
              Pesan Masuk Pelanggan
            </h2>
            <p className="text-sm text-white/80 mt-0.5">
              Kelola pertanyaan, saran, dan reservasi dari pengunjung.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pesan masuk"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl transition flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        {/* Isi Pesan Masuk */}
        <div className="p-5 md:p-6 max-h-[78vh] overflow-y-auto space-y-5">
          {!canAccess ? (
            <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
              Anda tidak memiliki hak akses ke halaman Pesan Masuk.
            </div>
          ) : (
            <>
              {/* Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#F8F1E7] p-4 rounded-2xl border border-[#E9DDCD]">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-bold text-[#4A3728]">Filter Pesan:</span>
                  {unreadCount > 0 && (
                    <span className="px-2.5 py-0.5 text-xs font-bold bg-amber-100 text-amber-800 rounded-full border border-amber-300">
                      {unreadCount} Belum Dibaca
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'ALL', label: `Semua (${messages.length})` },
                    { key: 'UNREAD', label: `Baru (${unreadCount})` },
                    { key: 'READ', label: 'Sudah Dibaca' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilter(tab.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        filter === tab.key
                          ? 'bg-[#765640] text-white'
                          : 'bg-white text-[#5F5146] border border-[#E9DDCD] hover:bg-[#EFE7DC]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                  {errorMsg}
                </div>
              )}

              {loading ? (
                <div className="text-center py-10 text-sm text-[#806F60]">
                  Memuat pesan masuk...
                </div>
              ) : filteredMessages.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-2xl border border-[#E9DDCD] text-sm text-[#806F60]">
                  Belum ada pesan masuk pada kategori ini.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredMessages.map((msg) => {
                    const isUnread = msg.status === 'UNREAD';
                    const waLink = formatWhatsAppLink(msg);

                    return (
                      <div
                        key={msg.id}
                        className={`rounded-2xl p-5 border transition ${
                          isUnread
                            ? 'bg-[#FFFDF9] border-[#765640] shadow-sm'
                            : 'bg-white border-[#E9DDCD]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-[#E9DDCD]">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-base text-[#4A3728]">
                                {msg.nama}
                              </span>
                              {isUnread ? (
                                <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 text-amber-800">
                                  Baru
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 text-[10px] font-semibold uppercase rounded bg-stone-100 text-stone-600">
                                  Dibaca
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#806F60] mt-1">
                              WhatsApp / HP:{' '}
                              <span className="font-medium text-[#4A3728]">{msg.no_hp}</span>
                            </p>
                          </div>

                          <span className="text-xs text-[#806F60] whitespace-nowrap">
                            {msg.created_at
                              ? new Date(msg.created_at).toLocaleString('id-ID', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                })
                              : ''}
                          </span>
                        </div>

                        <p className="text-sm text-[#4A3728] py-3.5 leading-relaxed whitespace-pre-line">
                          {msg.pesan}
                        </p>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                          {waLink && (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => isUnread && handleMarkAsRead(msg.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                            >
                              Balas via WhatsApp
                            </a>
                          )}

                          {isUnread && (
                            <button
                              type="button"
                              onClick={() => handleMarkAsRead(msg.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-[#765640] hover:bg-[#60432F] text-white text-xs font-semibold transition"
                            >
                              Tandai Sudah Dibaca
                            </button>
                          )}

                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleDelete(msg.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold transition"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}