# Kade Potha

**Kade Potha** is a mobile POS and shop management application built for Sri Lankan small shop owners to manage **inventory, billing, sales, and reports** from a mobile phone or tablet.

- **Barcode Scanning:** Scan product barcodes using the device camera (`expo-camera`) during billing to look up products in MongoDB.
- **Bluetooth Receipt Printing:** Connect to portable 58mm / 80mm Bluetooth thermal receipt printers (`react-native-bluetooth-classic` for Android SPP printers & `react-native-ble-plx` for BLE printers) to print customer bills directly from the app.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Mobile App** | React Native (`0.88.1`), Expo SDK 58 (`^58.1.0`), Expo Router (`~58.0.33`), React (`19.3.0`) |
| **Camera & Barcode** | `expo-camera` (`barcodeScannerEnabled: true`) |
| **Bluetooth Printing** | `react-native-bluetooth-classic` (Android Bluetooth Classic SPP), `react-native-ble-plx` (BLE), `expo-dev-client` |
| **Backend API** | Node.js, Express.js (`^5.2.1`), Mongoose (`^9.3.3`) |
| **Database** | MongoDB / MongoDB Atlas |
| **Authentication** | JWT (`jsonwebtoken`), password hashing (`bcryptjs`), AsyncStorage |

---

## Project Structure

```text
Kade Potha/
├── backend/                          # Node.js + Express.js + MongoDB API
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                 # MongoDB connection setup
│   │   ├── controllers/
│   │   │   ├── authController.js     # Register, login, profile, password logic
│   │   │   └── adminController.js    # Admin dashboard statistics
│   │   ├── middleware/
│   │   │   └── authMiddleware.js     # JWT verification & admin role guard
│   │   ├── models/
│   │   │   └── User.js               # User / shop owner schema (shopName, shopAddress, phone, email, role)
│   │   ├── routes/
│   │   │   ├── authRoutes.js         # /api/auth endpoints
│   │   │   └── adminRoutes.js        # /api/admin endpoints
│   │   ├── utils/                    # Shared backend utilities
│   │   └── app.js                    # Express app, middleware, routes, health & error handlers
│   ├── uploads/                      # Static uploaded files directory
│   ├── .env                          # Backend environment variables
│   ├── package.json
│   └── server.js                     # Server entry point
│
├── mobile/                           # React Native + Expo SDK 58 app
│   ├── app/                          # Expo Router file-based screens
│   │   ├── _layout.js                # Root SafeArea & Stack layout
│   │   ├── index.js                  # Login screen (email or 10-digit Sri Lankan phone)
│   │   ├── register.js               # Shop owner account registration
│   │   ├── profile.js                # Shop & owner profile (receipt header info & password change)
│   │   ├── HomeScreen.js             # Basic home placeholder
│   │   ├── user/
│   │   │   └── dashboard.js          # Shop owner dashboard shell (Billing, Inventory, Sales, Reports)
│   │   └── admin/
│   │       └── dashboard.js          # Admin dashboard
│   ├── assets/images/                # App icon, adaptive icons, splash icon, favicon
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/               # AppButton, AppInput, EmptyState, ScreenHeader
│   │   │   └── home/                 # BottomNav, CategoryRow, HeroBanner, ProductCard, SearchBar, etc.
│   │   ├── context/                  # React context directory
│   │   ├── data/                     # Static data directory
│   │   ├── navigation/               # Navigation directory
│   │   └── services/
│   │       └── api.js                # Axios client with auto dev-host resolution & JWT interceptor
│   ├── .env                          # Mobile environment variables
│   ├── app.json                      # Expo config, camera & Bluetooth permissions and plugins
│   ├── eslint.config.js
│   ├── package.json
│   └── tsconfig.json
│
└── README.md
```

---

## Prerequisites

Make sure the following are installed before running the project:

- **Node.js** `v20+` (recommended LTS; tested with `v24.x`) and **npm** `v10+`
- **MongoDB** (local MongoDB Server or a **MongoDB Atlas** cluster)
- **Physical Android/iOS device** (recommended for camera barcode scanning & Bluetooth printer testing)
- **For Expo Development Builds (required for Bluetooth receipt printing):**
  - **Android:** Android Studio + Android SDK (JDK 17+) or **EAS Build** (`eas-cli`)
  - **iOS:** macOS + Xcode + CocoaPods (or **EAS Build**)

---

## Backend Setup (`backend/`)

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment Variables

Edit `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/kade_potha?retryWrites=true&w=majority
JWT_SECRET=<your_generated_jwt_secret>
```

Generate a secure `JWT_SECRET` using Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

> **MongoDB Atlas Network Access Note:**
> - **Development:** Whitelist your current PC IP address under **MongoDB Atlas → Security → Network Access** (or `0.0.0.0/0` temporarily if your ISP rotates IPs).
> - **Production:** Mobile devices never connect directly to MongoDB Atlas—only your Express backend server does. Whitelist your production backend server's static IP (or configure Private Endpoint/VPC peering).

### 3. Run the Backend Server

```bash
# Development (with auto-reload via nodemon)
npm run dev

# Production
npm start
```

The API will run at `http://localhost:5000` (health check: `GET /api/v1/health`).

### Current Backend API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Basic API status & MongoDB connection state |
| `GET` | `/api/v1/health` | Public | Health check (`status`, `app`, `dbConnected`) |
| `POST` | `/api/v1/auth/register` | Public | Register a shop owner (`name`, `email` or 10-digit `phone`, `password`) |
| `POST` | `/api/v1/auth/login` | Public | Login using email or 10-digit phone number + password (returns JWT) |
| `POST` | `/api/v1/auth/google` | Public | Sign in or register using a verified Google `idToken` / `accessToken` |
| `POST` | `/api/v1/auth/google/drive/connect` | Bearer JWT | Grant & verify Google Drive backup permission on the user's existing email |
| `GET` | `/api/v1/auth/google/drive/status` | Bearer JWT | Get Google Drive backup connection status and last backup timestamp |
| `POST` | `/api/v1/auth/google/drive/backup` | Bearer JWT | Upload a shop data JSON backup to the `Kade Potha Backups` Drive folder |
| `DELETE` | `/api/v1/auth/google/drive/disconnect` | Bearer JWT | Disconnect Google Drive backup access |
| `GET` | `/api/v1/auth/me` | Bearer JWT | Fetch current user / shop profile |
| `PUT` | `/api/v1/auth/me` | Bearer JWT | Update owner name, email, phone, `shopName`, `shopAddress` |
| `PUT` | `/api/v1/auth/change-password` | Bearer JWT | Change account password |
| `GET` | `/api/v1/admin/stats` | Admin JWT | Get `totalUsers` and `totalShops` counts |
| `GET` | `/api/v1/products` | Bearer JWT | List shop inventory with search, category/stock filters, and summary stats |
| `GET` | `/api/v1/products/barcode/:barcode` | Bearer JWT | Look up a shop product by 1D barcode for POS billing |
| `POST` | `/api/v1/products` | Bearer JWT | Add a new product (`name`, `sellingPrice`, optional `barcode`, `category`, `unit`, `costPrice`, `stock`, `lowStockThreshold`) |
| `PUT` | `/api/v1/products/:id` | Bearer JWT | Update product details |
| `PATCH` | `/api/v1/products/:id/stock` | Bearer JWT | Quick stock adjustment (`adjustment` or `stock`) |
| `DELETE` | `/api/v1/products/:id` | Bearer JWT | Delete a product from inventory |
| `GET` | `/api/v1/bills` | Bearer JWT | List sales/bills with period (`today`, `week`, `month`, `all`), search, payment filters & summary |
| `GET` | `/api/v1/bills/:id` | Bearer JWT | Fetch single bill receipt details |
| `POST` | `/api/v1/bills` | Bearer JWT | Create a sale/bill, snapshot costs & profit, and deduct inventory stock |
| `PATCH` | `/api/v1/bills/:id/void` | Bearer JWT | Void a bill and restore sold quantities back to inventory |
| `DELETE` | `/api/v1/bills/:id` | Bearer JWT | Delete a bill (restoring stock if not already voided) |
| `GET` | `/api/v1/reports/overview` | Bearer JWT | Fetch shop financial summary, sales/profit trend, payment breakdown, top products & inventory valuation |
| `GET` | `/api/v1/reports/top-products` | Bearer JWT | Fetch top-selling products ranked by revenue & profit (`period`, `limit`) |
| `GET` | `/api/v1/reports/inventory` | Bearer JWT | Fetch inventory retail/cost valuation, potential profit, and low/out-of-stock reorder alerts |
| `GET` | `/api/v1/catalog` | Bearer JWT | Search and browse the shared 7,874-item Sri Lankan product catalog (`search`, `category`, `page`, `limit`) |
| `GET` | `/api/v1/catalog/barcode/:barcode` | Bearer JWT | Look up a shared catalog product by barcode for auto-fill across all shops |
| `GET/POST/PUT/DELETE` | `/api/v1/suppliers` | Bearer JWT | Vendor Master CRUD (supplier code, contact, credit terms, default discount) |
| `GET` | `/api/v1/inventory/movements` | Bearer JWT | List grouped & line-level stock movement history (GRN, Returns, Notes, Verifications) |
| `POST` | `/api/v1/inventory/grn` | Bearer JWT | Record Direct Goods Received (GRN) with billed/free qty, discount %, expiry & FIFO batches |
| `POST` | `/api/v1/inventory/returns` | Bearer JWT | Record Returns to Supplier (SRN) with reason tracking & FIFO batch deduction |
| `POST` | `/api/v1/inventory/notes` | Bearer JWT | Record internal stock notes (`USAGE_NOTE`, `DAMAGED_NOTE`, `WASTAGE_DISPOSAL_NOTE`) |
| `POST` | `/api/v1/inventory/verifications` | Bearer JWT | Record Stock Verification Note (SVN) physical count & FIFO batch reconciliation |
| `GET` | `/api/v1/inventory/batches/:productId` | Bearer JWT | Inspect FIFO stock batches & expiry dates for a product |
| `GET/POST` | `/api/v1/inventory/price-changes` | Bearer JWT | Apply Retail MRP / Cost Price changes & view price revision audit history |
| `POST` | `/api/v1/inventory/barcode-assign` | Bearer JWT | Assign or reassign a 1D barcode to a product with conflict detection |

---

## Mobile App Setup (`mobile/`)

### 1. Install Dependencies

```bash
cd mobile
npm install
```

### 2. Configure Environment Variables

Edit `mobile/.env` and replace `<YOUR_LOCAL_IP>` with your computer's LAN IP address (run `ipconfig` on Windows to check):

```env
EXPO_PUBLIC_API_URL=http://<YOUR_LOCAL_IP>:5000/api/v1
EXPO_UNSTABLE_HEADLESS=1
```

> In development mode, `mobile/src/services/api.js` automatically resolves the Expo dev server host IP (`http://<host>:5000/api/v1`) and falls back to `EXPO_PUBLIC_API_URL`. Ensure your phone/tablet and PC are on the same Wi-Fi network and port `5000` is allowed through your firewall.

### 3. Run the Mobile App

#### Option A: Standard UI & Camera Development
```bash
cd mobile
npx expo start -c
```

#### Option B: Expo Development Build (Required for Bluetooth Receipt Printers)
Because `react-native-bluetooth-classic` and `react-native-ble-plx` include native Bluetooth modules, **Expo Go cannot run Bluetooth printing**. Build a custom Expo Development Build:

```bash
cd mobile
npm run prebuild
npm run android:dev   # Build & run on Android phone/tablet via USB
# or
npm run ios:dev       # Build & run on iOS (macOS + Xcode required)
```

Once installed on the device, start Metro in dev-client mode:

```bash
npm run start:dev
```

### Available Mobile Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm start` | `expo start` | Start Expo Metro bundler |
| `npm run start:dev` | `expo start --dev-client` | Start Metro for custom Expo Development Build |
| `npm run prebuild` | `expo prebuild` | Generate native `android/` and `ios/` projects from `app.json` |
| `npm run android` | `expo start --android` | Open on Android emulator/device |
| `npm run android:dev` | `expo run:android` | Compile and install Android development build |
| `npm run ios` | `expo start --ios` | Open on iOS simulator/device |
| `npm run ios:dev` | `expo run:ios` | Compile and install iOS development build |
| `npm run web` | `expo start --web` | Start web preview |
| `npm run lint` | `expo lint` | Run ESLint / Expo lint checks |

---

## Hardware & Permissions Overview

All required native permissions are configured in `mobile/app.json`:

- **Camera (Barcode Scanning):**
  - Plugin: `expo-camera` with `barcodeScannerEnabled: true`
  - Android: `android.permission.CAMERA`
  - iOS: `NSCameraUsageDescription`
- **Bluetooth (Thermal Bill Printing):**
  - Plugin: `react-native-ble-plx` (`modes: ["central"]`) + `react-native-bluetooth-classic`
  - Android: `BLUETOOTH`, `BLUETOOTH_ADMIN`, `BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN`, `ACCESS_FINE_LOCATION`
  - iOS: `NSBluetoothAlwaysUsageDescription`
  - *Printer Compatibility Tip:* Most affordable 58mm/80mm thermal printers in Sri Lanka (e.g., Xprinter, MPT-II, RPP02N, Goojprt) use **Bluetooth Classic (SPP)** on Android. For iOS support, ensure the thermal printer supports **Bluetooth 4.0+ / BLE (Dual Mode)**.

---

## Google Sign-In & Google Drive Backup Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create/select a project.
2. Enable **Google Drive API** under **APIs & Services → Library**.
3. Configure the **OAuth consent screen** and add the non-sensitive scope:
   - `https://www.googleapis.com/auth/drive.file` (limits access strictly to files/folders created by Kade Potha, i.e., `Kade Potha Backups`).
4. Create OAuth 2.0 Client IDs under **APIs & Services → Credentials**:
   - **Android Client ID** (package: `com.kadepotha.app` + your debug/release SHA-1 fingerprint)
   - **iOS Client ID** (bundle ID: `com.kadepotha.app`)
   - **Web Client ID** (used for web testing & backend token verification / offline code exchange)
5. Add the Client IDs to both `mobile/.env` (`EXPO_PUBLIC_GOOGLE_*_CLIENT_ID`) and `backend/.env` (`GOOGLE_*_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).

---

## Troubleshooting

- **Cannot reach backend from mobile device:** Confirm the backend is running on port `5000`, your PC and phone are on the same Wi-Fi network, `mobile/.env` has your PC's current local IP, and Windows Firewall allows inbound TCP traffic on port `5000`.
- **MongoDB Atlas connection error:** Check `MONGO_URI` in `backend/.env` and verify your IP is whitelisted in MongoDB Atlas Network Access.
- **Metro cache issues after upgrading dependencies or changing icons:** Run `npx expo start -c`.
- **Bluetooth module not found in Expo Go:** Build and run a development build (`npm run prebuild` then `npm run android:dev`).