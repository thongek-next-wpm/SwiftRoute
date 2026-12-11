import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, signToken } from '../middleware/auth.js';

export function createAuthRouter(db) {
  const router = Router();

  router.post('/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (!username || !password) {
      res.status(400).json({ error: 'กรุณาระบุ username และ password' });
      return;
    }

    const user = db
      .prepare('SELECT id, username, password_hash, full_name, role, phone, email, is_active FROM users WHERE username = ?')
      .get(String(username));

    if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
      res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      return;
    }

    if (user.is_active === 0) {
      res.status(403).json({ error: 'บัญชีผู้ใช้นี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
      return;
    }

    const authUser = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
    };

    res.json({
      token: signToken(authUser),
      user: {
        ...authUser,
        phone: user.phone,
        email: user.email,
      },
    });
  });

  router.post('/register', (req, res) => {
    const { username, password, full_name, phone, email } = req.body ?? {};
    if (!username || !password || !full_name) {
      res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบถ้วน' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(String(username));
    if (existing) {
      res.status(409).json({ error: 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว' });
      return;
    }

    const hash = bcrypt.hashSync(String(password), 10);
    const result = db
      .prepare('INSERT INTO users (username, password_hash, full_name, role, phone, email) VALUES (?, ?, ?, ?, ?, ?)')
      .run(String(username), hash, String(full_name), 'customer', String(phone || ''), String(email || ''));

    const authUser = {
      id: Number(result.lastInsertRowid),
      username: String(username),
      full_name: String(full_name),
      role: 'customer',
    };

    res.status(201).json({
      token: signToken(authUser),
      user: authUser,
    });
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  router.get('/drivers', requireAuth, (_req, res) => {
    const drivers = db
      .prepare("SELECT id, username, full_name, phone, email FROM users WHERE role = 'driver' ORDER BY id")
      .all();
    res.json({ drivers });
  });

  return router;
}
