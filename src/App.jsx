import { useState, useEffect, useCallback } from 'react';
import './index.css';

// Assets
import logoImage from './assets/LogoKopiRuangKita.jpeg';
import igIcon from './assets/ig.jpg';
import ttIcon from './assets/tt.png';
import fbIcon from './assets/fb.png';

// Data & Components
import { menuData } from './data/menuData';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import AboutSection from './components/AboutSection';
import MenuSection from './components/MenuSection';
import CartSection from './components/CartSection';
import PromoSection from './components/PromoSection';
import Footer from './components/Footer';
import SalesReportModal from './components/SalesReportModal';
import Contact from './components/Contact';

// Modals
import LoginModal from './components/LoginModal';
import PromoModal from './components/PromoModal';
import OrderModal from './components/OrderModal';
import ReceiptModal from './components/ReceiptModal';
import OrderQueueModal from './components/OrderQueueModal';
import DashboardModal from './components/DashboardModal';
import ManageMenuModal from './components/ManageMenuModal';
import MessagesModal from './components/MessagesModal';
import ChangePasswordModal from './components/ChangePasswordModal';

// Backend API Service
import { api } from './services/api';

// Promo engine (dipakai bersama dengan backend)
import { calculateOrder, getActivePromos } from './utils/promo';

const normalizeMenuItem = (item) => ({
  ...item,
  price: Number(item.price) || 0,
  description: item.description || '',
  is_available:
    item.is_available !== undefined
      ? Boolean(item.is_available)
      : true,
});

function App() {
  // State menu dari database Supabase
  const [menus, setMenus] = useState(() =>
    menuData.map(normalizeMenuItem)
  );

  const [isMenuLoading, setIsMenuLoading] = useState(true);

  // State keranjang dan filter
  const [cart, setCart] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // State modal dan navigasi
  const [showModal, setShowModal] = useState(false);
  const [selectedPromo, setSelectedPromo] = useState(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // State autentikasi staf
  const [loginError, setLoginError] = useState('');
  const [isLoginLoading, setIsLoginLoading] = useState(false);

  const [staffUser, setStaffUser] = useState(() => {
    const saved = localStorage.getItem('krk_user');

    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [isManageMenuOpen, setIsManageMenuOpen] = useState(false);
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // State pesanan
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('qris');
  const [paymentProof, setPaymentProof] = useState(null);

  const [receiptData, setReceiptData] = useState(null);
  const [orderError, setOrderError] = useState('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isOrderQueueOpen, setIsOrderQueueOpen] = useState(false);

  // State konfirmasi pesanan
  const [isOrderConfirmationOpen, setIsOrderConfirmationOpen] =
    useState(false);

  // State form kontak
  const [contactForm, setContactForm] = useState({
    nama: '',
    noHp: '',
    pesan: '',
  });

  const [contactError, setContactError] = useState('');
  const [contactSuccess, setContactSuccess] = useState('');

  // Toast notification
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Mengambil menu dari backend
  const fetchMenus = useCallback(async () => {
    setIsMenuLoading(true);

    try {
      const data = await api.getMenus();

      if (Array.isArray(data)) {
        setMenus(data.map(normalizeMenuItem));
      }
    } catch (err) {
      console.warn(
        '[MENU NOTICE] Gagal memuat menu dari backend:',
        err.message
      );

      setMenus(menuData.map(normalizeMenuItem));
    } finally {
      setIsMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMenus();
  }, [fetchMenus]);

  // Status promo aktif (WIB), dicek ulang tiap 30 detik agar harga
  // otomatis berubah saat promo dimulai / berakhir
  const [promoClock, setPromoClock] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setPromoClock(new Date()), 30 * 1000);
    return () => clearInterval(timer);
  }, []);

  const activePromos = getActivePromos(promoClock);

  // Membuka modal pemesanan
  const openOrderModal = () => {
    setOrderError('');
    setIsOrderModalOpen(true);
  };

  // Menutup modal pemesanan
  const closeOrderModal = () => {
    if (isSubmittingOrder) return;

    setIsOrderModalOpen(false);
    setIsOrderConfirmationOpen(false);
    setOrderError('');
  };

  // Update jumlah keranjang
  const updateCart = (itemId, change) => {
    const targetMenu = menus.find(
      (item) => item.id === itemId
    );

    if (
      change > 0 &&
      targetMenu &&
      targetMenu.is_available === false
    ) {
      showToast(`${targetMenu.name} sedang habis.`);
      return;
    }

    setCart((prev) => {
      const newCount = (prev[itemId] || 0) + change;

      const updatedCart = { ...prev };

      if (newCount <= 0) {
        delete updatedCart[itemId];
      } else {
        updatedCart[itemId] = newCount;
      }

      return updatedCart;
    });
  };

  // Filter menu
  const filteredMenu = menus.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description || '')
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

    const matchesCategory =
      activeCategory === 'All' ||
      item.category === activeCategory;

    return matchesSearch && matchesCategory;
  });

  // Login staf
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');

    if (!username || !password) {
      setLoginError('Username dan Password wajib diisi!');
      return;
    }

    setIsLoginLoading(true);

    try {
      const res = await api.login(username, password);

      if (res.token) {
        localStorage.setItem('krk_token', res.token);
      }

      const userData = res.user || {
        username,
        full_name: username,
        role: 'staff',
      };

      localStorage.setItem(
        'krk_user',
        JSON.stringify(userData)
      );

      setStaffUser(userData);
      setUsername('');
      setPassword('');
      setIsLoginOpen(false);
      setIsDashboardOpen(true);
    } catch (err) {
      console.warn('Login API Notice:', err.message);

      setLoginError(
        err.message || 'Username atau password salah.'
      );
    } finally {
      setIsLoginLoading(false);
    }
  };

  // Logout staf
  const handleLogout = () => {
    localStorage.removeItem('krk_token');
    localStorage.removeItem('krk_user');

    setStaffUser(null);
    setIsDashboardOpen(false);
    setIsOrderQueueOpen(false);
    setIsManageMenuOpen(false);
    setIsMessagesOpen(false);
    setIsReportOpen(false);
    setIsChangePasswordOpen(false);
  };

  // Promo
  const openPromoModal = (promo) => {
    setSelectedPromo(promo);
    setShowModal(true);
  };

  // Data keranjang (harga normal dari database)
  const selectedMenus = menus
    .filter((item) => cart[item.id] > 0)
    .map((item) => ({
      ...item,
      quantity: cart[item.id],
    }));

  // Perhitungan harga dengan promo yang sedang aktif
  const orderPricing = calculateOrder(selectedMenus, promoClock);
  const cartItems = orderPricing.lines;
  const discountTotal = orderPricing.discountTotal;
  const appliedPromos = orderPricing.appliedPromos;

  const subtotalPrice = orderPricing.subtotal;

  const taxPrice = Math.round(subtotalPrice * 0.1);
  const grandTotalPrice = subtotalPrice + taxPrice;

  // =====================================================
  // TAHAP 1: VALIDASI DAN TAMPILKAN KONFIRMASI
  // Bisa dipanggil melalui form onSubmit maupun tombol onClick
  // =====================================================

  const handleProcessOrder = (e) => {
    // Mencegah error ketika fungsi dipanggil langsung dari tombol
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }

    if (isSubmittingOrder) return;

    setOrderError('');

    if (cartItems.length === 0) {
      setOrderError('Pilih minimal satu menu untuk dipesan.');
      return;
    }

    if (!customerName.trim() || !tableNumber.trim()) {
      setOrderError('Nama dan nomor meja wajib diisi.');
      return;
    }

    if (!phoneNumber.trim()) {
      setOrderError('Nomor WhatsApp wajib diisi.');
      return;
    }

    if (
      paymentMethod !== 'cash' &&
      !paymentProof
    ) {
      setOrderError(
        'Silakan unggah bukti pembayaran terlebih dahulu.'
      );
      return;
    }

    // Tampilkan popup konfirmasi
    setIsOrderConfirmationOpen(true);
  };

  // =====================================================
  // TAHAP 2: KONFIRMASI DAN SIMPAN PESANAN KE DATABASE
  // =====================================================

  const confirmOrder = async () => {
    if (isSubmittingOrder) return;

    setOrderError('');
    setIsSubmittingOrder(true);

    try {
      const response = await api.createOrder({
        customerName,
        tableNumber,
        phoneNumber,
        paymentMethod: paymentMethod.toUpperCase(),

        paymentProof:
          paymentMethod === 'cash'
            ? null
            : paymentProof,

        items: selectedMenus.map((item) => ({
          id: item.id,
          quantity: item.quantity,
        })),
      });

      const savedOrder =
        response?.order || response?.data;

      if (
        !response?.success ||
        !savedOrder ||
        !Array.isArray(savedOrder.items)
      ) {
        throw new Error(
          'Server tidak mengembalikan data pesanan yang valid.'
        );
      }

      // Data struk (disesuaikan dengan format props ReceiptModal)
      setReceiptData({
        ...savedOrder,
        id: savedOrder.id,
        order_code: savedOrder.order_code,
        created_at: savedOrder.created_at || new Date().toISOString(),
        customer_name: savedOrder.customer_name,
        table_number: savedOrder.table_number,
        phone_number: savedOrder.phone_number,
        payment_method: savedOrder.payment_method,
        status: savedOrder.status || 'PENDING',
        items: savedOrder.items.map((item) => ({
          id: item.id,
          name: item.name || item.menu_name,
          menu_name: item.menu_name || item.name,
          quantity: Number(item.quantity),
          price: Number(item.price),
          subtotal: Number(item.subtotal),
        })),
        subtotal: Number(savedOrder.subtotal),
        tax: Number(savedOrder.tax),
        total: Number(savedOrder.total),
      });

      // Tutup modal setelah berhasil
      setIsOrderConfirmationOpen(false);
      setIsOrderModalOpen(false);

      // Kosongkan keranjang dan data pelanggan
      setCart({});
      setCustomerName('');
      setTableNumber('');
      setPhoneNumber('');
      setPaymentProof(null);
      setPaymentMethod('qris');

      setOrderError('');
    } catch (apiError) {
      console.error(
        '[ORDER ERROR]',
        apiError
      );

      setOrderError(
        apiError.message ||
          'Pesanan gagal disimpan. Silakan coba lagi.'
      );

      // Popup konfirmasi tetap terbuka jika gagal
      setIsOrderConfirmationOpen(true);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // Kontak
  const handleContactChange = (e) => {
    const { name, value } = e.target;

    setContactForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setContactError('');
    setContactSuccess('');
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();

    if (
      !contactForm.nama.trim() ||
      !contactForm.noHp.trim() ||
      !contactForm.pesan.trim()
    ) {
      setContactError('Semua kolom wajib diisi!');
      setContactSuccess('');
      return;
    }

    try {
      await api.sendContactMessage(contactForm);

      setContactSuccess(
        `Terima kasih ${contactForm.nama}, pesan Anda telah berhasil dikirim ke sistem!`
      );

      setContactError('');
      setContactForm({
        nama: '',
        noHp: '',
        pesan: '',
      });
    } catch (err) {
      console.error(
        '[CONTACT ERROR]',
        err.message
      );

      setContactError(
        err.message || 'Gagal mengirim pesan. Silakan coba lagi.'
      );
      setContactSuccess('');
    }
  };

  return (
    <div className="bg-white text-gray-700 min-h-screen flex flex-col">

      {/* Navbar */}
      <Navbar
        setIsLoginOpen={setIsLoginOpen}
        setIsOrderModalOpen={openOrderModal}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        staffUser={staffUser}
        setIsDashboardOpen={setIsDashboardOpen}
        handleLogout={handleLogout}
      />

      {/* Modal Pemesanan */}
      <OrderModal
        isOpen={isOrderModalOpen}
        onClose={closeOrderModal}

        menuData={menus}
        cart={cart}
        updateCart={updateCart}

        customerName={customerName}
        setCustomerName={setCustomerName}

        tableNumber={tableNumber}
        setTableNumber={setTableNumber}

        phoneNumber={phoneNumber}
        setPhoneNumber={setPhoneNumber}

        paymentProof={paymentProof}
        setPaymentProof={setPaymentProof}

        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}

        handleProcessOrder={handleProcessOrder}

        cartItems={cartItems}
        subtotalPrice={subtotalPrice}
        taxPrice={taxPrice}
        grandTotalPrice={grandTotalPrice}
        discountTotal={discountTotal}
        appliedPromos={appliedPromos}
        activePromos={activePromos}

        errorMessage={orderError}
        isSubmitting={isSubmittingOrder}

        isConfirmationOpen={isOrderConfirmationOpen}
        onCancelConfirmation={() => {
          if (isSubmittingOrder) return;

          setIsOrderConfirmationOpen(false);
          setOrderError('');
        }}
        onConfirmOrder={confirmOrder}
      />

      {/* Modal Struk Pelanggan */}
      <ReceiptModal
        isOpen={Boolean(receiptData)}
        order={receiptData}
        onClose={() => setReceiptData(null)}
      />

      {/* Modal Login */}
      <LoginModal
        isLoginOpen={isLoginOpen}
        setIsLoginOpen={(val) => {
          setIsLoginOpen(val);
          setLoginError('');
        }}
        username={username}
        setUsername={setUsername}
        password={password}
        setPassword={setPassword}
        handleLoginSubmit={handleLoginSubmit}
        loginError={loginError}
        isLoading={isLoginLoading}
      />

      {/* Dashboard Staf */}
      <DashboardModal
        isOpen={isDashboardOpen}
        onClose={() => setIsDashboardOpen(false)}
        user={staffUser}
        onLogout={handleLogout}
        onOpenOrderQueue={() => setIsOrderQueueOpen(true)}
        onOpenManageMenu={() => {
          setIsDashboardOpen(false);
          setIsManageMenuOpen(true);
        }}
        onOpenMessages={() => {
          setIsDashboardOpen(false);
          setIsMessagesOpen(true);
        }}
        onOpenReport={() => {
          setIsDashboardOpen(false);
          setIsReportOpen(true);
        }}
        onOpenChangePassword={() => {
          setIsDashboardOpen(false);
          setIsChangePasswordOpen(true);
        }}
      />

      {/* Ganti Password Akun (Owner & Admin) */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        user={staffUser}
        onSelfPasswordChanged={() => {
          handleLogout();
          setIsLoginOpen(true);
        }}
        showToast={showToast}
      />

      {/* Kelola Menu */}
      <ManageMenuModal
        isOpen={isManageMenuOpen}
        onClose={() => setIsManageMenuOpen(false)}
        menus={menus}
        onMenusUpdated={fetchMenus}
        showToast={showToast}
      />

      {/* Pesan Masuk Pelanggan */}
      <MessagesModal
        isOpen={isMessagesOpen}
        onClose={() => setIsMessagesOpen(false)}
        user={staffUser}
        showToast={showToast}
      />

      {/* Antrean Pesanan */}
      {isOrderQueueOpen && (
        <OrderQueueModal
          isOpen={isOrderQueueOpen}
          onClose={() => setIsOrderQueueOpen(false)}
        />
      )}

      {/* Laporan Omset Penjualan */}
      <SalesReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
      />

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#4A3728] text-[#FDFBF7] px-5 py-3 rounded-2xl shadow-xl border border-[#765640] text-sm font-medium flex items-center gap-2.5">
          <span>☕</span>
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="flex-grow">

        {/* Promo */}
        <PromoModal
          showModal={showModal}
          selectedPromo={selectedPromo}
          setShowModal={setShowModal}
        />

        {/* Hero */}
        <Hero
          logoImage={logoImage}
          setIsOrderModalOpen={openOrderModal}
        />

        {/* Tentang */}
        <AboutSection />

        {/* Katalog Menu */}
        <MenuSection
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          filteredMenu={filteredMenu}
          isLoading={isMenuLoading}
          activePromos={activePromos}
          updateCart={updateCart}
          cart={cart}
        />

        {/* Keranjang */}
        <CartSection
          cartItems={cartItems}
          subtotalPrice={subtotalPrice}
          taxPrice={taxPrice}
          grandTotalPrice={grandTotalPrice}
          discountTotal={discountTotal}
          appliedPromos={appliedPromos}
          setIsOrderModalOpen={openOrderModal}
        />

        {/* Promo Section */}
        <PromoSection
          openPromoModal={openPromoModal}
          activePromos={activePromos}
        />

        {/* Kontak Section */}
        <Contact
          contactError={contactError}
          contactSuccess={contactSuccess}
          contactForm={contactForm}
          handleContactChange={handleContactChange}
          handleContactSubmit={handleContactSubmit}
        />

      </main>

      {/* Footer */}
      <Footer
        igIcon={igIcon}
        ttIcon={ttIcon}
        fbIcon={fbIcon}
      />

    </div>
  );
}

export default App;