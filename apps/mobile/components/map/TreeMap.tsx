// TypeScript resolution shim.
// Metro bundler uses TreeMap.native.tsx (iOS/Android) and TreeMap.web.tsx (web) at runtime.
// This file is only seen by the TypeScript compiler.
export { default } from "./TreeMap.native";
