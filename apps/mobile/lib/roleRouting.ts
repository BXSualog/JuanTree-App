import type { AuthUser } from "@aquillarai/shared";

export function getRoleHomeHref(role: AuthUser["role"] | undefined | null): string {
  switch (role) {
    case "STEWARD":
      return "/(app)/steward/home";
    case "USER":
      return "/(app)/plant-doctor";
    case "INVESTOR":
      return "/(app)/investor/home";
    case "ADMIN":
      return "/(app)/plant-doctor";
    default:
      return "/(app)/plant-doctor";
  }
}
