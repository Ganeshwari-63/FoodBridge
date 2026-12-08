# FoodBridge – SEPM Project Documentation

## 1. Introduction
**Problem.** Large quantities of edible food from restaurants, hotels, supermarkets and events are discarded daily while NGOs struggle to feed people. The gap is coordination: donors don't know who needs food, NGOs don't know what is available, and food spoils before it moves.

**Solution.** FoodBridge is a web platform where donors post surplus food with a safe pickup deadline, nearby verified NGOs request it, volunteers transport it, and everything is tracked until delivery.

**Objectives.** (1) Reduce food waste. (2) Match food to the nearest NGO. (3) Track every donation end-to-end. (4) Ensure trust through admin verification. (5) Measure impact (meals, kg).

**Scope.** In scope: four roles, donation lifecycle, location matching, in-app notifications, deadline alerts, admin console, impact dashboard. Out of scope: payments, SMS/email, native mobile app, automatic route optimisation, food-safety lab certification.

**Expected outcomes.** Faster pickups, fewer expired donations, transparent history for NGOs and donors, measurable impact statistics.

## 2. Software Requirements Specification (SRS)

### 2.1 Users
| Role | Responsibilities |
|---|---|
| Donor | Register, post food, accept/decline NGO requests, track donation |
| NGO | Register with registration number, get verified, find nearby food, request, track, view history |
| Volunteer | Register, claim pickups, mark picked up / delivered |
| Admin | Verify donors/NGOs, manage users and donations, resolve reports, view statistics |

### 2.2 Functional requirements
| ID | Requirement |
|---|---|
| FR1 | Users register and log in with email/password (Supabase Auth) |
| FR2 | System assigns one role: donor, ngo, volunteer (admin created by seed script) |
| FR3 | Donor posts food: title, category, quantity, unit, servings, image, location, pickup deadline |
| FR4 | Donor views own donations and live status |
| FR5 | NGO sees available food within a chosen radius sorted by distance (Haversine) |
| FR6 | NGO sends a request; donor accepts one and the others are auto-rejected |
| FR7 | Accepting creates an open pickup visible to volunteers |
| FR8 | Volunteer claims a pickup (only one volunteer can claim) |
| FR9 | Volunteer updates status: picked up → delivered |
| FR10 | NGO tracks active pickups and views delivered history |
| FR11 | Notifications for new food nearby, requests, assignment, status changes, verification |
| FR12 | Scheduler warns donors 60 min before deadline and marks overdue donations expired |
| FR13 | Admin verifies/revokes donors and NGOs, activates/deactivates users |
| FR14 | Admin cancels donations and resolves reported issues |
| FR15 | Users can report issues; admin sees them |
| FR16 | Admin statistics and public impact dashboard (meals distributed, kg rescued) |

### 2.3 Non-functional requirements
| ID | Category | Requirement |
|---|---|---|
| NFR1 | Security | JWT authentication, role-based access, hashed passwords, RLS enabled, service key server-side only |
| NFR2 | Performance | Typical API response under 1 s for lists up to 200 rows |
| NFR3 | Usability | Responsive layout (mobile to desktop), keyboard-focus styles, clear error messages |
| NFR4 | Reliability | Atomic pickup claim; scheduler never crashes the app |
| NFR5 | Scalability | Stateless backend; can scale horizontally; DB indexed on status and user |
| NFR6 | Maintainability | Layered structure (routers, services, schemas), automated tests |
| NFR7 | Cost | Free tiers only; OpenStreetMap instead of paid maps |
| NFR8 | Portability | Runs on Windows, macOS, Linux; deployable on Render + Vercel |

### 2.4 Constraints & assumptions
Internet access required; GPS or map click gives location; donors are responsible for food safety information; one NGO is chosen per donation.

### 2.5 Challenges and solutions
| Challenge | Solution |
|---|---|
| Fake donors / NGOs | Admin verification, registration number, deactivation |
| Food spoils before pickup | Mandatory deadline, 60-min alert, auto-expiry |
| Two volunteers claim same pickup | Conditional update `WHERE status='open'` |
| Cost of Google Maps | Leaflet + OpenStreetMap |
| Unauthorised data access | RBAC on every endpoint + RLS |
| Real-time updates without paid services | Polling every 20–30 s |

## 3. SDLC model: Agile (Scrum)
**Why Agile.** Requirements (roles, flows) were clear but UI and matching logic needed feedback; short sprints let us demo working increments; small team of 1–4.

| Sprint | Duration | Goal |
|---|---|---|
| 0 | Week 1 | Setup, requirements, architecture |
| 1 | Weeks 2–3 | Database, auth, roles |
| 2 | Weeks 4–5 | Donor + NGO flows, matching |
| 3 | Week 6 | Volunteer flow, notifications, scheduler |
| 4 | Week 7 | Admin console, impact dashboard, testing |
| 5 | Week 8 | Deployment, documentation, viva prep |

Ceremonies: sprint planning, daily check-in, sprint review, retrospective. Artifacts: product backlog (the FR list), sprint backlog, increment.

## 4. Work Breakdown Structure (WBS)
```
1 FoodBridge
├─ 1.1 Planning: problem study, SRS, risk plan, schedule
├─ 1.2 Design: architecture, UML, DB schema, UI wireframes
├─ 1.3 Environment: Node, Python, Supabase, repo
├─ 1.4 Database: tables, constraints, RLS, storage
├─ 1.5 Auth & RBAC: register, login, JWT, role guards
├─ 1.6 Frontend: layout, auth pages, donor, NGO, volunteer, admin pages, maps
├─ 1.7 Backend: routers, schemas, services, scheduler
├─ 1.8 Integration: API client, state, error handling
├─ 1.9 Testing: unit, API, manual UAT, bug fixing
└─ 1.10 Deployment & documentation: hosting, README, report, viva
```

## 5. Project timeline (Gantt chart)
```mermaid
gantt
  title FoodBridge – 8 week plan
  dateFormat  YYYY-MM-DD
  axisFormat  %d %b
  section Planning
  Requirements & SRS        :a1, 2026-01-05, 7d
  Design & UML              :a2, after a1, 7d
  section Build
  Database                  :b1, after a2, 4d
  Auth & roles              :b2, after b1, 6d
  Frontend pages            :b3, after b2, 9d
  Backend APIs              :b4, after b2, 9d
  Core features & maps      :b5, after b3, 10d
  Notifications & scheduler :b6, after b5, 5d
  section Finish
  Testing & bug fixing      :c1, after b6, 7d
  Deployment & docs         :c2, after c1, 7d
```

## 6. UML diagrams
(Render with any Mermaid viewer, e.g. https://mermaid.live, VS Code "Markdown Preview Mermaid", or GitHub.)

### 6.1 Use-case diagram
```mermaid
flowchart LR
  Donor([Donor]) --- U1(Post food) & U2(Accept / decline request) & U3(Track donation)
  NGO([NGO]) --- U4(Find nearby food) & U5(Request food) & U6(Track pickup & history)
  Vol([Volunteer]) --- U7(View open pickups) & U8(Claim pickup) & U9(Update pickup / delivery status)
  Admin([Admin]) --- U10(Verify donors & NGOs) & U11(Manage users & donations) & U12(Resolve reports) & U13(View statistics)
  All([All users]) --- U14(Register / Login) & U15(View notifications) & U16(Report issue)
```

### 6.2 Class diagram
```mermaid
classDiagram
  class Profile { id; full_name; email; phone; role; org_name; registration_no; lat; lng; is_verified; is_active }
  class Donation { id; title; category; quantity; unit; servings; image_url; address; lat; lng; pickup_deadline; status }
  class DonationRequest { id; message; status }
  class Pickup { id; status; assigned_at; picked_up_at; delivered_at }
  class Notification { id; title; message; is_read }
  class Report { id; subject; description; status }
  Profile "1" --> "*" Donation : donor posts
  Donation "1" --> "*" DonationRequest : receives
  Profile "1" --> "*" DonationRequest : NGO sends
  Donation "1" --> "0..1" Pickup : creates
  Profile "1" --> "*" Pickup : volunteer / NGO
  Profile "1" --> "*" Notification : receives
  Profile "1" --> "*" Report : files
```

### 6.3 Activity diagram (donation lifecycle)
```mermaid
flowchart TD
  A([Donor posts food]) --> B[NGOs within 15 km alerted]
  B --> C{NGO requests?}
  C -- No, deadline passes --> X([Expired])
  C -- Yes --> D{Donor accepts?}
  D -- Declines all --> C
  D -- Accepts one --> E[Pickup opened, volunteers alerted]
  E --> F[Volunteer claims]
  F --> G[Picked up]
  G --> H[Delivered]
  H --> I([Impact updated])
```

### 6.4 Sequence diagram (request → delivery)
```mermaid
sequenceDiagram
  actor D as Donor
  actor N as NGO
  actor V as Volunteer
  participant UI as React App
  participant API as FastAPI
  participant DB as Supabase
  D->>UI: Post food
  UI->>API: POST /donations (JWT)
  API->>DB: verify token, insert donation, notify nearby NGOs
  N->>UI: Request food
  UI->>API: POST /donations/{id}/request
  API->>DB: insert request, notify donor
  D->>API: POST /donations/requests/{id}/accept
  API->>DB: accept, reject others, create pickup, notify volunteers
  V->>API: POST /volunteer/pickups/{id}/claim
  API->>DB: conditional update (status=open)
  V->>API: POST .../status picked_up, then delivered
  API->>DB: update pickup + donation, notify donor and NGO
```

### 6.5 ER diagram
```mermaid
erDiagram
  PROFILES ||--o{ DONATIONS : posts
  DONATIONS ||--o{ DONATION_REQUESTS : receives
  PROFILES ||--o{ DONATION_REQUESTS : sends
  DONATIONS ||--o| PICKUPS : has
  PROFILES ||--o{ PICKUPS : "ngo / volunteer"
  PROFILES ||--o{ NOTIFICATIONS : gets
  PROFILES ||--o{ REPORTS : files
  DONATIONS ||--o{ REPORTS : about
  PROFILES { uuid id PK  text role  bool is_verified  float lat  float lng }
  DONATIONS { uuid id PK  uuid donor_id FK  text status  timestamptz pickup_deadline }
  DONATION_REQUESTS { uuid id PK  uuid donation_id FK  uuid ngo_id FK  text status }
  PICKUPS { uuid id PK  uuid donation_id FK  uuid ngo_id FK  uuid volunteer_id FK  text status }
  NOTIFICATIONS { uuid id PK  uuid user_id FK  bool is_read }
  REPORTS { uuid id PK  uuid reporter_id FK  text status }
```

## 7. System architecture
React SPA → (HTTPS, JWT) → FastAPI → Supabase PostgreSQL / Storage; login handled by Supabase Auth; APScheduler runs inside FastAPI.
Layers: **Presentation** (React pages/components) · **Application** (FastAPI routers + services) · **Data** (Supabase). Location matching uses the Haversine formula.

### API summary
| Area | Endpoints |
|---|---|
| Auth | POST /auth/register · GET/PUT /auth/me |
| Donations | POST /donations/upload-image · POST /donations · GET /donations/mine · GET /donations/nearby · POST /donations/{id}/request · GET /donations/{id}/requests · POST /donations/requests/{id}/accept\|reject · POST /donations/{id}/cancel |
| NGO | GET /ngo/requests · GET /ngo/pickups |
| Volunteer | GET /volunteer/open · GET /volunteer/pickups · POST /volunteer/pickups/{id}/claim · POST /volunteer/pickups/{id}/status |
| Admin | GET /admin/stats · GET /admin/users · PATCH /admin/users/{id}/verify\|active · GET /admin/donations · POST /admin/donations/{id}/cancel · GET /admin/reports · POST /admin/reports/{id}/resolve |
| Common | GET /notifications · POST /notifications/read-all · POST /notifications/{id}/read · POST /reports · GET /impact |

## 8. Risk analysis
| # | Risk | Prob. | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Unsafe / spoiled food donated | Medium | High | Deadline mandatory, notes field, report issue, admin can cancel/deactivate |
| R2 | Fake accounts | Medium | High | Admin verification, registration number |
| R3 | Free-tier limits (Supabase pause, Render sleep) | Medium | Medium | Open project before demo; keep local run as backup |
| R4 | Schedule slips | Medium | Medium | Sprints, MVP first, buffer in week 8 |
| R5 | Data leak (service key exposed) | Low | High | Key only in backend `.env`, `.gitignore` |
| R6 | Wrong GPS / location | Medium | Medium | Map click to adjust, address field |
| R7 | Concurrent claims | Low | Medium | Conditional DB update |
| R8 | Team member unavailable | Low | Medium | Shared repo, documentation |

## 9. Testing

### 9.1 Automated tests (`backend/tests`, run `pytest -v`)
| ID | Test | Result |
|---|---|---|
| AT1 | Haversine same point = 0 | Pass |
| AT2 | Haversine Bengaluru–Mysuru ≈ 126 km | Pass |
| AT3 | Haversine symmetric | Pass |
| AT4 | Health endpoint returns running | Pass |
| AT5 | All protected endpoints return 401 without token | Pass |
| AT6 | Registering with role `admin` rejected (422) | Pass |
| AT7 | Short password rejected (422) | Pass |

Frontend production build (`npm run build`): successful.

### 9.2 Manual test cases (execute against your Supabase project and record results)
| ID | Scenario | Steps | Expected | Actual | Pass/Fail |
|---|---|---|---|---|---|
| TC1 | Donor registration | Register donor with map location | Account created, logged in, verification banner shown | | |
| TC2 | NGO registration without reg. no. | Leave registration number empty | Form blocks / API 400 | | |
| TC3 | Login wrong password | Enter wrong password | "Wrong email or password" | | |
| TC4 | Unverified donor posts | Post food before admin verifies | Error: waiting for verification | | |
| TC5 | Admin verifies donor | Users tab → Verify | Donor notified; can post | | |
| TC6 | Post donation | Fill all fields + image | Appears in My donations as *available* | | |
| TC7 | Past deadline | Choose past time | Error: deadline must be in the future | | |
| TC8 | Nearby matching | NGO radius 2 km vs 50 km | Far donation hidden at 2 km, shown at 50 km, nearest first | | |
| TC9 | Request food | NGO requests | Donor gets alert; status *requested* | | |
| TC10 | Accept request | Donor accepts one of two NGOs | Other NGO rejected + notified; pickup opens | | |
| TC11 | Role guard | Donor opens /admin | Redirected to /donor | | |
| TC12 | API guard | NGO token calls POST /donations | 403 | | |
| TC13 | Claim race | Two volunteers claim same pickup | One succeeds, other gets error | | |
| TC14 | Delivery flow | Picked up → Delivered | Statuses update on donor/NGO screens; history shows entry | | |
| TC15 | Skipping status | Try deliver before pickup (API) | 400 | | |
| TC16 | Expiry | Deadline 2 min ahead, wait | Warning alert, then *expired* | | |
| TC17 | Impact | After delivery | Meals/kg counters increase | | |
| TC18 | Report issue | Submit report; admin resolves | Admin sees it; reporter notified | | |
| TC19 | Deactivate user | Admin deactivates donor | Donor gets 403 on next request | | |
| TC20 | Responsive | Open at 375 px width | No horizontal scrolling, usable nav | | |

### 9.3 Test report template
Date: ____ · Tester: ____ · Environment: local / deployed · Total cases: 27 (7 automated + 20 manual) · Passed: __ · Failed: __ · Defects found: __ · Defects fixed: __ · Conclusion: ____.

## 10. Conclusion and future enhancements
FoodBridge delivers a working end-to-end platform that connects donors, NGOs and volunteers, applies location-based matching, enforces role-based security and measures impact, using only free technologies. It demonstrates requirement analysis, UML-based design, Agile development, layered architecture, testing and risk management.

**Future enhancements:** email/SMS/push notifications; Supabase Realtime instead of polling; route optimisation for volunteers; food-safety checklist and photo verification; multi-language UI; ratings and trust scores; recurring donations from supermarkets; PWA/mobile app; analytics on waste trends; CO₂ savings estimate.

## 11. Viva quick answers
- **Why FastAPI?** Fast, async, automatic validation (Pydantic) and `/docs` for testing.
- **Why Supabase?** Hosted PostgreSQL + Auth + Storage on a free tier.
- **How is auth secured?** Supabase issues JWT; FastAPI verifies it each request, loads role, checks `require_role`.
- **What is RLS?** Row Level Security restricts DB rows per policy; we enable it with no public policy so only the backend can access data.
- **How does matching work?** Haversine distance between NGO and donation coordinates, filtered by radius, sorted ascending.
- **How do you prevent double pickup?** Update with `WHERE status='open'`; zero rows updated means someone else claimed.
- **Why Agile?** Incremental delivery, feedback, handles changing requirements.
- **Why Leaflet?** Free, no billing, open data from OpenStreetMap.
