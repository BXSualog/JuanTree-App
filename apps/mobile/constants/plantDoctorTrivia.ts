import { PLANT_DOCTOR_TRIVIA_CORE } from "./plantDoctorTriviaFacts";
import { PLANT_DOCTOR_TRIVIA_OTHER } from "./plantDoctorTriviaOtherFacts";

export interface TreeTriviaFact {
  id: string;
  fact: string;
  species?: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const PLANT_DOCTOR_TRIVIA: TreeTriviaFact[] = [
  ...PLANT_DOCTOR_TRIVIA_CORE,
  ...PLANT_DOCTOR_TRIVIA_OTHER,
];

export function getRandomTriviaFact(excludeId?: string): TreeTriviaFact {
  const pool =
    excludeId && PLANT_DOCTOR_TRIVIA.length > 1
      ? PLANT_DOCTOR_TRIVIA.filter((entry) => entry.id !== excludeId)
      : PLANT_DOCTOR_TRIVIA;

  return pool[Math.floor(Math.random() * pool.length)]!;
}

export { PLANT_DOCTOR_TRIVIA_CORE, PLANT_DOCTOR_TRIVIA_OTHER };
