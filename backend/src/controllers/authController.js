import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

export const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username dan password wajib diisi.'
      });
    }

    // Validasi keamanan panjang password minimal 6 karakter
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password harus terdiri dari minimal 6 karakter.'
      });
    }

    const userResult = await query(
      'SELECT id, username, password, full_name, role FROM users WHERE username = $1',
      [username.trim()]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah.'
      });
    }

    const user = userResult.rows[0];

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah.'
      });
    }

    // Menyusun payload berisi identitas dan hak akses (role) pengguna.
    const tokenPayload = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role
    };

    // Menandatangani payload menggunakan JWT_SECRET dan menetapkan masa berlaku token (expiresIn) agar sesi aman.
    const token = jwt.sign(
      tokenPayload,
      process.env.JWT_SECRET || 'super_secret_jwt_key_default',
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      success: true,
      message: `Login berhasil! Selamat datang, ${user.full_name}.`,
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const userResult = await query(
      'SELECT id, username, full_name, role, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.'
      });
    }

    res.json({
      success: true,
      user: userResult.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

export const register = async (req, res, next) => {
  try {
    const { username, password, full_name, role = 'staff' } = req.body;

    if (!username || !password || !full_name) {
      return res.status(400).json({
        success: false,
        message: 'Username, password, dan nama lengkap wajib diisi.'
      });
    }

    // Validasi keamanan panjang password minimal 6 karakter saat pendaftaran
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password harus terdiri dari minimal 6 karakter.'
      });
    }

    const validRoles = ['owner', 'admin', 'staff'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Role tidak valid. Pilihan role: ${validRoles.join(', ')}`
      });
    }

    const existingUser = await query('SELECT id FROM users WHERE username = $1', [username.trim()]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Username '${username}' sudah terdaftar.`
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await query(
      `INSERT INTO users (username, password, full_name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, full_name, role, created_at`,
      [username.trim(), hashedPassword, full_name.trim(), role]
    );

    res.status(201).json({
      success: true,
      message: 'User baru berhasil didaftarkan.',
      user: newUser.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

// Daftar akun yang boleh dikelola sandinya oleh owner / admin
export const getManageableUsers = async (req, res, next) => {
  try {
    const actorRole = (req.user.role || '').toLowerCase();
    let result;

    if (actorRole === 'owner') {
      result = await query(
        `SELECT id, username, full_name, role
         FROM users
         WHERE id = $1 OR role IN ('admin', 'staff')
         ORDER BY CASE role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 ELSE 3 END, id ASC`,
        [req.user.id]
      );
    } else if (actorRole === 'admin') {
      result = await query(
        `SELECT id, username, full_name, role
         FROM users
         WHERE id = $1 OR role = 'staff'
         ORDER BY CASE WHEN id = $1 THEN 1 ELSE 2 END, id ASC`,
        [req.user.id]
      );
    } else {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak.'
      });
    }

    res.json({
      success: true,
      users: result.rows
    });
  } catch (error) {
    next(error);
  }
};

// Ganti password akun (khusus owner & admin, wajib verifikasi password login saat ini)
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, targetUserId } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password saat ini dan password baru wajib diisi.'
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password baru harus terdiri dari minimal 6 karakter.'
      });
    }

    // 1. Verifikasi akun & password milik user yang sedang login (owner / admin)
    const actorRes = await query(
      'SELECT id, username, password, full_name, role FROM users WHERE id = $1',
      [req.user.id]
    );

    if (actorRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun Anda tidak ditemukan.'
      });
    }

    const actor = actorRes.rows[0];
    const isCurrentValid = await bcrypt.compare(String(currentPassword), actor.password);

    if (!isCurrentValid) {
      return res.status(400).json({
        success: false,
        message: `Password akun ${actor.username} yang Anda masukkan salah.`
      });
    }

    // 2. Tentukan akun target (default: akun sendiri)
    const resolvedTargetId =
      targetUserId !== undefined && targetUserId !== null && targetUserId !== ''
        ? Number(targetUserId)
        : actor.id;

    if (!Number.isInteger(resolvedTargetId) || resolvedTargetId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Akun target tidak valid.'
      });
    }

    const targetRes = await query(
      'SELECT id, username, full_name, role FROM users WHERE id = $1',
      [resolvedTargetId]
    );

    if (targetRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun target tidak ditemukan.'
      });
    }

    const target = targetRes.rows[0];
    const selfChanged = target.id === actor.id;
    const actorRole = (actor.role || '').toLowerCase();
    const targetRole = (target.role || '').toLowerCase();

    // 3. Validasi hak akses berdasarkan role (Opsi B)
    const isAllowed =
      (actorRole === 'owner' && (selfChanged || targetRole === 'admin' || targetRole === 'staff')) ||
      (actorRole === 'admin' && (selfChanged || targetRole === 'staff'));

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: `Peran '${actorRole}' tidak memiliki izin untuk mengubah password akun '${target.username}'.`
      });
    }

    // 4. Jika mengganti password sendiri, tidak boleh sama dengan password lama
    if (selfChanged && String(currentPassword) === String(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password baru tidak boleh sama dengan password lama.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(String(newPassword), salt);

    await query(
      'UPDATE users SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [hashedPassword, target.id]
    );

    res.json({
      success: true,
      selfChanged,
      message: selfChanged
        ? 'Password Anda berhasil diperbarui. Silakan login ulang dengan password baru.'
        : `Password akun '${target.username}' berhasil diperbarui.`,
      targetUser: target
    });
  } catch (error) {
    next(error);
  }
};