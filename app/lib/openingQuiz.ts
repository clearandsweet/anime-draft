export type Opening = {
  slug: string;
  title: string;
  hint: string;
  aliases: string[];
  file: string;
  song?: string;
  sourceSlug?: string;
};

// Keep Japanese titles meaningful. Matching arbitrary four-letter substrings
// let "love" win several unrelated rounds.
function normalize(value: string) {
  return value.normalize("NFKD").toLowerCase().replaceAll("×", "x")
    .replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]/gu, "");
}

export function matchesOpening(guess: string, opening: Pick<Opening, "title" | "slug" | "aliases">) {
  const value = normalize(guess);
  return Boolean(value) && [opening.title, opening.slug, ...opening.aliases]
    .some(answer => normalize(answer) === value);
}

export function trackFromFilename(name: string, index: number): Opening {
  const base = name.replace(/\.[^.]+$/, "").replaceAll("_", " ").trim();
  const [title, ...song] = base.split(/\s+[-–—]\s+/);
  return { title: title || base, song: song.join(" – "), slug: "", aliases: [], file: String(index), hint: "" };
}

export function shuffleOpenings(items: Opening[], previous?: string) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (shuffled.length > 1 && shuffled[0].file === previous) shuffled.push(shuffled.shift()!);
  return shuffled;
}

export function reverseChannels(buffer: Pick<AudioBuffer, "numberOfChannels" | "getChannelData">) {
  for (let i = 0; i < buffer.numberOfChannels; i++) buffer.getChannelData(i).reverse();
}

export function audioEnvelope(samples: Float32Array, count = 80) {
  const width = samples.length / count;
  const bars = Array.from({ length: count }, (_, i) => {
    let peak = 0;
    // Bound work on long tracks and on slower phones.
    const stride = Math.max(1, Math.floor(width / 256));
    for (let j = Math.floor(i * width); j < Math.floor((i + 1) * width); j += stride) {
      peak = Math.max(peak, Math.abs(samples[j]));
    }
    return peak;
  });
  const max = Math.max(0.01, ...bars);
  return bars.map(v => Math.max(4, Math.round(100 * v / max)));
}
