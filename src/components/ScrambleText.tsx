import { useEffect, useRef, useState } from "react";

const GLYPHS = "0123456789ABCDEF#@*/+-";

interface ScrambleTextProps {
  text: string;
  reducedMotion?: boolean;
  className?: string;
}

export function ScrambleText({ text, reducedMotion = false, className = "" }: ScrambleTextProps) {
  const [display, setDisplay] = useState(text);
  const prevRef = useRef(text);

  useEffect(() => {
    if (reducedMotion || prevRef.current === text) {
      setDisplay(text);
      prevRef.current = text;
      return;
    }

    prevRef.current = text;
    let frame = 0;
    const totalFrames = 14;
    const id = window.setInterval(() => {
      frame += 1;
      if (frame >= totalFrames) {
        setDisplay(text);
        window.clearInterval(id);
        return;
      }
      const progress = frame / totalFrames;
      const lockedCount = Math.floor(progress * text.length);
      let out = "";
      for (let i = 0; i < text.length; i++) {
        if (i < lockedCount || text[i] === " ") {
          out += text[i];
        } else {
          out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setDisplay(out);
    }, 24);

    return () => window.clearInterval(id);
  }, [text, reducedMotion]);

  return <span className={className}>{display}</span>;
}
