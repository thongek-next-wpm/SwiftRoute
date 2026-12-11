import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, requireRole } from '../middleware/auth.js';

const ALLOWED_ROLES = ['admin', 'driver', 'warehouse', 'customer'];

export function createUsersRouter(db) {
  const router = Router();

  // All endpoints here require Admin role
  router.use(requireAuth, requireRole('admin'));

  // List all users (with optional role & search filters)
  router.get('/', (req, res) => {
    const { role, search } = req.query;
    const conditions = [];
    const params = [];

    if (role && role !== 'all') {
      conditions.push('role = ?');
      params.push(String(role));
    }
    if (search) {
      conditions.push('(username LIKE ? OR full_name LIKE ? OR phone LIKE ? OR email LIKE ?)');
      const q = `%${String(search)}%`;
      params.push(q, q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const users = db
      .prepare(
        `SELECT id, username, full_name, role, phone, email, is_active, created_at
         FROM users
         ${where}
         ORDER BY id ASC`
      )
      .all(...params);

    res.json({ users });
  });

  // Create a new user
  router.post('/', (req, res) => {
    const { username, password, full_name, role = 'driver', phone = '', email = '' } = req.body ?? {};
    if (!username || !password || !full_name) {
      res.status(400).json({ error: 'กรุณาระบุ username, password และชื่อ-นามสกุล' });
      return;
    }
    if (!ALLOWED_ROLES.includes(role)) {
      res.status(400).json({ error: `บทบาทไม่ถูกต้อง (ต้องเป็น ${ALLOWED_ROLES.join(', ')})` });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(String(username).trim());
    if (existing) {
      res.status(409).json({ error: 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว' });
      return;
    }

    const hash = bcrypt.hashSync(String(password), 10);
    const result = db
      .prepare(
        `INSERT INTO users (username, password_hash, full_name, role, phone, email, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(String(username).trim(), hash, String(full_name).trim(), role, String(phone), String(email));

    const created = db
      .prepare('SELECT id, username, full_name, role, phone, email, is_active, created_at FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    res.status(201).json({ user: created });
  });

  // Update user details, role, active status, or password
  router.patch('/:id', (req, res) => {
    const targetId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
    if (!existing) {
      res.status(404).json({ error: 'ไม่พบผู้ใช้งาน' });
      return;
    }

    const { full_name, role, phone, email, is_active, password } = req.body ?? {};

    if (role !== undefined && !ALLOWED_ROLES.includes(role)) {
      res.status(400).json({ error: `บทบาทไม่ถูกต้อง (ต้องเป็น ${ALLOWED_ROLES.join(', ')})` });
      return;
    }

    // Prevent admin from deactivating their own account
    if (is_active === 0 || is_active === false) {
      if (req.user?.id === targetId) {
        res.status(400).json({ error: 'ไม่สามารถระงับบัญชีของตนเองที่กำลังใช้งานอยู่ได้' });
        return;
      }
    }

    const nextFullName = full_name !== undefined ? String(full_name).trim() : existing.full_name;
    const nextRole = role !== undefined ? role : existing.role;
    const nextPhone = phone !== undefined ? String(phone) : existing.phone;
    const nextEmail = email !== undefined ? String(email) : existing.email;
    const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active;
    const nextHash = password ? bcrypt.hashSync(String(password), 10) : existing.password_hash;

    db.prepare(
      `UPDATE users
       SET full_name = ?, role = ?, phone = ?, email = ?, is_active = ?, password_hash = ?
       WHERE id = ?`
    ).run(nextFullName, nextRole, nextPhone, nextEmail, nextActive, nextHash, targetId);

    const updated = db
      .prepare('SELECT id, username, full_name, role, phone, email, is_active, created_at FROM users WHERE id = ?')
      .get(targetId);

    res.json({ user: updated });
  });

  return router;
}
