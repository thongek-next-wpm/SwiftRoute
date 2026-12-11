import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'swiftroute-dev-secret-change-in-prod';

export function signToken(user) {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '24h' });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ (Missing Bearer token)' });
    return;
  }

  const token = header.slice(7);
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token ไม่ถูกต้องหรือหมดอายุ' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `สิทธิ์ไม่เพียงพอ (ต้องเป็น: ${roles.join(', ')})` });
      return;
    }
    next();
  };
}
