# HMS — Workflow & Roadmap

Tick items as they are finished. **[assumed]** marks a decision taken without explicit confirmation — change it if it's wrong.

---

## Phase 1 — Roles, PKR, room orders ✅ done

### 1. Currency → PKR
- [x] Default currency PKR everywhere (admin, invoices, reports, public pricing)
- [x] PKR shown without decimals (Rs 12,500), other currencies keep 2 decimals
- [x] Room rates re-priced for the Pakistani market (Standard Rs 12,500 … Executive Suite Rs 45,000)

### 2. Three roles
| Role | Where they sign in | What they can do |
|---|---|---|
| **Admin** | Staff login | Everything: view, add, edit, delete, staff accounts, settings |
| **Manager** | Staff login | View all operations, **add** guests / reservations / payments / tasks, run front desk (check-in/out, room orders). **Cannot edit or delete** anything, no Staff or Settings **[assumed]** |
| **Guest** | Guest portal (phone-friendly) | See own profile, own bookings and bills, order to the room, track orders |

- [x] Permission table rebuilt as actions (`guests.create`, `guests.update`, `reservations.cancel`, …) in `shared/`, used by UI and API
- [x] Staff roles reduced to Admin + Manager (API, database migration, demo data)
- [x] Staff who never sign in (housekeepers, kitchen) kept as team members with a department, no login
- [x] Manager sees no Edit / Delete / Cancel buttons; API-side checks as well
- [x] Demo logins: `admin@hms.com` / `Admin@123`, `manager@hms.com` / `Manager@123`

### 3. Guest portal (`/guest`)
- [x] Sign in with booking reference + last name **[assumed — no passwords for guests]**
- [x] Home: current stay card, room, dates, quick actions
- [x] My bookings: past + upcoming stays with bill summary (room + room-service charges)
- [x] My details: read-only profile ("ask reception to change")
- [x] Mobile-first layout, works one-handed on a phone

### 4. In-room ordering ("order to room via phone")
- [x] Menu with categories: Breakfast, Mains, Snacks, Drinks, Desserts, Room requests (towels, toiletries — free)
- [x] Cart, quantities, notes, delivery ASAP or at a chosen time
- [x] Only guests who are checked in can order **[assumed]**
- [x] Order statuses: Placed → Accepted → Preparing → On the way → Delivered (or Cancelled)
- [x] Guest sees live status of each order
- [x] Orders charged to the room and added to the invoice automatically

### 5. Staff notifications
- [x] New order → notification bell + pop-up for Admin and Manager
- [x] Works live across tabs of the same browser in demo mode (other phones/computers need Supabase Realtime — Phase 2)
- [x] Unread count, mark all read, click → opens the order
- [x] **Room service** page in admin: board of active orders, accept / prepare / deliver / cancel

### 6. One sign-in for everyone
- [x] Single page `/login` with a "Hotel team / Guest" switch; each user lands in their own area after sign-in
- [x] Navbar: one **Sign in** button (Guest login + Staff login removed); old `/admin/login` and `/guest/login` links redirect

### 7. Quality
- [x] Typecheck + build clean
- [x] Browser test: admin, manager and guest flows end to end
- [x] Mobile check of guest portal

---

## Phase 2 — Real backend (Supabase)
- [ ] Supabase project, tables mirroring `shared/src/hms.ts`
- [ ] Row Level Security: guests read only their rows, managers no UPDATE/DELETE, admins all
- [ ] Supabase Auth for staff (cookie sessions via `@supabase/ssr`, no tokens in localStorage)
- [ ] Guest portal auth: magic link / OTP to the guest's phone or email
- [ ] Realtime channel for new orders → instant notifications on every staff device
- [ ] Replace `client/src/lib/mock/*` with Supabase calls (pages unchanged)

## Phase 3 — Unique SaaS product
- [ ] Multi-tenant: one account → many hotels, data isolated per hotel
- [ ] Self-service sign-up + onboarding wizard (rooms, rates, staff in 10 minutes)
- [ ] Subscription plans & billing (Starter / Professional / Enterprise in PKR)
- [ ] WhatsApp notifications to staff and guests (order received, booking confirmed)
- [ ] QR code in every room → opens guest portal for that room, no typing
- [ ] Guest feedback after checkout, shown on dashboard
- [ ] Owner mobile view: daily revenue & occupancy summary
- [ ] Channel manager (Booking.com / Expedia sync)
