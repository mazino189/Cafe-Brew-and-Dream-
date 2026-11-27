# Brew & Dream – Mô Phỏng Khởi Nghiệp Quán Cà Phê Việt (Web Edition)

Ứng dụng web tương tác (React 19 + TypeScript + Vite + Tailwind CSS) được chuyển đổi từ dự án Unity **Brew & Dream**, giữ nguyên hệ thống tính toán cốt lõi và hệ thống thiết kế giao diện Stitch (`DESIGN.md`):

- **Core Simulation Engines (`src/core/engines.ts`)**:
  - `NPCSatisfactionCalculator`: Chấm điểm độ hài lòng khách hàng theo 6 trọng số (Tốc độ, Chất lượng pha chế & Độ khớp hương vị 5 chiều, Thái độ, Vệ sinh, Không gian, Giá bán), hệ số khắt khe (`strictnessAlpha`), suy giảm kiên nhẫn (`waitDecayExponent`), và ngưỡng phủ quyết (`Critical Veto`).
  - `MachineMaintenanceEngine`: Tính xác suất quá tải thiết bị dựa trên số chu kỳ pha trong ngày và độ bền bảo trì.
  - `ShiftLedger` & `BrewAndDreamReviewGenerator`: Sổ sách tài chính theo ca (Doanh thu, Giá vốn COGS, Chi phí vận hành, Lợi nhuận ròng) và bộ sinh bài đánh giá tự động từ tính cách NPC.
- **Các phân hệ giao diện**:
  - **Quầy Thu Ngân (In-Game POS)**: Hàng đợi khách hàng thời gian thực, thực đơn món và phiếu hóa đơn thanh toán (Tiền mặt / VietQR).
  - **Quầy Pha Chế (Barista Station)**: Thao tác định lượng từng bước (ml sữa đặc, gram cà phê phin, đá viên, kem trứng) với chấm điểm kỹ thuật trực tiếp.
  - **Công Thức & Giá Bán**, **Kho Nguyên Liệu**, **Nâng Cấp & Nhân Viên**, **Quán Quen Review**, **Sổ Sách Thu Chi Ca**, và **Sự Kiện Drama (A/B/C)**.

## Chạy ứng dụng

```bash
npm install
npm run dev
```
