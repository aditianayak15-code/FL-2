import type { OpenQuestion, Point } from "./types";

/**
 * Rank open points by what a wrong guess would cost, and keep the top five.
 * Costly points get a confirm question even when a reading exists, because a
 * wrong page count hurts more than a wrong reference.
 */
export function rankQuestions(points: Point[]): OpenQuestion[] {
  const scored = points.map((point) => {
    const open = point.label === "Missing" ? 2 : point.label === "Unclear" ? 1.5 : 0;
    const priority = point.cost * (1 + open);
    const why =
      point.label === "Missing"
        ? "Nothing in the message settles this. A guess here is unpaid work."
        : point.label === "Unclear"
          ? "Two answers fit these words. One will cost money to change later."
          : `Stated once. Worth one line back, because a wrong answer costs a lot.`;
    return {
      id: point.id,
      name: point.name,
      text: point.question,
      why,
      priority,
    };
  });

  return scored.sort((a, b) => b.priority - a.priority).slice(0, 5);
}
