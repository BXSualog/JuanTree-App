<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { Mail, Lock } from "lucide-vue-next";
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

<template>
  <div class="login-page">
    <!-- Floating Background Blobs -->
    <div class="bg-blob bg-blob--1" />
    <div class="bg-blob bg-blob--2" />
    <div class="bg-blob bg-blob--3" />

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
            <span class="field-icon">
              <Mail :size="18" />
            </span>
            <input
              v-model="email"
              type="email"
              placeholder="Email address"
              class="field-input field-input--with-icon"
              autocomplete="email"
              required
            />
          </div>

          <div class="field">
            <span class="field-icon">
              <Lock :size="18" />
            </span>
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Password"
              class="field-input field-input--password field-input--with-icon"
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

<style scoped>
.login-page {
  height: 100%;
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: linear-gradient(135deg, #0d221a 0%, #132e24 50%, #081410 100%);
  position: relative;
  overflow-x: hidden;
  overflow-y: auto;
}

/* Floating background glowing blobs */
.bg-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(120px);
  opacity: 0.15;
  z-index: 0;
  animation: floatSlow 20s infinite alternate ease-in-out;
}
.bg-blob--1 {
  top: -10%;
  left: -10%;
  width: 450px;
  height: 450px;
  background: #52b788;
  animation-duration: 25s;
}
.bg-blob--2 {
  bottom: -15%;
  right: -10%;
  width: 500px;
  height: 500px;
  background: #40916c;
  animation-duration: 30s;
  animation-delay: -5s;
}
.bg-blob--3 {
  top: 35%;
  left: 60%;
  width: 380px;
  height: 380px;
  background: #74c69d;
  animation-duration: 22s;
  animation-delay: -10s;
}
@keyframes floatSlow {
  0% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(50px, 80px) scale(1.12);
  }
  100% {
    transform: translate(-30px, -50px) scale(0.92);
  }
}

.login-card {
  display: flex;
  width: 100%;
  max-width: 940px;
  min-height: 560px;
  border-radius: 1.5rem;
  overflow: hidden;
  background: #ffffff;
  box-shadow:
    0 35px 70px -15px rgba(5, 15, 11, 0.75),
    0 0 0 1px rgba(255, 255, 255, 0.05);
  z-index: 1;
  animation: cardSlideIn 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
@keyframes cardSlideIn {
  0% {
    opacity: 0;
    transform: scale(0.96) translateY(16px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* ── Hero panel ── */
.hero-panel {
  position: relative;
  flex: 1.1;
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
    rgba(27, 67, 50, 0.08) 0%,
    rgba(19, 46, 36, 0.3) 60%,
    rgba(13, 46, 36, 0.85) 100%
  );
}

.hero-top,
.hero-bottom {
  position: relative;
  z-index: 1;
}

.hero-top {
  padding: 2.25rem;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  padding: 0.5rem 1.15rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.4);
  box-shadow: 0 4px 16px rgba(13, 34, 26, 0.15);
}

.form-brand-mobile {
  display: block;
  margin-bottom: 2rem;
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
  padding: 2.25rem;
  text-align: center;
}

.hero-tagline {
  font-size: 1.5rem;
  font-weight: 800;
  color: #ffffff;
  line-height: 1.35;
  margin: 0 0 1.5rem;
  letter-spacing: -0.025em;
  text-shadow: 0 2px 14px rgba(13, 34, 26, 0.5);
}

.hero-dots {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
}

.dot {
  width: 2rem;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.35);
}

.dot.active {
  background: #52b788;
  box-shadow: 0 0 10px #52b788, 0 0 20px rgba(82, 183, 136, 0.5);
}

/* ── Form panel ── */
.form-panel {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 3.75rem 3.25rem;
  background: linear-gradient(145deg, #ffffff 0%, #f1f8f4 100%);
}

@media (max-width: 767px) {
  .form-panel {
    padding: 2.75rem 1.75rem;
  }
}

.form-title {
  font-size: 2.25rem;
  font-weight: 800;
  letter-spacing: -0.04em;
  color: #1b4332;
  margin: 0 0 0.5rem;
}

.form-subtitle {
  font-size: 0.95rem;
  font-weight: 600;
  color: #52796f;
  margin: 0 0 2.5rem;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.field {
  position: relative;
  display: flex;
  align-items: center;
}

.field-icon {
  position: absolute;
  left: 1.15rem;
  color: #8fa89a;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.25s ease;
}

.field-input {
  width: 100%;
  box-sizing: border-box;
  padding: 1rem 1.25rem;
  border-radius: 0.75rem;
  border: 1px solid #cbdad1;
  background: #f8faf9;
  color: #1b4332;
  font-size: 0.95rem;
  font-weight: 600;
  outline: none;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.field-input--with-icon {
  padding-left: 2.85rem;
}

.field-input::placeholder {
  color: #8fa89a;
  font-weight: 500;
}

.field-input:focus {
  border-color: #52b788;
  background: #ffffff;
  box-shadow: 0 0 0 4px rgba(82, 183, 136, 0.18), inset 0 1px 2px rgba(0, 0, 0, 0.01);
}

.field-input:focus ~ .field-icon {
  color: #52b788;
}

/* Fix browser autofill style override */
.field-input:-webkit-autofill,
.field-input:-webkit-autofill:hover,
.field-input:-webkit-autofill:focus {
  -webkit-box-shadow: 0 0 0px 1000px #f4faf6 inset !important;
  -webkit-text-fill-color: #1b4332 !important;
  transition: background-color 5000s ease-in-out 0s;
}

.field-input--password {
  padding-right: 3.25rem;
}

.toggle-password {
  position: absolute;
  right: 1.15rem;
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
  font-size: 0.88rem;
  font-weight: 600;
  color: #dc2626;
  margin: 0;
}

.submit-btn {
  margin-top: 0.85rem;
  width: 100%;
  padding: 1.05rem;
  border: none;
  border-radius: 0.75rem;
  background: linear-gradient(135deg, #74c69d 0%, #52b788 40%, #2d6a4f 75%, #1b4332 100%);
  color: #fff;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(82, 183, 136, 0.3);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.submit-btn::before {
  content: "";
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.25), transparent);
  transition: all 0.7s ease;
}

.submit-btn:hover::before {
  left: 100%;
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 12px 30px rgba(82, 183, 136, 0.45);
  opacity: 0.95;
}

.submit-btn:active:not(:disabled) {
  transform: translateY(0);
  box-shadow: 0 4px 12px rgba(82, 183, 136, 0.25);
}

.submit-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>
