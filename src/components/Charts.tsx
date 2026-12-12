import React, { useEffect, useRef } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type Plugin,
} from 'chart.js';
import type { ChartTimelinePoint, GoatProfile } from '../types';
import { buildGoatHealthSeries, computeGoatHealthScore } from '../utils/noteParser';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  Legend
);

interface HerdSparklineChartProps {
  goats: GoatProfile[];
}

export const HerdSparklineChart: React.FC<HerdSparklineChartProps> = ({ goats }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const avg =
      goats.length > 0
        ? Math.round(goats.reduce((s, g) => s + computeGoatHealthScore(g), 0) / goats.length)
        : 0;

    const labels = goats.map((g) => g.rollNo);
    const data = goats.map((g) => computeGoatHealthScore(g));

    const lineGrad = ctx.createLinearGradient(0, 0, canvas.width || 340, 0);
    lineGrad.addColorStop(0, '#0A84FF');
    lineGrad.addColorStop(1, '#30D158');

    const fillGrad = ctx.createLinearGradient(0, 0, 0, 96);
    fillGrad.addColorStop(0, 'rgba(10, 132, 255, 0.28)');
    fillGrad.addColorStop(0.65, 'rgba(48, 209, 88, 0.1)');
    fillGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels.length === 1 ? [labels[0], 'Now'] : labels,
        datasets: [
          {
            data: data.length === 1 ? [data[0], avg] : data,
            borderColor: lineGrad,
            backgroundColor: fillGrad,
            fill: true,
            tension: 0.42,
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#0A84FF',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 1.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(28, 28, 30, 0.94)',
            borderColor: 'rgba(255, 255, 255, 0.18)',
            borderWidth: 1,
            titleColor: '#8E8E93',
            bodyColor: '#FFFFFF',
            displayColors: false,
            callbacks: {
              label: (item) => `Health Score: ${item.parsed.y}%`,
            },
          },
        },
        scales: {
          x: { display: false },
          y: {
            display: false,
            min: 50,
            max: 102,
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
    };
  }, [goats]);

  return (
    <div className="relative h-20 w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

interface GoatHealthChartProps {
  goat: GoatProfile;
  isLightTheme?: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

export const GoatHealthChart: React.FC<GoatHealthChartProps> = ({
  goat,
  isLightTheme = false,
  onCanvasReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const onCanvasReadyRef = useRef(onCanvasReady);
  onCanvasReadyRef.current = onCanvasReady;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const series: ChartTimelinePoint[] = buildGoatHealthSeries(goat);
    const labels = series.map((p) => p.label);
    const scores = series.map((p) => p.score);
    const bars = series.map((p) => p.activityBar);

    const lineGrad = ctx.createLinearGradient(0, 0, canvas.width || 360, 0);
    lineGrad.addColorStop(0, '#0A84FF');
    lineGrad.addColorStop(0.55, '#30D158');
    lineGrad.addColorStop(1, '#0A84FF');

    const areaGrad = ctx.createLinearGradient(0, 20, 0, 210);
    areaGrad.addColorStop(0, 'rgba(10, 132, 255, 0.24)');
    areaGrad.addColorStop(0.6, 'rgba(48, 209, 88, 0.1)');
    areaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    const noteCalloutsPlugin: Plugin = {
      id: 'noteCallouts',
      afterDatasetsDraw(chart) {
        const meta = chart.getDatasetMeta(0);
        if (!meta?.data) return;
        const c = chart.ctx;
        c.save();
        c.font = '500 10.5px -apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", sans-serif';

        const annotatedIndices = series
          .map((pt, i) => (pt.annotation ? i : -1))
          .filter((i) => i !== -1);

        const recentAnnotated = annotatedIndices.slice(-3);

        recentAnnotated.forEach((idx, orderIdx) => {
          const pointEl = meta.data[idx];
          const pt = series[idx];
          if (!pointEl || !pt.annotation) return;

          const { x, y } = pointEl.getProps(['x', 'y'], true);
          const text = pt.annotation;
          const textW = c.measureText(text).width;
          const padX = 10;
          const boxW = textW + padX * 2 + 14;
          const boxH = 22;

          const placeBelow = recentAnnotated.length > 1 && orderIdx === 0 && y < 110;
          const boxY = placeBelow
            ? Math.min(chart.chartArea.bottom - boxH - 6, y + 14)
            : Math.max(chart.chartArea.top + 4, y - 34);
          const boxX = Math.max(
            chart.chartArea.left + 4,
            Math.min(chart.chartArea.right - boxW - 4, x - boxW / 2)
          );

          c.strokeStyle =
            pt.sentiment === 'warning'
              ? 'rgba(255, 159, 10, 0.55)'
              : isLightTheme
                ? 'rgba(15, 23, 42, 0.25)'
                : 'rgba(255, 255, 255, 0.3)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x, placeBelow ? boxY : boxY + boxH);
          c.stroke();

          c.fillStyle = isLightTheme
            ? 'rgba(255, 255, 255, 0.94)'
            : 'rgba(28, 28, 30, 0.92)';
          c.strokeStyle =
            pt.sentiment === 'warning'
              ? 'rgba(255, 159, 10, 0.55)'
              : isLightTheme
                ? 'rgba(15, 23, 42, 0.16)'
                : 'rgba(255, 255, 255, 0.22)';
          c.lineWidth = 1;
          c.beginPath();
          c.roundRect(boxX, boxY, boxW, boxH, 7);
          c.fill();
          c.stroke();

          c.fillStyle = pt.sentiment === 'warning' ? '#FF9F0A' : '#30D158';
          c.fillRect(boxX + 8, boxY + 6, 6, 9);

          c.fillStyle = isLightTheme ? '#111827' : '#FFFFFF';
          c.fillText(text, boxX + 20, boxY + 14.5);
        });

        c.restore();
      },
    };

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            type: 'line',
            label: 'Health',
            data: scores,
            borderColor: lineGrad,
            backgroundColor: areaGrad,
            fill: true,
            tension: 0.42,
            borderWidth: 2.6,
            pointRadius: series.map((pt) => (pt.annotation ? 5.5 : 3.5)),
            pointHoverRadius: 7,
            pointBackgroundColor: series.map((pt) =>
              pt.sentiment === 'warning'
                ? '#FF9F0A'
                : pt.annotation
                  ? '#30D158'
                  : '#0A84FF'
            ),
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 1.5,
            yAxisID: 'y',
          },
          {
            type: 'bar',
            label: 'Notes Extracted',
            data: bars,
            backgroundColor: series.map((pt) =>
              pt.annotation
                ? 'rgba(10, 132, 255, 0.24)'
                : isLightTheme
                  ? 'rgba(15, 23, 42, 0.08)'
                  : 'rgba(255, 255, 255, 0.08)'
            ),
            borderColor: series.map((pt) =>
              pt.annotation
                ? 'rgba(10, 132, 255, 0.6)'
                : isLightTheme
                  ? 'rgba(15, 23, 42, 0.16)'
                  : 'rgba(255, 255, 255, 0.16)'
            ),
            borderWidth: 1,
            borderRadius: 4,
            barThickness: 8,
            yAxisID: 'yBar',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 28, right: 8, left: 4, bottom: 0 },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(28, 28, 30, 0.94)',
            borderColor: 'rgba(255, 255, 255, 0.18)',
            borderWidth: 1,
            titleColor: '#8E8E93',
            bodyColor: '#FFFFFF',
            callbacks: {
              label: (item) => {
                if (item.datasetIndex === 1) return undefined;
                const pt = series[item.dataIndex];
                return pt?.annotation
                  ? `Health: ${item.parsed.y}% (${pt.annotation})`
                  : `Health: ${item.parsed.y}%`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              color: isLightTheme
                ? 'rgba(15, 23, 42, 0.08)'
                : 'rgba(255, 255, 255, 0.06)',
            },
            ticks: {
              color: isLightTheme ? '#4B5563' : '#8E8E93',
              font: { size: 11 },
              maxRotation: 0,
            },
            border: { display: false },
          },
          y: {
            display: false,
            min: 45,
            max: 105,
            grid: {
              color: isLightTheme
                ? 'rgba(15, 23, 42, 0.08)'
                : 'rgba(255, 255, 255, 0.06)',
            },
          },
          yBar: {
            display: false,
            min: 0,
            max: 100,
          },
        },
      },
      plugins: [noteCalloutsPlugin],
    });

    onCanvasReadyRef.current?.(canvas);

    return () => {
      chartRef.current?.destroy();
      onCanvasReadyRef.current?.(null);
    };
  }, [goat, isLightTheme]);

  return (
    <div className="relative h-48 w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

interface GoatWeightChartProps {
  goat: GoatProfile;
  isLightTheme?: boolean;
}

export const GoatWeightChart: React.FC<GoatWeightChartProps> = ({
  goat,
  isLightTheme = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const logs = [...(goat.weightLogs ?? [])].sort(
      (a, b) => new Date(a.timestampISO).getTime() - new Date(b.timestampISO).getTime()
    );

    if (logs.length === 0) return;

    const labels = logs.map((entry) => {
      const d = new Date(entry.timestampISO);
      return Number.isNaN(d.getTime())
        ? entry.timestampISO
        : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    });
    const weights = logs.map((entry) => entry.weightKg);

    const minWeight = Math.min(...weights);
    const maxWeight = Math.max(...weights);
    const padding = Math.max(1.5, (maxWeight - minWeight) * 0.25);

    const areaGrad = ctx.createLinearGradient(0, 12, 0, 190);
    areaGrad.addColorStop(0, 'rgba(48, 209, 88, 0.28)');
    areaGrad.addColorStop(1, 'rgba(48, 209, 88, 0)');

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: logs.length === 1 ? [labels[0], 'Current'] : labels,
        datasets: [
          {
            label: 'Weight (kg)',
            data: logs.length === 1 ? [weights[0], weights[0]] : weights,
            borderColor: '#30D158',
            backgroundColor: areaGrad,
            fill: true,
            tension: 0.36,
            borderWidth: 2.6,
            pointRadius: 4.5,
            pointHoverRadius: 7,
            pointBackgroundColor: '#30D158',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 1.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 14, right: 10, left: 4, bottom: 0 },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(28, 28, 30, 0.94)',
            borderColor: 'rgba(255, 255, 255, 0.18)',
            borderWidth: 1,
            titleColor: '#8E8E93',
            bodyColor: '#FFFFFF',
            displayColors: false,
            callbacks: {
              label: (item) => `${Number(item.parsed.y).toFixed(1)} kg`,
            },
          },
        },
        scales: {
          x: {
            grid: {
              color: isLightTheme
                ? 'rgba(15, 23, 42, 0.08)'
                : 'rgba(255, 255, 255, 0.06)',
            },
            ticks: {
              color: isLightTheme ? '#4B5563' : '#8E8E93',
              font: { size: 11 },
              maxRotation: 0,
            },
            border: { display: false },
          },
          y: {
            min: Math.max(0, Math.floor(minWeight - padding)),
            max: Math.ceil(maxWeight + padding),
            grid: {
              color: isLightTheme
                ? 'rgba(15, 23, 42, 0.08)'
                : 'rgba(255, 255, 255, 0.06)',
            },
            ticks: {
              color: isLightTheme ? '#4B5563' : '#8E8E93',
              font: { size: 11 },
              callback: (v) => `${v} kg`,
            },
            border: { display: false },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
    };
  }, [goat.weightLogs, isLightTheme]);

  if ((goat.weightLogs ?? []).length === 0) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 px-4 text-center">
        <p className="text-xs font-medium text-[#8E8E93]">
          No weight records logged yet. Tap &ldquo;+ Log Weight&rdquo; to track growth in kg.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-48 w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

