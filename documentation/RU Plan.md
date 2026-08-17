# Regular User (USER Role) — Completion Plan

**Demo account:** `user@aquillarai.ph` / `Demo1234!`  
**Scope:** Mobile app — Plant Doctor only (see `Users.txt`)

Regular users land on the **Plant Doctor hub** after login. They do not get investor portfolio, steward field ops, or grove map access unless they redeem an investor access code.

---

## What's already in place

| Area | Status |
|------|--------|
| **Auth** | Login, signup (creates `USER`), 7-day session |
| **Home** | Plant Doctor hub (`plant-doctor.tsx`) — stats, weather, Dr. Juan CTA |
| **Dr. Juan** | Camera scan + gallery upload, two-step Aquilaria (leaf → bark) |
| **Scan history** | Local storage, server sync, offline queue + manual sync |
| **Field tools** | Native Images, Crop Intelligence (Aquilaria), Inoculation AI |
| **Inoculation AI** | Uses **scan history**, not investment/plot trees |
| **Upgrade path** | Investor access code redemption at bottom of hub |
| **Logout** | Soft modal from header |

---

## Still needs to be completed

### 1. Account & profile (biggest UX gap)

Regular users have **no profile screen** — only a logout button in the header.

Missing compared with investor/steward:

- **Edit profile** (stubbed everywhere as "coming soon")
- **Notification preferences** (same stub)
- **Become a Steward** (only linked from investor profile, not from the regular user hub)
- **Notifications bell** (Plant Doctor hub doesn't use `NotificationSheet`; feed is still mock data)

### 2. Plant Doctor — QA & accuracy

Manual checklist from `Testing procedures.txt` section **B** still needs to be run end-to-end:

- [ ] Tree gate — reject non-tree photos
- [ ] Subject isolation — background ignored
- [ ] Tree part detection (`leaf` vs `bark`)
- [ ] Disease precision (chlorosis vs necrosis, etc.)
- [ ] Clinical treatment plans on results
- [ ] Two-step Aquilaria flow + scan persistence when logged in
- [ ] Admin feedback loop (label scans for retraining)

**ML pipeline** (section C) is also unfinished:

- Priority 1: Train on real Aquilaria leaf diseases (APDD dataset)
- Priority 2: Tree-part classifier
- Priority 3: Retrain from admin-labeled field scans

Until that work is done, disease detection may still rely on **bootstrap/synthetic data**.

### 3. Field tools — partial / preview modules

From Crop Intelligence (`species-hub.tsx`):

- **Aquilaria** — live, but stats are **hardcoded demo numbers** (124 trees, 68% inoculated)
- **Ylang-ylang** — `live: false`, "Module Preview" banner only
- **Vetiver** — `live: false`, static preview UI

Inoculation AI for regular users also depends on having **Aquilaria scans** first — empty until they scan.

### 4. Deployment for real testers

From `Testing procedures.txt`:

- **Hosted API + DB** (no production deploy config in repo yet)
- **EAS preview APK** with `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_AI_URL` baked in
- AI service on port 8000 (or hosted URL) — **Dr. Juan won't work without it**

### 5. Intentionally out of scope (not bugs)

These are **by design** for regular users, not missing work:

- Grove map / portfolio / investor tabs
- Messages with stewards
- Steward tools (quick visit, tree tag lookup, measure tree)

---

## Suggested priority order

1. **Run the Plant Doctor manual test checklist** (section B) with `user@aquillarai.ph`
2. **Add a regular-user profile screen** — edit profile, steward apply, notifications, about/legal (mirror investor profile, minus portfolio)
3. **Wire real notifications** (replace mock feed in `NotificationSheet.tsx`)
4. **ML training** (APDD + tree-part) for better scan accuracy
5. **Hosted demo + preview APK** if handing off to non-technical testers

---

## Quick test path

```
Login: user@aquillarai.ph / Demo1234!
→ Plant Doctor hub
→ Dr. Juan (tree-check → scan)
→ Recent scans + Inoculation AI (after Aquilaria scan)
→ Investor code: INVEST-2026-DEMO (optional upgrade)
```

---

## Key files

| File | Purpose |
|------|---------|
| `apps/mobile/app/(app)/plant-doctor.tsx` | Regular user home hub |
| `apps/mobile/lib/roleRouting.ts` | Routes `USER` → Plant Doctor |
| `apps/mobile/lib/inoculationUserTrees.ts` | Scan-based Inoculation AI trees |
| `apps/mobile/constants/fieldTools.ts` | Field tools grid |
| `apps/api/src/routes/auth.ts` | Signup (`USER`) + investor code redemption |
| `documentation/Testing procedures.txt` | Plant Doctor QA checklist |
| `documentation/Users.txt` | Demo credentials |

---

## Investor upgrade

Regular users can unlock investor features via access code on the Plant Doctor hub:

| Code | Notes |
|------|-------|
| `INVEST-2026-DEMO` | Any regular user |
| `INVEST-BRYNN-01` | Email-bound to `brynn@example.com` |

After redemption, role changes to `INVESTOR` and the app routes to the investor dashboard.
