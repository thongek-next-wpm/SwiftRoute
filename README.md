# SwiftRoute — ระบบบริหารจัดการโลจิสติกส์และขนส่งครบวงจร (JavaScript)

🚀 **Live Demo (GitHub Pages):** https://thongek-next-wpm.github.io/SwiftRoute/

โปรเจกต์ที่พัฒนาตามเอกสาร **System Requirements Specification (SRS)** ด้วย JavaScript (ES Modules) แบ่งโครงสร้างออกเป็น 2 โฟลเดอร์หลัก:

- `backend/` — Node.js (ESM JavaScript) + Express + SQLite (`node:sqlite`) + `nodemon` + Google Maps Platform + SSE Live Tracking
- `frontend/` — React 19 (JSX) + Vite + Tailwind CSS v4 (Back-Office Console พร้อม Demo Mode สำหรับ GitHub Pages)

## การรันโปรเจกต์แบบ Local (Full-Stack)

### 1. Backend API (พอร์ต 4000)
```powershell
cd backend
npm.cmd install
npm.cmd run dev
```

### 2. Frontend Web App (พอร์ต 5173)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

## การเปิด Live Demo บน GitHub Pages
Workflow `.github/workflows/deploy-demo.yml` จะ Build และ Deploy หน้าเว็บ Demo ให้อัตโนมัติทุกครั้งที่ Push เข้า `main`
เพียงตั้งค่าใน GitHub Repo ครั้งเดียวที่ **Settings → Pages → Build and deployment → Source: GitHub Actions**

## บัญชีทดสอบตามบทบาท (RBAC)
รหัสผ่านสำหรับทุกบัญชีทดสอบคือ `password123` (หรือสลับบทบาทได้ทันทีจาก Sidebar ด้านซ้ายล่าง)

| บทบาท | Username | ความสามารถหลัก |
| :--- | :--- | :--- |
| Admin / Dispatcher | `admin` | แดชบอร์ด KPI, จัดการออเดอร์, วางแผนเส้นทาง, Live Map (SSE), จัดการผู้ใช้, COD & บิล |
| Driver / Rider | `driver1`, `driver2` | ใบงานรายวัน, ส่งพิกัด GPS เรียลไทม์, นำทาง Google Maps, ถ่ายรูป & ลายเซ็น e-POD, โหมดออฟไลน์ |
| Warehouse Staff | `warehouse1` | สแกนรับเข้าคลัง, คัดแยกโซนสายรถ, ป้องกันการขึ้นรถผิดสาย |
| Customer | `customer1` | สร้างออเดอร์, คำนวณค่าขนส่ง, พิมพ์ใบปะหน้า QR/Barcode, ดูประวัติ |
