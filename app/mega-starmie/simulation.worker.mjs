import { simulate } from "./simulation.mjs";

self.onmessage = async ({ data: { cards, iterations, carmineMode } }) => {
  try {
    const result = await simulate(cards, iterations, carmineMode, (completed) => {
      self.postMessage({ completed });
    }, Math.max(250, Math.ceil(iterations / 150)));
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: error.message || "The simulation failed." });
  }
};
