import { router } from "expo-router";
import type { ApiFieldTask } from "./api";

export function navigateForFieldTask(task: ApiFieldTask, plotId: string) {
  if (task.type === "MEASURE") {
    router.push({
      pathname: "/(app)/quick-visit",
      params: { plotId },
    });
    return;
  }
  if (task.type === "AT_RISK") {
    router.push({
      pathname: "/(app)/steward/map",
      params: { plotId, statusFilter: "AT_RISK", viewMode: "tree" },
    });
    return;
  }
  router.push({
    pathname: "/(app)/steward/map",
    params: { plotId, viewMode: "area" },
  });
}

export function navigateForOpenTask(task: ApiFieldTask, plotId: string) {
  navigateForFieldTask(task, plotId);
}
