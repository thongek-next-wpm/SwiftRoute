# SwiftRoute — ระบบบริหารจัดการโลจิสติกส์และขนส่งครบวงจร (JavaScript)

โปรเจกต์ที่พัฒนาตามเอกสาร **System Requirements Specification (SRS)** ด้วย JavaScript (ES Modules) แบ่งโครงสร้างออกเป็น 2 โฟลเดอร์หลัก:

- `backend/` — Node.js (ESM JavaScript) + Express + SQLite (`node:sqlite`)
- `frontend/` — React 19 (JSX) + Vite + Tailwind CSS v4

## การรันโปรเจกต์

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

## บัญชีทดสอบตามบทบาท (RBAC)
รหัสผ่านสำหรับทุกบัญชีทดสอบคือ `password123`

| บทบาท | Username | ความสามารถหลัก |
| :--- | :--- | :--- |
| Admin / Dispatcher | `admin` | จัดการออเดอร์, วางแผนเส้นทาง, Live Map, รถขนส่ง, COD & KPI |
| Driver / Rider | `driver1`, `driver2` | ใบงานรายวัน, นำทาง Google Maps, ถ่ายรูป & ลายเซ็น e-POD, โหมดออฟไลน์ |
| Warehouse Staff | `warehouse1` | สแกนรับเข้าคลัง, คัดแยกโซนสายรถ, ป้องกันการขึ้นรถผิดสาย |
| Customer | `customer1` | สร้างออเดอร์, คำนวณค่าขนส่ง, พิมพ์ใบปะหน้า, ดูประวัติ |

> หมายเหตุ: หน้าติดตามพัสดุสำหรับลูกค้า (`Public Parcel Tracking`) สามารถใช้งานได้ทันทีโดยไม่ต้องเข้าสู่ระบบ

## การตั้งค่า Google Maps Platform API

ระบบรองรับการดึงข้อมูลจาก **Google Maps Platform API** อย่างครบวงจร:
- **Maps JavaScript API**: แผนที่แบบโต้ตอบ (Interactive Markers รถขนส่ง/จุดส่งพัสดุ, InfoWindow, เส้นทาง Polyline และปักหมุดเลือกพิกัด)
- **Directions API**: จัดเรียงลำดับจุดส่งอัตโนมัติ (`optimize:true`) พร้อมระยะทางและเวลาเดินทาง (ETA)
- **Geocoding API**: แปลงที่อยู่ปลายทางเป็นพิกัดละติจูด/ลองจิจูดอัตโนมัติ
- **Distance Matrix API**: คำนวณระยะทางถนนและเวลาจากคลังสินค้า

### วิธีเปิดใช้งาน
1. สร้างไฟล์ `backend/.env` จาก `backend/.env.example` แล้วใส่คีย์:
   ```env
   GOOGLE_MAPS_API_KEY=AIzaSy...
   ```
2. เปิดใช้งาน API ใน Google Cloud Console: `Maps JavaScript API`, `Directions API`, `Geocoding API`, และ `Distance Matrix API`
3. สามารถกดปุ่ม **"ทดสอบเชื่อมต่อ Backend API"** หรือใส่คีย์ทดสอบบนเบราว์เซอร์ได้ทันทีในแท็บ **เชื่อมต่อระบบ (Integrations)**

*(หากยังไม่ได้ตั้งค่า API Key ระบบจะทำงานในโหมด Fallback ด้วย Google Maps Embed + Built-in Haversine โดยอัตโนมัติ)*
