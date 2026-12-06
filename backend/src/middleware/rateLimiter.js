/**
 * Rate limiter ringan berbasis IP (tanpa dependency eksternal) untuk mencegah
 * brute-force login serta spam pesanan dan pesan kontak.
 */

const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  maxRequests = 20,
  message = 'Terlalu banyak permintaan. Silakan coba lagi beberapa menit lagi.',
} = {}) => {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = getClientIp(req);

    // Bersihkan entri kedaluwarsa secara berkala agar memori tetap ringan
    if (hits.size > 500) {
      for (const [k, record] of hits.entries()) {
        if (record.resetAt <= now) {
          hits.delete(k);
        }
      }
    }

    const existing = hits.get(key);

    if (!existing || existing.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message,
      });
    }

    existing.count += 1;
    return next();
  };
};

// Maks 10 percobaan login per 15 menit per IP
export const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba lagi.',
});

// Maks 20 pesanan per 10 menit per IP
export const orderLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 20,
  message: 'Terlalu banyak permintaan pesanan dalam waktu singkat. Mohon tunggu sebentar.',
});

// Maks 5 pesan kontak per 10 menit per IP
export const contactLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 5,
  message: 'Terlalu banyak pesan dikirim dalam waktu singkat. Mohon coba lagi nanti.',
});
