# Brew & Dream Town — Business & Supply Chain System

## Managed Businesses (11 Venues)
| Business ID | Name | Role in Town Economy |
| :--- | :--- | :--- |
| `biz_brew_dream` | Brew & Dream Coffee Shop | Player flagship shop synced with POS, Barista, Inventory, and Shift Ledger. |
| `biz_bakery` | Tiệm Bánh Bơ Pháp | Sells retail pastries and supplies wholesale Croissants to Brew & Dream (`ing_croissant`). |
| `biz_grocery` | Tạp Hóa Phố Cổ | Primary agricultural supplier of Robusta coffee, dairy, and flour/butter (`biz_bakery` upstream). |
| `biz_convenience` | Cửa Hàng Tiện Lợi 24h | Open 24/7 for snacks and wholesale purified ice (`ing_ice`). |
| `biz_florist` | Tiệm Hoa Hương Mai | Fresh floral bouquets and decorative ambiance supply. |
| `biz_clothing` | Thời Trang Phố Xinh | Apparel and Barista linen aprons. |
| `biz_restaurant` | Bếp Việt Bistro | Noon/evening meals sourced from Grocery ingredients. |
| `biz_bookstore` | Hiệu Sách Mơ | Coffee magazines, study notebooks, student workplace. |
| `biz_minimarket` | Siêu Thị Mini Xanh | Household bundles and wholesale Peach Tea syrup (`ing_peach_tea`). |
| `biz_pharmacy` | Nhà Thuốc An Tâm | Health/vitamin supplements. |
| `biz_office` | Văn Phòng Công Nghệ Phố | High-wage employer driving morning/afternoon café demand. |

## Daily Restock Loop
At midnight (`minuteOfDay >= 1440`), NPC businesses replenish depleted shelves up to `maxStock` by paying unit wholesale costs out of their cash reserve (`dailyExpenseVND`).
