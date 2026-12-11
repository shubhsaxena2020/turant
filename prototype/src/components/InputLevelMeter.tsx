export function InputLevelMeter({ bars }: { bars: number[] }) {
  const percent = Math.round(100 * (bars[bars.length - 1] ?? 0));
  return (
    <span className="wave" role="meter" aria-label="Microphone input level"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      {bars.map((height, i) => <i key={i} style={{ ['--h' as string]: String(height) }} />)}
    </span>
  );
}
