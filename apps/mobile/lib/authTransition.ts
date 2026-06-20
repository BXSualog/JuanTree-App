import { router } from "expo-router";
import type { AuthUser } from "@juantreeph/shared";
import { getRoleHomeHref } from "./roleRouting";

/** Route through the splash transition before opening the role home screen. */
export function navigateAfterAuth(role: AuthUser["role"]) {
  router.replace({
    pathname: "/enter",
    params: { next: getRoleHomeHref(role) },
  });
}
