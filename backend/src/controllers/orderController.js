const pool = require('../config/db');

// Helper generator nomor pesanan unik (Format: KRK-YYMMDD-XXXX)
const generateOrderNumber = () => {
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomStr = Math.floor(1000 + Math.random() * 9000);
  return `KRK-${dateStr}-${randomStr}`;
};

// 1. Membuat Pesanan Baru dengan SQL Transaction (BEGIN, COMMIT, ROLLBACK)
const createOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    const { table_number, customer_name, payment_method, payment_proof, items } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Keranjang pesanan tidak boleh kosong' });
    }

    await client.query('BEGIN');

    // Hitung total tagihan dari seluruh item
    const total_amount = items.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);
    const order_number = generateOrderNumber();
    const initialStatus = payment_method === 'cash' ? 'PENDING' : (payment_proof ? 'PAID' : 'PENDING');

    // Insert data ke tabel orders
    const orderQuery = `
      INSERT INTO orders (order_number, table_number, customer_name, total_amount, payment_method, payment_proof, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING *
    `;
    const orderValues = [
      order_number, 
      table_number || 'Takeaway', 
      customer_name || 'Pelanggan', 
      total_amount, 
      payment_method, 
      payment_proof || null, 
      initialStatus
    ];
    const orderResult = await client.query(orderQuery, orderValues);
    const newOrder = orderResult.rows[0];

    // Insert detail item ke tabel order_items
    for (const item of items) {
      const itemQuery = `
        INSERT INTO order_items (order_id, menu_id, quantity, price, subtotal)
        VALUES ($1, $2, $3, $4, $5)
      `;
      const subtotal = Number(item.price) * Number(item.quantity);
      await client.query(itemQuery, [newOrder.id, item.menu_id || item.id, item.quantity, item.price, subtotal]);
    }

    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat',
      data: {
        ...newOrder,
        items
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error createOrder:', error);
    return res.status(500).json({ success: false, message: 'Gagal memproses pesanan', error: error.message });
  } finally {
    client.release();
  }
};

// 2. Ambil Seluruh Daftar Pesanan / Antrean (Untuk Kasir)
const getOrders = async (req, res) => {
  try {
    const ordersQuery = `
      SELECT o.*, 
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'menu_id', oi.menu_id,
              'name', m.name,
              'quantity', oi.quantity,
              'price', oi.price,
              'subtotal', oi.subtotal
            )
          ) FILTER (WHERE oi.id IS NOT NULL), '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN menus m ON oi.menu_id = m.id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `;
    const result = await pool.query(ordersQuery);
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error getOrders:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data antrean pesanan' });
  }
};

// 3. Update Status Pesanan (PENDING -> PAID -> COMPLETED / CANCELLED)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['PENDING', 'PAID', 'COMPLETED', 'CANCELLED'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Status pesanan tidak valid' });
    }

    const query = `
      UPDATE orders 
      SET status = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `;
    const result = await pool.query(query, [status, id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    return res.status(200).json({
      success: true,
      message: `Status pesanan berhasil diperbarui menjadi ${status}`,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updateOrderStatus:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui status pesanan' });
  }
};

// 4. Upload Bukti Pembayaran Pesanan
const uploadPaymentProof = async (req, res) => {
  try {
    const { id } = req.params;
    const { payment_proof } = req.body;

    if (!payment_proof) {
      return res.status(400).json({ success: false, message: 'Bukti pembayaran wajib diunggah' });
    }

    const query = `
      UPDATE orders 
      SET payment_proof = $1, status = 'PAID', updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `;
    const result = await pool.query(query, [payment_proof, id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    return res.status(200).json({
      success: true,
      message: 'Bukti pembayaran berhasil diunggah',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error uploadPaymentProof:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengunggah bukti pembayaran' });
  }
};

// 5. Ambil Detail Pesanan Berdasarkan ID / Nomor Pesanan
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = `
      SELECT o.*, 
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'menu_id', oi.menu_id,
              'name', m.name,
              'quantity', oi.quantity,
              'price', oi.price,
              'subtotal', oi.subtotal
            )
          ) FILTER (WHERE oi.id IS NOT NULL), '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN menus m ON oi.menu_id = m.id
      WHERE o.id = $1 OR o.order_number = $1
      GROUP BY o.id
    `;
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    return res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error getOrderById:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil detail pesanan' });
  }
};

module.exports = {
  createOrder,
  getOrders,
  updateOrderStatus,
  uploadPaymentProof,
  getOrderById
};