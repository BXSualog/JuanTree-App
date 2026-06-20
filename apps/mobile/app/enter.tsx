import { router, useLocalSearchParams, type Href } from "expo-router";
import { useCallback } from "react";
import { SplashTransitionView } from "../components/auth/SplashTransitionView";
import { getRoleHomeHref } from "../lib/roleRouting";

export default function EnterScreen() {
  const { next } = useLocalSearchParams<{ next?: string | string[] }>();
  const destination =
    typeof next === "string" && next.length > 0 ? next : getRoleHomeHref("USER");

  const handleComplete = useCallback(() => {
    router.replace(destination as Href);
  }, [destination]);

  return <SplashTransitionView onComplete={handleComplete} />;
}
