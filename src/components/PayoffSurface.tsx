import { useMemo } from "react";
import { expectedBasketPnl, type SyntheticInput } from "@/lib/synthetic";

const horizons = [0, 7, 14, 21, 30];
const shifts = [-0.2, -0.1, 0, 0.1, 0.2];

export function PayoffSurface({ input }: { input: SyntheticInput }) {
  const model = useMemo(() => {
    const values = horizons.map((days) => shifts.map((shift) => {
      const adjusted: SyntheticInput = {
        ...input,
        legs: input.legs.map((leg) => ({
          ...leg,
          probability: Math.max(0, Math.min(1, leg.probability + shift * (1 - days / 30))),
        })),
      };
      return expectedBasketPnl(adjusted) ?? 0;
    }));
    const flat = values.flat();
    const min = Math.min(...flat);
    const max = Math.max(...flat);
    const scale = (value: number) => max === min ? 0.5 : (value - min) / (max - min);
    const valueAt = (row: number, column: number) => values[row]?.[column] ?? 0;
    const point = (row: number, column: number) => ({
      x: 320 + (column - row) * 55,
      y: 142 + (column + row) * 17 - scale(valueAt(row, column)) * 82,
    });
    const cells = values.slice(0, -1).flatMap((rowValues, row) => rowValues.slice(0, -1).map((_, column) => {
      const points = [point(row, column), point(row + 1, column), point(row + 1, column + 1), point(row, column + 1)];
      const value = (valueAt(row, column) + valueAt(row + 1, column) + valueAt(row + 1, column + 1) + valueAt(row, column + 1)) / 4;
      return { key: `${row}-${column}`, points: points.map((p) => `${p.x},${p.y}`).join(" "), value, opacity: 0.2 + scale(value) * 0.55 };
    }));
    return { values, cells, min, max };
  }, [input]);

  return <div>
    <svg viewBox="0 0 640 290" className="h-auto w-full" role="img" aria-label={`Scenario expected P&L surface from ${model.min.toFixed(2)} to ${model.max.toFixed(2)} dollars`}>
      {model.cells.map((cell) => <polygon key={cell.key} points={cell.points} fill={cell.value >= 0 ? "var(--color-gain)" : "var(--color-loss)"} fillOpacity={cell.opacity} stroke="var(--color-border)" strokeWidth="0.7" />)}
      <text x="320" y="275" textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">PROBABILITY SHIFT · −20pp TO +20pp</text>
      <text x="24" y="24" className="fill-muted-foreground font-mono text-[10px]">SCENARIO HORIZON · 0–30 DAYS</text>
      <text x="540" y="24" textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">EXPECTED P&amp;L · USD</text>
    </svg>
    <div className="flex justify-between font-mono text-[10px] text-muted-foreground"><span>Low {model.min.toFixed(2)}</span><span>High +{model.max.toFixed(2)}</span></div>
    <p className="mt-2 text-[11px] text-muted-foreground">CPU scenario surface, not a forecast: the initial probability shock fades linearly to zero at day 30. Contract payouts themselves have no time decay.</p>
  </div>;
}
