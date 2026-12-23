const crypto = require('crypto');
const store = require('../config/db');

const ROLE_ACCESS = {
  ADMIN: ['MMBE', 'MM01', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  WAREHOUSE: ['MMBE', 'MM01', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  SALES_SUPERVISOR: ['MMBE', 'MM01', 'MIGO', 'LT01', 'MB51', 'MC.9'],
  PRODUCTION: ['MMBE', 'LT01', 'MB51', 'MC.9'],
  PROCUREMENT: [],
};

function login(req, res) {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username atau password salah' });
    }

    const state = store.getState();
    const user = state.users.find((u) => String(u.username || '').toLowerCase() === username);

    if (!user || user.password !== password) {
      return res.status(401).json({ error: 'Username atau password salah' });
    }

    const tokenPayload = `${user.id}:${user.username}:${user.role}:${Date.now()}:${crypto.randomBytes(12).toString('hex')}`;
    const token = Buffer.from(tokenPayload).toString('base64url');

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        allowed_tcodes: ROLE_ACCESS[user.role] || ['MMBE'],
      },
    });
  } catch (err) {
    console.error('[Auth Login Error]', err);
    res.status(500).json({ error: 'Gagal memproses login.' });
  }
}

module.exports = { login, ROLE_ACCESS };
