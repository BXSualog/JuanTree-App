<template>
  <div class="admin-shell">
    <aside class="admin-sidebar">
      <div class="admin-sidebar__brand">
        <BrandLogo size="md" variant="inverted" />
        <p class="admin-sidebar__tagline">{{ viewShortLabel }} dashboard</p>
      </div>

      <nav class="admin-sidebar__nav">
        <RouterLink
          v-for="item in visibleNavItems"
          :key="item.to"
          :to="item.to"
          class="admin-nav-item"
          :class="{ 'admin-nav-item--active': isActive(item) }"
        >
          <span class="admin-nav-item__icon">
            <component :is="item.icon" :size="17" :stroke-width="2" />
          </span>
          <span class="admin-nav-item__label">{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="admin-sidebar__footer">
        <RouterLink
          v-if="showInvestorCta"
          to="/dashboard/investors"
          class="admin-sidebar__cta"
        >
          <Ticket :size="15" :stroke-width="2.5" />
          New investor code
        </RouterLink>
        <div class="admin-sidebar__meta">
          <button type="button" class="admin-sidebar__meta-btn">
            <Settings :size="13" />
            Settings
          </button>
          <button type="button" class="admin-sidebar__meta-btn">
            <HelpCircle :size="13" />
            Support
          </button>
        </div>
      </div>
    </aside>

    <div class="admin-main">
      <header class="admin-mobile-bar lg:hidden">
        <div class="admin-mobile-bar__brand">
          <BrandLogo size="sm" variant="inverted" />
          <span class="admin-mobile-bar__badge">{{ viewShortLabel }}</span>
        </div>
        <div class="admin-mobile-bar__actions">
          <button type="button" class="admin-mobile-bar__icon-btn" aria-label="Notifications">
            <Bell :size="18" />
          </button>
          <button
            type="button"
            class="admin-mobile-bar__menu"
            :class="{ 'admin-mobile-bar__menu--open': mobileOpen }"
            aria-label="Menu"
            @click="mobileOpen = !mobileOpen"
          >
            <Menu v-if="!mobileOpen" :size="20" />
            <X v-else :size="20" />
          </button>
        </div>
      </header>

      <header class="admin-header hidden lg:flex">
        <div class="admin-header__search">
          <Search :size="16" class="admin-header__search-icon" />
          <input type="search" placeholder="Search users, plots, trees..." class="admin-header__search-input" />
        </div>

        <div class="admin-header__actions">
          <button type="button" class="admin-header__icon-btn" aria-label="Notifications">
            <Bell :size="18" />
            <span class="admin-header__notif-dot" />
          </button>

          <div class="admin-header__profile-wrap" ref="profileMenuRef">
            <button
              type="button"
              class="admin-header__profile"
              :aria-expanded="profileMenuOpen"
              aria-haspopup="menu"
              @click="profileMenuOpen = !profileMenuOpen"
            >
              <div class="admin-header__avatar">{{ initials }}</div>
              <div class="admin-header__profile-text">
                <p class="admin-header__name">{{ userName }}</p>
                <p class="admin-header__role">{{ activeViewLabel }}</p>
              </div>
              <ChevronDown
                :size="14"
                class="admin-header__profile-chevron"
                :class="{ 'admin-header__profile-chevron--open': profileMenuOpen }"
              />
            </button>

            <Transition name="profile-menu">
              <div
                v-if="profileMenuOpen"
                class="admin-profile-menu"
                role="menu"
                aria-label="Dashboard view"
              >
                <p class="admin-profile-menu__hint">Organize by role</p>
                <button
                  v-for="option in viewOptions"
                  :key="option.id"
                  type="button"
                  role="menuitem"
                  class="admin-profile-menu__item"
                  :class="{ 'admin-profile-menu__item--active': dashboardView === option.id }"
                  @click="selectView(option.id)"
                >
                  <span class="admin-profile-menu__item-label">{{ option.label }}</span>
                  <Check v-if="dashboardView === option.id" :size="14" class="admin-profile-menu__check" />
                </button>
              </div>
            </Transition>
          </div>

          <button type="button" class="admin-header__logout" @click="logout">
            <LogOut :size="15" />
            <span>Log out</span>
          </button>
        </div>
      </header>

      <main class="admin-content">
        <RouterView />
      </main>
    </div>

    <Transition name="mobile-drawer">
      <div v-if="mobileOpen" class="admin-mobile-drawer lg:hidden">
        <div class="admin-mobile-drawer__backdrop" @click="mobileOpen = false" />
        <aside class="admin-mobile-drawer__panel">
          <div class="admin-mobile-drawer__head">
            <div class="admin-mobile-drawer__profile">
              <div class="admin-mobile-drawer__avatar">{{ initials }}</div>
              <div>
                <p class="admin-mobile-drawer__name">{{ userName }}</p>
                <p class="admin-mobile-drawer__role">{{ activeViewLabel }}</p>
              </div>
            </div>
            <button type="button" class="admin-mobile-drawer__close" aria-label="Close menu" @click="mobileOpen = false">
              <X :size="20" />
            </button>
          </div>

          <div class="admin-mobile-drawer__views">
            <p class="admin-mobile-drawer__views-hint">Organize by role</p>
            <div class="admin-mobile-drawer__views-list">
              <button
                v-for="option in viewOptions"
                :key="option.id"
                type="button"
                class="admin-mobile-drawer__view-btn"
                :class="{ 'admin-mobile-drawer__view-btn--active': dashboardView === option.id }"
                @click="selectView(option.id)"
              >
                {{ option.label }}
              </button>
            </div>
          </div>

          <nav class="admin-mobile-drawer__nav">
            <RouterLink
              v-for="item in visibleNavItems"
              :key="item.to"
              :to="item.to"
              class="admin-nav-item"
              :class="{ 'admin-nav-item--active': isActive(item) }"
              @click="mobileOpen = false"
            >
              <span class="admin-nav-item__icon">
                <component :is="item.icon" :size="17" :stroke-width="2" />
              </span>
              <span class="admin-nav-item__label">{{ item.label }}</span>
            </RouterLink>
          </nav>

          <div class="admin-mobile-drawer__footer">
            <RouterLink
              v-if="showInvestorCta"
              to="/dashboard/investors"
              class="admin-sidebar__cta"
              @click="mobileOpen = false"
            >
              <Ticket :size="15" :stroke-width="2.5" />
              New investor code
            </RouterLink>
            <button type="button" class="admin-mobile-drawer__logout" @click="logout">
              <LogOut :size="16" />
              Log out
            </button>
          </div>
        </aside>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import {
  Bell,
  Check,
  ChevronDown,
  Coins,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPinned,
  MapPin,
  Menu,
  Search,
  Settings,
  Stethoscope,
  Ticket,
  TreeDeciduous,
  Users,
  UserCog,
  X,
} from "lucide-vue-next";
import BrandLogo from "@/components/BrandLogo.vue";
import { clearAdminSession, getAdminUser } from "@/lib/auth";

type DashboardView = "admin" | "co-planter" | "steward" | "regulars";

type NavItem = { to: string; name: string; label: string; icon: Component };

const VIEW_STORAGE_KEY = "aquillarai.admin.dashboardView";

const route = useRoute();
const router = useRouter();
const mobileOpen = ref(false);
const profileMenuOpen = ref(false);
const profileMenuRef = ref<HTMLElement | null>(null);

const viewOptions: Array<{ id: DashboardView; label: string }> = [
  { id: "admin", label: "Admin" },
  { id: "co-planter", label: "Co-Planter" },
  { id: "steward", label: "Steward" },
  { id: "regulars", label: "Regulars" },
];

function readStoredView(): DashboardView {
  try {
    const stored = sessionStorage.getItem(VIEW_STORAGE_KEY);
    if (stored === "admin" || stored === "co-planter" || stored === "steward" || stored === "regulars") {
      return stored;
    }
  } catch {
    /* ignore */
  }
  return "admin";
}

const dashboardView = ref<DashboardView>(readStoredView());

const userName = computed(() => getAdminUser()?.fullName ?? "Admin");
const initials = computed(() => {
  const parts = userName.value.split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return userName.value.slice(0, 2).toUpperCase();
});

const activeViewLabel = computed(() => {
  const option = viewOptions.find((item) => item.id === dashboardView.value);
  return option?.id === "admin" ? "Administrator" : `${option?.label} view`;
});

const viewShortLabel = computed(
  () => viewOptions.find((item) => item.id === dashboardView.value)?.label ?? "Admin",
);

const allNavItems: NavItem[] = [
  { to: "/dashboard", name: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/dashboard/investors", name: "investors", label: "Co-Planter Codes", icon: Ticket },
  { to: "/dashboard/users", name: "users", label: "Users", icon: Users },
  { to: "/dashboard/stewards", name: "stewards", label: "Stewards", icon: UserCog },
  { to: "/dashboard/plots", name: "plots", label: "Plots", icon: MapPinned },
  { to: "/dashboard/investments", name: "investments", label: "Investments", icon: Coins },
  { to: "/dashboard/trees", name: "trees", label: "Trees & Health", icon: TreeDeciduous },
  { to: "/dashboard/plant-doctor", name: "plant-doctor", label: "Dr Juan Scans", icon: Stethoscope },
  { to: "/dashboard/visits", name: "visits", label: "Field Visits", icon: MapPin },
  { to: "/dashboard/map", name: "map", label: "Map", icon: Globe },
];

const VIEW_NAV: Record<DashboardView, string[]> = {
  admin: ["dashboard", "users", "investments", "trees", "map"],
  "co-planter": ["investors", "plots", "investments", "map"],
  steward: ["stewards", "visits", "trees", "map"],
  regulars: ["plant-doctor"],
};

const visibleNavItems = computed(() => {
  const allowed = new Set(VIEW_NAV[dashboardView.value]);
  return allNavItems.filter((item) => allowed.has(item.name));
});

const showInvestorCta = computed(() => dashboardView.value === "co-planter");

function isActive(item: { to: string; name: string }) {
  if (item.name === "dashboard") return route.name === "dashboard";
  return route.name === item.name;
}

function selectView(view: DashboardView) {
  dashboardView.value = view;
  profileMenuOpen.value = false;
  try {
    sessionStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    /* ignore */
  }
}

function ensureRouteInView() {
  const allowedNames = VIEW_NAV[dashboardView.value];
  const allowed = new Set(allowedNames);
  const current = typeof route.name === "string" ? route.name : "";
  if (current && !allowed.has(current)) {
    const fallback = allowedNames[0] ?? "dashboard";
    router.replace({ name: fallback });
  }
}

function logout() {
  clearAdminSession();
  router.replace({ name: "login" });
}

function closeMobileOnDesktop() {
  if (window.innerWidth >= 1024) mobileOpen.value = false;
}

function onDocumentClick(event: MouseEvent) {
  const el = profileMenuRef.value;
  if (!el) return;
  if (!el.contains(event.target as Node)) profileMenuOpen.value = false;
}

watch(dashboardView, () => {
  ensureRouteInView();
});

onMounted(() => {
  closeMobileOnDesktop();
  ensureRouteInView();
  window.addEventListener("resize", closeMobileOnDesktop);
  document.addEventListener("click", onDocumentClick);
});

onUnmounted(() => {
  window.removeEventListener("resize", closeMobileOnDesktop);
  document.removeEventListener("click", onDocumentClick);
});
</script>

<style scoped>
.admin-shell {
  display: flex;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: var(--jt-surface);
}

/* ── Dark sidebar ── */
.admin-sidebar {
  display: none;
  width: 16rem;
  flex-shrink: 0;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  background: linear-gradient(185deg, #0d221a 0%, #132e24 70%, #07120d 100%);
  border-right: 1px solid rgba(255, 255, 255, 0.05);
  box-shadow: 6px 0 28px rgba(0, 0, 0, 0.15);
}
@media (min-width: 1024px) {
  .admin-sidebar {
    display: flex;
  }
}

.admin-sidebar__brand {
  padding: 1.75rem 1.25rem 1.25rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.admin-sidebar__tagline {
  margin: 0.5rem 0 0 2.6rem;
  font-size: 0.7rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.35);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.admin-sidebar__nav {
  flex: 1;
  padding: 1.25rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  overflow-y: auto;
}

.admin-nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.85rem;
  border-radius: var(--jt-radius);
  font-size: 0.85rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.55);
  text-decoration: none;
  transition: var(--transition-smooth);
}
.admin-nav-item:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.04);
  transform: translateX(3px);
}
.admin-nav-item--active {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.06);
  box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.05);
}
.admin-nav-item--active::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0.5rem;
  bottom: 0.5rem;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: var(--jt-green-bright);
  box-shadow: 0 0 8px var(--jt-green-bright);
}
.admin-nav-item__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  flex-shrink: 0;
  opacity: 0.7;
  transition: var(--transition-smooth);
}
.admin-nav-item:hover .admin-nav-item__icon {
  opacity: 1;
  color: #ffffff;
}
.admin-nav-item--active .admin-nav-item__icon {
  opacity: 1;
  color: var(--jt-mint-deep);
  filter: drop-shadow(0 0 4px rgba(82, 183, 136, 0.4));
}
.admin-nav-item__label {
  line-height: 1.2;
}

.admin-sidebar__footer {
  padding: 1.25rem 0.75rem 1.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}
.admin-sidebar__cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.75rem 1rem;
  border-radius: var(--jt-radius);
  background: linear-gradient(135deg, var(--jt-green-bright) 0%, var(--jt-green-light) 50%, var(--jt-green) 100%);
  color: white;
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 4px 12px rgba(82, 183, 136, 0.22);
  transition: var(--transition-smooth);
}
.admin-sidebar__cta:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(82, 183, 136, 0.35);
}
.admin-sidebar__cta:active {
  transform: translateY(0);
}
.admin-sidebar__meta {
  display: flex;
  gap: 1rem;
  margin-top: 1rem;
  padding: 0 0.5rem;
}
.admin-sidebar__cta + .admin-sidebar__meta {
  margin-top: 1rem;
}
.admin-sidebar__footer > .admin-sidebar__meta:first-child {
  margin-top: 0;
}
.admin-sidebar__meta-btn {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  background: none;
  border: none;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.3);
  cursor: pointer;
  padding: 0.25rem 0;
  transition: var(--transition-smooth);
}
.admin-sidebar__meta-btn:hover {
  color: rgba(255, 255, 255, 0.7);
}

/* ── Main ── */
.admin-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--jt-surface);
}

.admin-header {
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 2.5rem;
  border-bottom: 1px solid var(--jt-border);
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(12px);
  flex-shrink: 0;
  z-index: 20;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.01);
}
@media (min-width: 1024px) {
  .admin-header {
    display: flex;
  }
}

.admin-header__search {
  position: relative;
  flex: 1;
  max-width: 24rem;
}
.admin-header__search-icon {
  position: absolute;
  left: 0.85rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--jt-sage-muted);
  pointer-events: none;
}
.admin-header__search-input {
  width: 100%;
  padding: 0.65rem 1rem 0.65rem 2.5rem;
  border-radius: var(--jt-radius);
  border: 1px solid var(--jt-border-strong);
  background: var(--jt-surface);
  font-size: 0.85rem;
  color: var(--jt-green-dark);
  outline: none;
  transition: var(--transition-smooth);
}
.admin-header__search-input:focus {
  border-color: var(--jt-green-bright);
  background: white;
  box-shadow: 0 0 0 4px rgba(82, 183, 136, 0.12), inset 0 1px 2px rgba(0, 0, 0, 0.02);
}

.admin-header__actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.admin-header__icon-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: var(--jt-radius);
  border: 1px solid var(--jt-border);
  background: white;
  color: var(--jt-sage);
  cursor: pointer;
  transition: var(--transition-smooth);
}
.admin-header__icon-btn:hover {
  color: var(--jt-green);
  border-color: var(--jt-green-light);
  background: var(--jt-surface);
  transform: translateY(-1px);
}
.admin-header__notif-dot {
  position: absolute;
  top: 0.4rem;
  right: 0.4rem;
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background: #f59e0b;
  border: 2px solid white;
  box-shadow: 0 0 8px #f59e0b;
}

.admin-header__profile-wrap {
  position: relative;
  padding-left: 0.75rem;
  border-left: 1px solid var(--jt-border);
}
.admin-header__profile {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.25rem 0.4rem 0.25rem 0.25rem;
  margin: 0;
  border: none;
  border-radius: var(--jt-radius);
  background: transparent;
  cursor: pointer;
  transition: var(--transition-smooth);
}
.admin-header__profile:hover {
  background: var(--jt-surface);
}
.admin-header__profile:focus-visible {
  outline: 2px solid var(--jt-green-bright);
  outline-offset: 2px;
}
.admin-header__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: var(--jt-radius);
  background: linear-gradient(135deg, var(--jt-green-bright), var(--jt-green));
  color: white;
  font-size: 0.75rem;
  font-weight: 700;
  border: 1.5px solid rgba(255, 255, 255, 0.25);
  box-shadow: 0 2px 8px rgba(45, 106, 79, 0.2);
}
.admin-header__profile-text {
  display: none;
  text-align: left;
}
@media (min-width: 640px) {
  .admin-header__profile-text {
    display: block;
  }
}
.admin-header__name {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--jt-green-dark);
  line-height: 1.2;
}
.admin-header__role {
  margin: 0;
  font-size: 0.68rem;
  color: var(--jt-sage-muted);
}
.admin-header__profile-chevron {
  display: none;
  color: var(--jt-sage-muted);
  transition: transform 0.2s ease;
  flex-shrink: 0;
}
@media (min-width: 640px) {
  .admin-header__profile-chevron {
    display: block;
  }
}
.admin-header__profile-chevron--open {
  transform: rotate(180deg);
}

.admin-profile-menu {
  position: absolute;
  top: calc(100% + 0.5rem);
  right: 0;
  z-index: 40;
  min-width: 11.5rem;
  padding: 0.4rem;
  border-radius: 0.75rem;
  border: 1px solid var(--jt-border);
  background: white;
  box-shadow: 0 12px 32px rgba(7, 18, 14, 0.12), 0 2px 8px rgba(7, 18, 14, 0.06);
}
.admin-profile-menu__hint {
  margin: 0;
  padding: 0.35rem 0.65rem 0.45rem;
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--jt-sage-muted);
}
.admin-profile-menu__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  padding: 0.55rem 0.65rem;
  border: none;
  border-radius: 0.5rem;
  background: transparent;
  color: var(--jt-green-dark);
  font-size: 0.82rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: var(--transition-smooth);
}
.admin-profile-menu__item:hover {
  background: var(--jt-surface);
}
.admin-profile-menu__item--active {
  background: rgba(82, 183, 136, 0.12);
  color: var(--jt-green);
}
.admin-profile-menu__check {
  color: var(--jt-green-bright);
  flex-shrink: 0;
}

.profile-menu-enter-active,
.profile-menu-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.profile-menu-enter-from,
.profile-menu-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.admin-header__logout {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.5rem 0.85rem;
  border-radius: var(--jt-radius);
  border: 1px solid #fee2e2;
  background: #fff5f5;
  color: #dc2626;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: var(--transition-smooth);
}
.admin-header__logout span {
  display: none;
}
@media (min-width: 768px) {
  .admin-header__logout span {
    display: inline;
  }
}
.admin-header__logout:hover {
  background: #dc2626;
  color: white;
  border-color: #dc2626;
  box-shadow: 0 4px 12px rgba(220, 38, 38, 0.2);
  transform: translateY(-1px);
}

.admin-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

/* ── Mobile ── */
.admin-mobile-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1.25rem;
  background: linear-gradient(135deg, #0d221a 0%, #132e24 100%);
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.15);
  flex-shrink: 0;
  z-index: 25;
}
@media (min-width: 1024px) {
  .admin-mobile-bar {
    display: none !important;
  }
}
.admin-mobile-bar__brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
}
.admin-mobile-bar__badge {
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.55);
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
}
.admin-mobile-bar__actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}
.admin-mobile-bar__icon-btn,
.admin-mobile-bar__menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.375rem;
  height: 2.375rem;
  border-radius: var(--jt-radius);
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.9);
  cursor: pointer;
  transition: var(--transition-smooth);
}
.admin-mobile-bar__icon-btn:hover,
.admin-mobile-bar__menu:hover {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.2);
}
.admin-mobile-bar__menu--open {
  background: rgba(149, 213, 178, 0.18);
  border-color: rgba(149, 213, 178, 0.3);
  color: #d8f3dc;
}

.admin-mobile-drawer {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
}
@media (min-width: 1024px) {
  .admin-mobile-drawer {
    display: none !important;
  }
}
.admin-mobile-drawer__backdrop {
  position: absolute;
  inset: 0;
  background: rgba(7, 18, 14, 0.55);
  backdrop-filter: blur(5px);
}
.admin-mobile-drawer__panel {
  position: relative;
  width: min(18rem, 82vw);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #0d221a 0%, #132e24 100%);
  box-shadow: 8px 0 32px rgba(0, 0, 0, 0.25);
  z-index: 1;
}
.admin-mobile-drawer__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.5rem 1rem 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.admin-mobile-drawer__profile {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
}
.admin-mobile-drawer__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: var(--jt-radius);
  background: linear-gradient(135deg, #52b788, #40916c);
  color: white;
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
}
.admin-mobile-drawer__name {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: white;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.admin-mobile-drawer__role {
  margin: 0.15rem 0 0;
  font-size: 0.68rem;
  color: rgba(255, 255, 255, 0.4);
}
.admin-mobile-drawer__views {
  padding: 0.85rem 0.75rem 0.25rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.admin-mobile-drawer__views-hint {
  margin: 0 0 0.5rem 0.35rem;
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.35);
}
.admin-mobile-drawer__views-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.admin-mobile-drawer__view-btn {
  padding: 0.4rem 0.65rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.55);
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: var(--transition-smooth);
}
.admin-mobile-drawer__view-btn:hover {
  color: white;
  border-color: rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.08);
}
.admin-mobile-drawer__view-btn--active {
  color: #d8f3dc;
  border-color: rgba(82, 183, 136, 0.4);
  background: rgba(82, 183, 136, 0.18);
}
.admin-mobile-drawer__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: var(--jt-radius);
  border: none;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.6);
  cursor: pointer;
  flex-shrink: 0;
  transition: var(--transition-smooth);
}
.admin-mobile-drawer__close:hover {
  background: rgba(255, 255, 255, 0.12);
  color: white;
}

.admin-mobile-drawer__nav {
  flex: 1;
  padding: 1rem 0.75rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.admin-mobile-drawer__footer {
  padding: 1.25rem 0.75rem 1.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.admin-mobile-drawer__logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.75rem 1rem;
  border-radius: var(--jt-radius);
  border: 1px solid rgba(239, 68, 68, 0.3);
  background: rgba(239, 68, 68, 0.1);
  color: #fca5a5;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: var(--transition-smooth);
}
.admin-mobile-drawer__logout:hover {
  background: rgba(239, 68, 68, 0.2);
  color: white;
  border-color: rgba(239, 68, 68, 0.4);
}

/* Drawer slide animation */
.mobile-drawer-enter-active .admin-mobile-drawer__panel,
.mobile-drawer-leave-active .admin-mobile-drawer__panel {
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}
.mobile-drawer-enter-active .admin-mobile-drawer__backdrop,
.mobile-drawer-leave-active .admin-mobile-drawer__backdrop {
  transition: opacity 0.28s ease;
}
.mobile-drawer-enter-from .admin-mobile-drawer__panel,
.mobile-drawer-leave-to .admin-mobile-drawer__panel {
  transform: translateX(-100%);
}
.mobile-drawer-enter-from .admin-mobile-drawer__backdrop,
.mobile-drawer-leave-to .admin-mobile-drawer__backdrop {
  opacity: 0;
}
</style>
