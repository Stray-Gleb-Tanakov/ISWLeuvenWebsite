/* Puts the diary of a run on the clipboard. That's the only way it ever leaves the browser. */

import { useState } from "react";

interface CopyDiaryProps {
  text: string;
  label: string;
  className: string;
}

const CopyDiary = ({ text, label, className }: CopyDiaryProps) => {
  const [result, setResult] = useState<string | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("your browser won't let me copy");
    }
  };
  return (
    <button onClick={() => void copy()} className={className}>
      {result ?? label}
    </button>
  );
};

export default CopyDiary;
