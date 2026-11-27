const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ADS2026';

// ملف قاعدة البيانات على السيرفر
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'orders.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf8');
}

function readOrders() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return [];
  }
}

function writeOrders(orders) {
  fs.writeFileSync(DB_FILE, JSON.stringify(orders, null, 2), 'utf8');
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 1. استقبال وحفظ طلب جديد من أي زبون
app.post('/api/orders', (req, res) => {
  const { name, ig, phone, wilaya, service, notes } = req.body;
  if (!name || !ig || !phone || !wilaya || !service) {
    return res.status(400).json({ error: 'يرجى ملء جميع الحقول المطلوبة' });
  }

  const orders = readOrders();
  const code = 'ADS-' + (1001 + orders.length);
  const cleanIg = ig.startsWith('@') ? ig.trim() : '@' + ig.trim();

  const newOrder = {
    id: code,
    name: name.trim(),
    ig: cleanIg,
    phone: phone.trim(),
    wilaya: wilaya.trim(),
    service: service.trim(),
    notes: (notes || '').trim(),
    status: 'جديد',
    date: new Date().toLocaleDateString('ar-DZ'),
    createdAt: new Date().toISOString()
  };

  orders.unshift(newOrder);
  writeOrders(orders);

  res.status(201).json({ success: true, order: newOrder });
});

// 2. تتبع الطلب للزبائن (برقم الطلب أو الهاتف أو إنستغرام)
app.get('/api/orders/track', (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  if (!q) return res.json([]);

  const orders = readOrders();
  const matches = orders
    .filter(o =>
      o.id.toLowerCase().includes(q) ||
      o.phone.includes(q) ||
      o.ig.toLowerCase().includes(q)
    )
    .map(({ id, name, wilaya, service, status, date }) => ({
      id, name, wilaya, service, status, date
    }));

  res.json(matches);
});

// 3. التحقق من كلمة مرور الإدارة وجلب جميع الطلبات
app.post('/api/admin/orders', (req, res) => {
  const { password } = req.body;
  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'رمز الدخول غير صحيح' });
  }
  const orders = readOrders();
  res.json({ success: true, orders });
});

// 4. تحديث حالة الطلب من لوحة الإدارة
app.patch('/api/admin/orders/:id', (req, res) => {
  const { password, status } = req.body;
  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'غير مصرح' });
  }

  const orders = readOrders();
  const idx = orders.findIndex(o => o.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'الطلب غير موجود' });
  }

  orders[idx].status = status;
  writeOrders(orders);
  res.json({ success: true, order: orders[idx] });
});

// 5. حذف طلب من لوحة الإدارة
app.delete('/api/admin/orders/:id', (req, res) => {
  const { password } = req.body;
  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'غير مصرح' });
  }

  let orders = readOrders();
  orders = orders.filter(o => o.id !== req.params.id);
  writeOrders(orders);
  res.json({ success: true });
});

// توجيه أي رابط آخر إلى الصفحة الرئيسية
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`ALEXANDER DESIGN STUDIO Server running on http://localhost:${PORT}`);
});
