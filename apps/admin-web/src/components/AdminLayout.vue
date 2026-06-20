<template>
  <div class="admin-shell">
    <aside class="admin-sidebar">
      <div class="admin-sidebar__brand">
        <BrandLogo size="md" variant="inverted" />
        <p class="admin-sidebar__tagline">Admin dashboard</p>
      </div>

      <nav class="admin-sidebar__nav">
        <RouterLink
          v-for="item in navItems"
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
        <RouterLink to="/dashboard/investors" class="admin-sidebar__cta">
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
          <span class="admin-mobile-bar__badge">Admin</span>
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

          <div class="admin-header__profile">
            <div class="admin-header__avatar">{{ initials }}</div>
            <div class="admin-header__profile-text">
              <p class="admin-header__name">{{ userName }}</p>
              <p class="admin-header__role">Administrator</p>
            </div>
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
                <p class="admin-mobile-drawer__role">Administrator</p>
              </div>
            </div>
            <button type="button" class="admin-mobile-drawer__close" aria-label="Close menu" @click="mobileOpen = false">
              <X :size="20" />
            </button>
          </div>

          <nav class="admin-mobile-drawer__nav">
            <RouterLink
              v-for="item in navItems"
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
            <RouterLink to="/dashboard/investors" class="admin-sidebar__cta" @click="mobileOpen = false">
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
import { computed, onMounted, onUnmounted, ref } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import {
  Bell,
  ClipboardList,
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

const route = useRoute();
const router = useRouter();
const mobileOpen = ref(false);

const userName = computed(() => getAdminUser()?.fullName ?? "Admin");
const initials = computed(() => {
  const parts = userName.value.split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return userName.value.slice(0, 2).toUpperCase();
});

const navItems: Array<{ to: string; name: string; label: string; icon: Component }> = [
  { to: "/dashboard", name: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/dashboard/investors", name: "investors", label: "Investor Codes", icon: Ticket },
  { to: "/dashboard/users", name: "users", label: "Users", icon: Users },
  { to: "/dashboard/steward-applications", name: "steward-applications", label: "Steward Apps", icon: ClipboardList },
  { to: "/dashboard/stewards", name: "stewards", label: "Stewards", icon: UserCog },
  { to: "/dashboard/plots", name: "plots", label: "Plots", icon: MapPinned },
  { to: "/dashboard/investments", name: "investments", label: "Investments", icon: Coins },
  { to: "/dashboard/trees", name: "trees", label: "Trees & Health", icon: TreeDeciduous },
  { to: "/dashboard/plant-doctor", name: "plant-doctor", label: "Dr Juan Scans", icon: Stethoscope },
  { to: "/dashboard/visits", name: "visits", label: "Field Visits", icon: MapPin },
  { to: "/dashboard/map", name: "map", label: "Map", icon: Globe },
];

function isActive(item: { to: string; name: string }) {
  if (item.name === "dashboard") return route.name === "dashboard";
  return route.name === item.name;
}

function logout() {
  clearAdminSession();
  router.replace({ name: "login" });
}

function closeMobileOnDesktop() {
  if (window.innerWidth >= 1024) mobileOpen.value = false;
}

onMounted(() => {
  closeMobileOnDesktop();
  window.addEventListener("resize", closeMobileOnDesktop);
});

onUnmounted(() => {
  window.removeEventListener("resize", closeMobileOnDesktop);
});
</script>

<style scoped>
.admin-shell {
  display: flex;
  min-height: 100vh;
  background: var(--jt-surface);
}

/* ── Dark sidebar ── */
.admin-sidebar {
  display: none;
  width: 16rem;
  flex-shrink: 0;
  flex-direction: column;
  background: linear-gradient(180deg, #1b4332 0%, #152f25 100%);
  box-shadow: 4px 0 32px -8px rgba(0, 0, 0, 0.18);
}
@media (min-width: 1024px) {
  .admin-sidebar {
    display: flex;
  }
}

.admin-sidebar__brand {
  padding: 1.5rem 1.25rem 1.25rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.admin-sidebar__tagline {
  margin: 0.5rem 0 0 2.6rem;
  font-size: 0.7rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.45);
  letter-spacing: 0.02em;
}

.admin-sidebar__nav {
  flex: 1;
  padding: 1rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  overflow-y: auto;
}

.admin-nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.6rem 0.8rem;
  border-radius: 0.65rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.62);
  text-decoration: none;
  transition: color 0.15s, background 0.15s;
}
.admin-nav-item:hover {
  color: rgba(255, 255, 255, 0.92);
  background: rgba(255, 255, 255, 0.06);
}
.admin-nav-item--active {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.1);
}
.admin-nav-item--active::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0.45rem;
  bottom: 0.45rem;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: #95d5b2;
}
.admin-nav-item__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  flex-shrink: 0;
  opacity: 0.85;
}
.admin-nav-item--active .admin-nav-item__icon {
  opacity: 1;
  color: #b7e4c7;
}
.admin-nav-item__label {
  line-height: 1.2;
}

.admin-sidebar__footer {
  padding: 1rem 0.75rem 1.25rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.admin-sidebar__cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  width: 100%;
  padding: 0.7rem 1rem;
  border-radius: 0.65rem;
  background: linear-gradient(135deg, #52b788 0%, #40916c 100%);
  color: white;
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  transition: transform 0.15s, box-shadow 0.2s;
}
.admin-sidebar__cta:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
}
.admin-sidebar__meta {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.875rem;
  padding: 0 0.25rem;
}
.admin-sidebar__meta-btn {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  background: none;
  border: none;
  font-size: 0.7rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.38);
  cursor: pointer;
  padding: 0.15rem 0;
  transition: color 0.2s;
}
.admin-sidebar__meta-btn:hover {
  color: rgba(255, 255, 255, 0.7);
}

/* ── Main ── */
.admin-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--jt-surface);
}

.admin-header {
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.875rem 2rem;
  border-bottom: 1px solid var(--jt-border);
  background: white;
  position: sticky;
  top: 0;
  z-index: 20;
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
  padding: 0.6rem 1rem 0.6rem 2.35rem;
  border-radius: 0.65rem;
  border: 1px solid var(--jt-border);
  background: var(--jt-surface);
  font-size: 0.8125rem;
  color: var(--jt-green-dark);
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.admin-header__search-input:focus {
  border-color: var(--jt-green-bright);
  background: white;
  box-shadow: 0 0 0 3px rgba(82, 183, 136, 0.12);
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
  width: 2.125rem;
  height: 2.125rem;
  border-radius: 0.6rem;
  border: 1px solid var(--jt-border);
  background: white;
  color: var(--jt-sage);
  cursor: pointer;
  transition: all 0.2s;
}
.admin-header__icon-btn:hover {
  color: var(--jt-green);
  border-color: var(--jt-border-strong);
  background: var(--jt-surface);
}
.admin-header__notif-dot {
  position: absolute;
  top: 0.35rem;
  right: 0.35rem;
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 50%;
  background: #f59e0b;
  border: 1.5px solid white;
}

.admin-header__profile {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding-left: 0.5rem;
  border-left: 1px solid var(--jt-border);
}
.admin-header__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.125rem;
  height: 2.125rem;
  border-radius: 0.6rem;
  background: linear-gradient(135deg, var(--jt-green-light), var(--jt-green));
  color: white;
  font-size: 0.7rem;
  font-weight: 700;
}
.admin-header__profile-text {
  display: none;
}
@media (min-width: 640px) {
  .admin-header__profile-text {
    display: block;
  }
}
.admin-header__name {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--jt-green-dark);
  line-height: 1.2;
}
.admin-header__role {
  margin: 0;
  font-size: 0.65rem;
  color: var(--jt-sage-muted);
}

.admin-header__logout {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.7rem;
  border-radius: 0.6rem;
  border: 1px solid #fecaca;
  background: white;
  color: #dc2626;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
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
  background: #fef2f2;
}

.admin-content {
  flex: 1;
  overflow: auto;
}

/* ── Mobile ── */
.admin-mobile-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  background: linear-gradient(135deg, #1b4332 0%, #152f25 100%);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);
  position: sticky;
  top: 0;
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
  gap: 0.5rem;
  min-width: 0;
}
.admin-mobile-bar__badge {
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.55);
  padding: 0.2rem 0.45rem;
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
  border-radius: 0.65rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.9);
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, transform 0.15s;
}
.admin-mobile-bar__icon-btn:hover,
.admin-mobile-bar__menu:hover {
  background: rgba(255, 255, 255, 0.14);
  border-color: rgba(255, 255, 255, 0.22);
}
.admin-mobile-bar__menu--open {
  background: rgba(149, 213, 178, 0.2);
  border-color: rgba(149, 213, 178, 0.35);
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
  background: rgba(19, 46, 36, 0.45);
  backdrop-filter: blur(4px);
}
.admin-mobile-drawer__panel {
  position: relative;
  width: min(18rem, 82vw);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #1b4332 0%, #152f25 100%);
  box-shadow: 8px 0 32px rgba(0, 0, 0, 0.25);
  z-index: 1;
}
.admin-mobile-drawer__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.25rem 1rem 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.admin-mobile-drawer__profile {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
}
.admin-mobile-drawer__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.65rem;
  background: linear-gradient(135deg, #52b788, #40916c);
  color: white;
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
}
.admin-mobile-drawer__name {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  color: white;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.admin-mobile-drawer__role {
  margin: 0.15rem 0 0;
  font-size: 0.65rem;
  color: rgba(255, 255, 255, 0.45);
}
.admin-mobile-drawer__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.5rem;
  border: none;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.2s, color 0.2s;
}
.admin-mobile-drawer__close:hover {
  background: rgba(255, 255, 255, 0.14);
  color: white;
}

.admin-mobile-drawer__nav {
  flex: 1;
  padding: 0.75rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}
.admin-mobile-drawer__footer {
  padding: 1rem 0.75rem 1.25rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}
.admin-mobile-drawer__logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  width: 100%;
  padding: 0.65rem 1rem;
  border-radius: 0.65rem;
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.12);
  color: #fca5a5;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}
.admin-mobile-drawer__logout:hover {
  background: rgba(239, 68, 68, 0.2);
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
