import { pool } from '../config/db.js';
import { calculateOrder } from '../utils/promoEngine.js';

// Membuat kode pesanan unik dengan reset harian (Format: KRK-YYMMDD-001)
const generateOrderCode = async (client) => {
  const nowWIB = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })
  );
  const yy = String(nowWIB.getFullYear()).slice(-2);
  const mm = String(nowWIB.getMonth() + 1).padStart(2, '0');
  const dd = String(nowWIB.getDate()).padStart(2, '0');
  const dateStr = `${yy}${mm}${dd}`;

  const result = await client.query(
    `SELECT order_code
     FROM orders
     WHERE order_code ~ $1
     ORDER BY order_code DESC
     LIMIT 1`,
    [`^KRK-${dateStr}-[0-9]{3}$`]
  );

  let nextNumber = 1;
  if (result.rows.length > 0) {
    const lastCode = result.rows[0].order_code;
    const lastSeq = Number(lastCode.split('-')[2]);
    if (!Number.isNaN(lastSeq)) {
      nextNumber = lastSeq + 1;
    }
  }

  return `KRK-${dateStr}-${String(nextNumber).padStart(3, '0')}`;
};

// Membuat pesanan baru
export const createOrder = async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();

    // Menerima camelCase maupun snake_case
    const customerName = req.body.customerName || req.body.customer_name;
    const tableNumber = req.body.tableNumber || req.body.table_number;
    const phoneNumber = req.body.phoneNumber || req.body.phone_number;
    const paymentMethod = (
      req.body.paymentMethod || req.body.payment_method || ''
    ).toUpperCase();
    const paymentProof = req.body.paymentProof || req.body.payment_proof || null;
    const items = req.body.items;

    if (!customerName || !tableNumber || !phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'Nama, nomor meja, dan nomor HP wajib diisi'
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Keranjang pesanan tidak boleh kosong'
      });
    }

    if (!['QRIS', 'TRANSFER', 'CASH'].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Metode pembayaran tidak valid'
      });
    }

    if (paymentMethod !== 'CASH' && !paymentProof) {
      return res.status(400).json({
        success: false,
        message: 'Bukti pembayaran wajib diunggah'
      });
    }

    await client.query('BEGIN');
    transactionStarted = true;

    // Gabungkan menu yang sama agar jumlahnya dihitung sekali
    const quantityByMenuId = new Map();

    for (const item of items) {
      const menuId = Number(item.menu_id || item.menuId || item.id);
      const quantity = Number(item.quantity);

      if (!Number.isInteger(menuId) || menuId <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
        throw new Error('Data menu atau jumlah pesanan tidak valid');
      }

      quantityByMenuId.set(menuId, (quantityByMenuId.get(menuId) || 0) + quantity);
    }

    // Ambil harga normal, nama, dan kategori menu langsung dari database
    const pricedItems = [];

    for (const [menuId, quantity] of quantityByMenuId) {
      const menuResult = await client.query(
        `SELECT id, name, category, price, is_available
         FROM menus
         WHERE id = $1
         FOR UPDATE`,
        [menuId]
      );

      if (menuResult.rows.length === 0) {
        throw new Error(`Menu dengan ID ${menuId} tidak ditemukan`);
      }

      const menu = menuResult.rows[0];

      if (!menu.is_available) {
        throw new Error(`Menu ${menu.name} sedang tidak tersedia`);
      }

      pricedItems.push({
        id: menu.id,
        name: menu.name,
        category: menu.category,
        price: Number(menu.price),
        quantity
      });
    }

    // Terapkan promo yang aktif berdasarkan jam server (WIB)
    const pricing = calculateOrder(pricedItems, new Date());

    const orderItems = pricing.lines.map((line) => ({
      menu_id: line.menu_id,
      menu_name: line.name,
      price: line.price,
      quantity: line.quantity,
      subtotal: line.subtotal
    }));

    const subtotal = pricing.subtotal;

    // Pajak 10% (disamakan dengan tampilan frontend & struk)
    const tax = Math.round(subtotal * 0.1);
    const total = subtotal + tax;
    const orderCode = await generateOrderCode(client);

    // Bukti transfer belum berarti pembayaran sudah diverifikasi
    const status = 'PENDING';

    const orderResult = await client.query(
      `INSERT INTO orders (
        order_code,
        customer_name,
        table_number,
        phone_number,
        payment_method,
        payment_proof,
        subtotal,
        tax,
        total,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        orderCode,
        customerName,
        tableNumber,
        phoneNumber,
        paymentMethod,
        paymentProof,
        subtotal,
        tax,
        total,
        status
      ]
    );

    const newOrder = orderResult.rows[0];

    // Simpan detail setiap menu
    for (const item of orderItems) {
      await client.query(
        `INSERT INTO order_items (
          order_id,
          menu_id,
          menu_name,
          quantity,
          price,
          subtotal
        )
        VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          newOrder.id,
          item.menu_id,
          item.menu_name,
          item.quantity,
          item.price,
          item.subtotal
        ]
      );
    }

    await client.query('COMMIT');
    transactionStarted = false;

    const orderData = {
      ...newOrder,
      items: orderItems,
      gross_subtotal: pricing.grossSubtotal,
      discount_total: pricing.discountTotal,
      applied_promos: pricing.appliedPromos
    };

    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat',
      data: orderData,
      order: orderData
    });

  } catch (error) {
    if (client && transactionStarted) {
      await client.query('ROLLBACK').catch(() => {});
    }

    console.error('Error createOrder:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal memproses pesanan',
      error: error.message
    });

  } finally {
    if (client) client.release();
  }
};


// Mengambil semua pesanan
export const getOrders = async (req, res) => {
  try {
    const query = `
      SELECT
        o.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'menu_id', oi.menu_id,
              'name', oi.menu_name,
              'quantity', oi.quantity,
              'price', oi.price,
              'subtotal', oi.subtotal
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `;

    const result = await pool.query(query);

    return res.status(200).json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Error getOrders:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data antrean pesanan'
    });
  }
};


// Mengubah status pesanan
export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const status = (req.body.status || '').toUpperCase();

    const validStatuses = [
      'PENDING',
      'PAID',
      'PROCESSING',
      'COMPLETED',
      'CANCELLED'
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status pesanan tidak valid'
      });
    }

    const result = await pool.query(
      `UPDATE orders
       SET status = $1, updated_at = NOW()
       WHERE id::TEXT = $2
       RETURNING *`,
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    return res.status(200).json({
      success: true,
      message: `Status pesanan berhasil diperbarui menjadi ${status}`,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error updateOrderStatus:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status pesanan'
    });
  }
};


// Mengunggah bukti pembayaran
export const uploadPaymentProof = async (req, res) => {
  try {
    const { id } = req.params;
    const { payment_proof } = req.body;

    if (!payment_proof) {
      return res.status(400).json({
        success: false,
        message: 'Bukti pembayaran wajib diunggah'
      });
    }

    const result = await pool.query(
      `UPDATE orders
       SET payment_proof = $1, updated_at = NOW()
       WHERE id::TEXT = $2
       RETURNING *`,
      [payment_proof, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Bukti pembayaran berhasil diunggah dan menunggu verifikasi',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error uploadPaymentProof:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengunggah bukti pembayaran'
    });
  }
};


// Mengambil detail pesanan berdasarkan ID atau kode pesanan
export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT
        o.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'menu_id', oi.menu_id,
              'name', oi.menu_name,
              'quantity', oi.quantity,
              'price', oi.price,
              'subtotal', oi.subtotal
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.id::TEXT = $1 OR o.order_code = $1
      GROUP BY o.id
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan'
      });
    }

    return res.status(200).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error getOrderById:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail pesanan'
    });
  }
};