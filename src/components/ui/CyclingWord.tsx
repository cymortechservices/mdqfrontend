import { useEffect, useState } from "react";
import { useReducedMotion } from "../../lib/motion";

/** A word that slides through a list. Screen readers get the first word only (aria-live is off). */
export function CyclingWord({ words, interval = 2600 }: { words: readonly string[]; interval?: number }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced || words.length < 2) return undefined;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % words.length), interval);
    return () => window.clearInterval(id);
  }, [reduced, words.length, interval]);
  return (
    <span className="cycle" aria-label={words[0]}>
      <span key={index} className="cycle__word" aria-hidden="true">
        {words[index]}
      </span>
    </span>
  );
}
