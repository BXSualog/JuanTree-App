<template>
  <div class="login-page">
    <div class="login-card">
      <!-- Left: nature hero -->
      <div class="hero-panel">
        <img src="/login-hero.jpg" alt="Sunlit forest grove" class="hero-image" />
        <div class="hero-overlay" />

        <div class="hero-top">
          <div class="brand-mark">
            <BrandLogo size="sm" variant="light" />
          </div>
        </div>

        <div class="hero-bottom">
          <p class="hero-tagline">Growing Trees, Nurturing Futures</p>
          <div class="hero-dots" aria-hidden="true">
            <span class="dot active" />
            <span class="dot" />
            <span class="dot" />
          </div>
        </div>
      </div>

      <!-- Right: login form -->
      <div class="form-panel">
        <div class="form-brand-mobile">
          <BrandLogo size="md" />
        </div>
        <h1 class="form-title">Sign in</h1>
        <p class="form-subtitle">Admin dashboard access</p>

        <form class="login-form" @submit.prevent="handleSubmit">
          <div class="field">
            <input
              v-model="email"
              type="email"
              placeholder="Email"
              class="field-input"
              autocomplete="email"
              required
            />
          </div>

          <div class="field">
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Password"
              class="field-input field-input--password"
              autocomplete="current-password"
              required
            />
            <button
              type="button"
              class="toggle-password"
              :aria-label="showPassword ? 'Hide password' : 'Show password'"
              @click="showPassword = !showPassword"
            >
              <svg v-if="showPassword" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>

          <p v-if="error" class="form-error">{{ error }}</p>

          <button type="submit" class="submit-btn" :disabled="loading">
            {{ loading ? "Signing in..." : "Sign in" }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import BrandLogo from "@/components/BrandLogo.vue";
import { login } from "@/lib/api";
import { setAdminSession } from "@/lib/auth";

const router = useRouter();
const email = ref("");
const password = ref("");
const showPassword = ref(false);
const error = ref("");
const loading = ref(false);

async function handleSubmit() {
  error.value = "";
  loading.value = true;

  try {
    const data = await login(email.value.trim(), password.value);
    if (data.user.role !== "ADMIN") {
      throw new Error("Admin access only");
    }

    setAdminSession(data.tokens.accessToken, data.tokens.refreshToken, data.user);
    await router.push({ name: "dashboard" });
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Login failed";
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: linear-gradient(160deg, #eef8f1 0%, #d8f3dc 45%, #e9f7ec 100%);
}

.login-card {
  display: flex;
  width: 100%;
  max-width: 920px;
  min-height: 560px;
  border-radius: 1.5rem;
  overflow: hidden;
  background: #ffffff;
  box-shadow:
    0 20px 45px -15px rgba(45, 106, 79, 0.18),
    0 0 0 1px rgba(216, 233, 222, 0.9);
}

/* ── Hero panel ── */
.hero-panel {
  position: relative;
  flex: 1;
  min-height: 320px;
  display: none;
}

@media (min-width: 768px) {
  .hero-panel {
    display: block;
  }
}

.hero-image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(255, 255, 255, 0.15) 0%,
    rgba(216, 243, 220, 0.08) 45%,
    rgba(27, 67, 50, 0.35) 100%
  );
}

.hero-top,
.hero-bottom {
  position: relative;
  z-index: 1;
}

.hero-top {
  padding: 1.75rem;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  padding: 0.45rem 0.95rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 4px 16px rgba(45, 106, 79, 0.1);
}

.form-brand-mobile {
  display: block;
  margin-bottom: 1.5rem;
}
@media (min-width: 768px) {
  .form-brand-mobile {
    display: none;
  }
}

.hero-bottom {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 1.75rem;
  text-align: center;
}

.hero-tagline {
  font-size: 1.3rem;
  font-weight: 600;
  color: #ffffff;
  line-height: 1.4;
  margin: 0 0 1.25rem;
  text-shadow: 0 2px 16px rgba(27, 67, 50, 0.35);
}

.hero-dots {
  display: flex;
  justify-content: center;
  gap: 0.4rem;
}

.dot {
  width: 2rem;
  height: 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.45);
}

.dot.active {
  background: #b7e4c7;
}

/* ── Form panel ── */
.form-panel {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 2.5rem 2.75rem;
  background: linear-gradient(180deg, #ffffff 0%, #f7fcf9 100%);
}

@media (max-width: 767px) {
  .form-panel {
    padding: 2rem 1.5rem;
  }
}

.form-title {
  font-size: 1.75rem;
  font-weight: 700;
  color: #1b4332;
  margin: 0 0 0.35rem;
}

.form-subtitle {
  font-size: 0.875rem;
  color: #52796f;
  margin: 0 0 2rem;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.field {
  position: relative;
}

.field-input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.9rem 1rem;
  border-radius: 0.75rem;
  border: 1px solid #d8e9de;
  background: #f3f7f4;
  color: #1b4332;
  font-size: 0.9rem;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}

.field-input::placeholder {
  color: #8fa89a;
}

.field-input:focus {
  border-color: #52b788;
  background: #ffffff;
  box-shadow: 0 0 0 4px rgba(82, 183, 136, 0.15);
}

.field-input--password {
  padding-right: 2.75rem;
}

.toggle-password {
  position: absolute;
  right: 0.85rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: #8fa89a;
  cursor: pointer;
  padding: 0.25rem;
  display: flex;
  align-items: center;
  transition: color 0.2s;
}

.toggle-password:hover {
  color: #40916c;
}

.form-error {
  font-size: 0.82rem;
  color: #dc2626;
  margin: 0;
}

.submit-btn {
  margin-top: 0.5rem;
  width: 100%;
  padding: 0.95rem;
  border: none;
  border-radius: 0.75rem;
  background: linear-gradient(135deg, #52b788 0%, #40916c 100%);
  color: #fff;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s, transform 0.15s, box-shadow 0.2s;
  box-shadow: 0 6px 18px rgba(64, 145, 108, 0.28);
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(64, 145, 108, 0.35);
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
