import { useState, useEffect } from 'react';
import { api } from '../services/api';

/**
 * Modal Ganti Password khusus role Owner & Admin (Opsi B).
 * - Owner : dapat mengubah sandi akun owner sendiri, admin, dan staff.
 * - Admin : dapat mengubah sandi akun admin sendiri dan staff.
 * - Staff : tidak memiliki akses (diblokir di UI & backend).
 * Wajib memasukkan password akun yang sedang login sebagai konfirmasi keamanan.
 */
export default function ChangePasswordModal({
  isOpen,
  onClose,
  user,
  onSelfPasswordChanged,
  showToast,
}) {
  const [accounts, setAccounts] = useState([]);
  const [targetUserId, setTargetUserId] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!isOpen || !user) return;

    let cancelled = false;

    const loadUsers = async () => {
      setIsLoadingUsers(true);
      setErrorMessage('');
      setSuccessMessage('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswords(false);

      try {
        const res = await api.getManageableUsers();
        if (cancelled) return;

        const list = Array.isArray(res.users) ? res.users : [];
        setAccounts(list);

        const selfAcc = list.find((acc) => acc.id === user.id) || list[0];
        setTargetUserId(selfAcc ? String(selfAcc.id) : String(user.id || ''));
      } catch (err) {
        if (cancelled) return;
        setAccounts(
          user.id
            ? [
                {
                  id: user.id,
                  username: user.username,
                  full_name: user.full_name || user.username,
                  role: user.role,
                },
              ]
            : []
        );
        setTargetUserId(String(user.id || ''));
        setErrorMessage(err.message || 'Gagal memuat daftar akun.');
      } finally {
        if (!cancelled) {
          setIsLoadingUsers(false);
        }
      }
    };

    loadUsers();

    return () => {
      cancelled = true;
    };
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const selectedAccount = accounts.find((acc) => String(acc.id) === String(targetUserId));
  const isSelfTarget = !selectedAccount || selectedAccount.id === user.id;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMessage('Semua kolom password wajib diisi.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMessage('Password baru harus terdiri dari minimal 6 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Konfirmasi password baru tidak cocok.');
      return;
    }

    if (isSelfTarget && currentPassword === newPassword) {
      setErrorMessage('Password baru tidak boleh sama dengan password lama.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await api.changePassword({
        targetUserId: targetUserId ? Number(targetUserId) : undefined,
        currentPassword,
        newPassword,
      });

      if (res.selfChanged) {
        if (showToast) {
          showToast('Password Anda berhasil diubah. Silakan login ulang.');
        }
        onClose();
        if (onSelfPasswordChanged) {
          onSelfPasswordChanged();
        }
      } else {
        const msg = res.message || 'Password akun berhasil diperbarui.';
        setSuccessMessage(msg);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        if (showToast) {
          showToast(msg);
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Gagal mengganti password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputType = showPasswords ? 'text' : 'password';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-[#FDFBF7] rounded-3xl p-6 md:p-7 max-w-md w-full shadow-2xl border border-[#E9DDCD] relative">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Tutup modal ganti password"
          className="absolute top-5 right-5 w-8 h-8 flex items-center justify-center rounded-full text-[#8C7A6B] hover:bg-[#EFE7DC] hover:text-[#4A3728] transition font-bold disabled:opacity-50"
        >
          ✕
        </button>

        <div className="border-b border-[#E9DDCD] pb-4 mb-5">
          <span className="inline-block px-3 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold uppercase tracking-wider mb-2">
            Keamanan Akun
          </span>
          <h3 className="text-2xl font-bold font-serif-custom text-[#4A3728]">
            Ganti Password
          </h3>
          <p className="text-xs text-[#6E5D4F] mt-1">
            Wajib masukkan password akun <strong>{user.username}</strong> saat ini untuk verifikasi.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Pilih Akun Target */}
          <div>
            <label className="block text-sm font-semibold text-[#4A3728] mb-1.5">
              Akun yang Diubah
            </label>
            <select
              value={targetUserId}
              onChange={(e) => {
                setTargetUserId(e.target.value);
                setErrorMessage('');
                setSuccessMessage('');
              }}
              disabled={isLoadingUsers || isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8C5B2] bg-white text-sm text-[#4A3728] focus:outline-none focus:border-[#765640] disabled:opacity-60"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={String(acc.id)}>
                  {acc.username} — {acc.role.toUpperCase()}
                  {acc.id === user.id ? ' (Akun Saya)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Password Saat Ini (Konfirmasi Identitas) */}
          <div>
            <label className="block text-sm font-semibold text-[#4A3728] mb-1.5">
              {isSelfTarget
                ? 'Password Lama Anda'
                : `Password Akun ${user.username} Saat Ini (Verifikasi)`}
            </label>
            <input
              type={inputType}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan password saat ini"
              autoComplete="current-password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8C5B2] bg-white text-sm text-[#4A3728] focus:outline-none focus:border-[#765640]"
            />
          </div>

          {/* Password Baru */}
          <div>
            <label className="block text-sm font-semibold text-[#4A3728] mb-1.5">
              Password Baru
            </label>
            <input
              type={inputType}
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8C5B2] bg-white text-sm text-[#4A3728] focus:outline-none focus:border-[#765640]"
            />
          </div>

          {/* Konfirmasi Password Baru */}
          <div>
            <label className="block text-sm font-semibold text-[#4A3728] mb-1.5">
              Konfirmasi Password Baru
            </label>
            <input
              type={inputType}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang password baru"
              autoComplete="new-password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8C5B2] bg-white text-sm text-[#4A3728] focus:outline-none focus:border-[#765640]"
            />
          </div>

          {/* Tampilkan Password */}
          <label className="inline-flex items-center gap-2 text-xs text-[#6E5D4F] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
              className="rounded border-[#D8C5B2] accent-[#765640]"
            />
            Tampilkan password
          </label>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
              {successMessage}
            </div>
          )}

          {isSelfTarget && (
            <p className="text-[11px] text-[#8C7A6B]">
              Setelah mengganti password akun Anda sendiri, sesi akan keluar otomatis agar Anda dapat login ulang dengan password baru.
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl bg-[#EFE7DC] hover:bg-[#E2D5C3] text-[#4A3728] text-sm font-medium transition disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isLoadingUsers}
              className="px-5 py-2.5 rounded-xl bg-[#765640] hover:bg-[#60432F] text-white text-sm font-bold transition disabled:opacity-50"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
