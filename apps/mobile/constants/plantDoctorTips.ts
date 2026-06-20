export const PLANT_DOCTOR_TIPS = [
  "Photograph leaves in diffused light — harsh noon sun can wash out yellowing.",
  "Include trunk bark and canopy in one frame for better species matching.",
  "After heavy rain, wait for leaves to dry before scanning for disease signs.",
  "For Aquilaria, note resin darkening near drill sites during field walks.",
  "Morning scans often give clearer leaf color for chlorosis detection.",
  "Keep the camera steady and fill the frame with foliage, not sky.",
  "Compare suspicious leaves against Native Images before treating.",
  "Log repeated scans on the same tree to track health changes over time.",
];

export function getFieldTipOfDay(date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return PLANT_DOCTOR_TIPS[dayOfYear % PLANT_DOCTOR_TIPS.length];
}
