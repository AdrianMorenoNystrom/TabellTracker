import { Chart, registerables, type ChartData, type ChartOptions, type ChartType } from 'chart.js';
import { useEffect, useRef } from 'react';
Chart.register(...registerables);
export function ChartView<T extends ChartType>({
  type,
  data,
  options,
}: {
  type: T;
  data: ChartData<T>;
  options: ChartOptions<T>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const detached = {
      ...data,
      datasets: data.datasets.map((dataset) => ({ ...dataset, data: [...dataset.data] })),
    };
    const chart = new Chart(ref.current, { type, data: detached, options });
    return () => chart.destroy();
  }, [type, data, options]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={data.datasets
        .map((dataset) => dataset.label)
        .filter(Boolean)
        .join(', ')}
    />
  );
}
