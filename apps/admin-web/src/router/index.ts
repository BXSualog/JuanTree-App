import { createRouter, createWebHistory } from "vue-router";
import { isAdminAuthenticated } from "@/lib/auth";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: "/dashboard" },
    {
      path: "/login",
      name: "login",
      component: () => import("@/views/LoginView.vue"),
      meta: { guest: true },
    },
    {
      path: "/dashboard",
      component: () => import("@/components/AdminLayout.vue"),
      meta: { requiresAuth: true },
      children: [
        { path: "", name: "dashboard", component: () => import("@/views/DashboardView.vue") },
        { path: "investors", name: "investors", component: () => import("@/views/InvestorsView.vue") },
        { path: "stewards", name: "stewards", component: () => import("@/views/StewardsView.vue") },
        { path: "steward-applications", name: "steward-applications", component: () => import("@/views/StewardApplicationsView.vue") },
        { path: "users", name: "users", component: () => import("@/views/UsersView.vue") },
        { path: "plots", name: "plots", component: () => import("@/views/PlotsView.vue") },
        { path: "investments", name: "investments", component: () => import("@/views/InvestmentsView.vue") },
        { path: "trees", name: "trees", component: () => import("@/views/TreesView.vue") },
        { path: "visits", name: "visits", component: () => import("@/views/VisitsView.vue") },
        { path: "plant-doctor", name: "plant-doctor", component: () => import("@/views/PlantDoctorScansView.vue") },
        { path: "map", name: "map", component: () => import("@/views/MapView.vue") },
      ],
    },
  ],
});

router.beforeEach((to) => {
  const authed = isAdminAuthenticated();
  if (to.meta.requiresAuth && !authed) return { name: "login" };
  if (to.meta.guest && authed) return { name: "dashboard" };
  return true;
});

export default router;
