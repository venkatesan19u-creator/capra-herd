import { jsPDF } from 'jspdf';
import type { GoatProfile } from '../types';
import {
  computeGoatHealthScore,
  formatDisplayDateTime,
  formatShortMonthDay,
  getHealthStatusMeta,
} from './noteParser';
import {
  getPregnancyTrackerStatus,
  getWeightGrowthSummary,
} from './unifiedIntelligence';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function generateGoatPdfReport(
  goat: GoatProfile,
  chartCanvas?: HTMLCanvasElement | null,
  isLightTheme = false
): Promise<void> {
  const width = 1240;
  const height = 1754; // A4 aspect at ~150dpi
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Clean bright printable report background with subtle dark obsidian header
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Header Banner
  const headerGrad = ctx.createLinearGradient(0, 0, width, 210);
  headerGrad.addColorStop(0, '#090A0F');
  headerGrad.addColorStop(0.65, '#0F172A');
  headerGrad.addColorStop(1, '#064E3B');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, width, 210);

  ctx.fillStyle = '#34D399';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CAPRA — VETERINARY MEDICAL REPORT', 64, 68);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${goat.rollNo}  ${goat.name}`, 64, 128);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Roll ${goat.rollNo}  •  Generated ${formatDisplayDateTime(new Date().toISOString())}`,
    64,
    172
  );

  // Avatar & Health Score Card
  const avatarImg = goat.avatarUrl ? await loadImage(goat.avatarUrl) : null;
  drawRoundedRect(ctx, 64, 240, width - 128, 180, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (avatarImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(154, 330, 62, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatarImg, 92, 268, 124, 124);
    ctx.restore();
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(154, 330, 62, 0, Math.PI * 2);
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.strokeStyle = '#0A84FF';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#0A84FF';
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(goat.rollNo, 154, 330);
    ctx.restore();
  }

  const score = computeGoatHealthScore(goat);
  const statusMeta = getHealthStatusMeta(score);
  const pregStatus = getPregnancyTrackerStatus(goat);
  const weightSummary = getWeightGrowthSummary(goat);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Health & Dose Summary', 250, 290);

  ctx.fillStyle = '#475569';
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Next Scheduled Medicine: In ${goat.nextDoseDays} Days`, 250, 330);
  const weightLineText =
    weightSummary.latestKg !== null
      ? `Weight: ${weightSummary.latestKg.toFixed(1)} kg${
          weightSummary.deltaKg !== null
            ? ` (${weightSummary.deltaKg >= 0 ? '+' : ''}${weightSummary.deltaKg.toFixed(
                1
              )} kg)`
            : ''
        }`
      : 'Weight: Not logged';
  ctx.fillText(
    `Treatments: ${goat.medicineLogs.length}  •  Notes: ${goat.notes.length}  •  ${weightLineText}`,
    250,
    364
  );
  if (pregStatus.isPregnant && pregStatus.badgeLabel) {
    ctx.fillStyle = '#B45309';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Pregnancy: ${pregStatus.badgeLabel}${
        pregStatus.expectedDateLabel ? ` (Due ${pregStatus.expectedDateLabel})` : ''
      }`,
      250,
      398
    );
  }

  // Right Score Box
  drawRoundedRect(ctx, width - 330, 268, 234, 124, 16);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = '700 46px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${score}%`, width - 296, 332);
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(statusMeta.label, width - 296, 368);

  const pages: HTMLCanvasElement[] = [canvas];
  let activeCanvas = canvas;
  let activeCtx = ctx;
  let yCursor = 456;

  const ensureSpace = (neededHeight: number) => {
    if (yCursor + neededHeight <= height - 90) return;
    activeCtx.fillStyle = '#94A3B8';
    activeCtx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    activeCtx.fillText(
      `Capra • Smart Herd Monitor (Page ${pages.length})`,
      64,
      height - 42
    );

    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = width;
    nextCanvas.height = height;
    const nextCtx = nextCanvas.getContext('2d');
    if (!nextCtx) return;

    nextCtx.fillStyle = '#F8FAFC';
    nextCtx.fillRect(0, 0, width, height);

    const contGrad = nextCtx.createLinearGradient(0, 0, width, 110);
    contGrad.addColorStop(0, '#090A0F');
    contGrad.addColorStop(1, '#0F172A');
    nextCtx.fillStyle = contGrad;
    nextCtx.fillRect(0, 0, width, 110);

    nextCtx.fillStyle = '#FFFFFF';
    nextCtx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    nextCtx.fillText(
      `${goat.rollNo} ${goat.name} — Clinical & Growth Continuation`,
      64,
      68
    );

    pages.push(nextCanvas);
    activeCanvas = nextCanvas;
    activeCtx = nextCtx;
    yCursor = 152;
  };

  // Embedded Health Chart Snapshot if available
  if (chartCanvas && chartCanvas.width > 0 && chartCanvas.height > 0) {
    ensureSpace(340);
    activeCtx.fillStyle = '#0F172A';
    activeCtx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    activeCtx.fillText('Health Score Timeline & Extracted Observations', 64, yCursor);
    yCursor += 20;

    drawRoundedRect(activeCtx, 64, yCursor, width - 128, 290, 18);
    activeCtx.fillStyle = isLightTheme ? '#F1F5F9' : '#0B101B';
    activeCtx.fill();
    if (isLightTheme) {
      activeCtx.strokeStyle = '#CBD5E1';
      activeCtx.lineWidth = 1.5;
      activeCtx.stroke();
    }
    const innerW = width - 168;
    const innerH = 254;
    const scale = Math.min(innerW / chartCanvas.width, innerH / chartCanvas.height);
    const drawW = chartCanvas.width * scale;
    const drawH = chartCanvas.height * scale;
    const drawX = 84 + (innerW - drawW) / 2;
    const drawY = yCursor + 18 + (innerH - drawH) / 2;
    activeCtx.drawImage(chartCanvas, drawX, drawY, drawW, drawH);
    yCursor += 332;
  }

  // Weight Growth Log Table
  ensureSpace(160);
  activeCtx.fillStyle = '#0F172A';
  activeCtx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  activeCtx.fillText('Weight Growth Log (kg)', 64, yCursor);
  yCursor += 20;

  const descWeights = [...weightSummary.sortedLogs].reverse();
  if (descWeights.length === 0) {
    activeCtx.fillStyle = '#64748B';
    activeCtx.font = '400 21px "Plus Jakarta Sans", sans-serif';
    activeCtx.fillText('No weight records logged yet.', 64, yCursor + 32);
    yCursor += 64;
  } else {
    const visibleWeights = descWeights.slice(0, 6);
    const tableRowH = 46;
    const tableH = 48 + visibleWeights.length * tableRowH;
    ensureSpace(tableH + 24);

    drawRoundedRect(activeCtx, 64, yCursor, width - 128, tableH, 14);
    activeCtx.fillStyle = '#FFFFFF';
    activeCtx.fill();
    activeCtx.strokeStyle = '#E2E8F0';
    activeCtx.lineWidth = 1.5;
    activeCtx.stroke();

    activeCtx.fillStyle = '#F1F5F9';
    activeCtx.fillRect(66, yCursor + 2, width - 132, 44);

    activeCtx.fillStyle = '#334155';
    activeCtx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    activeCtx.fillText('Date', 92, yCursor + 30);
    activeCtx.fillText('Weight (kg)', 420, yCursor + 30);
    activeCtx.fillText('Change / Note', 640, yCursor + 30);

    visibleWeights.forEach((wLog, idx) => {
      const rowY = yCursor + 48 + idx * tableRowH;
      if (idx > 0) {
        activeCtx.strokeStyle = '#E2E8F0';
        activeCtx.beginPath();
        activeCtx.moveTo(84, rowY);
        activeCtx.lineTo(width - 84, rowY);
        activeCtx.stroke();
      }
      const prevEntry = visibleWeights[idx + 1];
      const delta = prevEntry
        ? Number((wLog.weightKg - prevEntry.weightKg).toFixed(1))
        : null;
      const deltaStr =
        delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} kg` : 'Baseline';
      const detailStr = wLog.notes ? `${deltaStr} · ${wLog.notes}` : deltaStr;

      activeCtx.fillStyle = '#0F172A';
      activeCtx.font = '500 19px "Plus Jakarta Sans", sans-serif';
      activeCtx.fillText(formatShortMonthDay(wLog.timestampISO), 92, rowY + 30);

      activeCtx.fillStyle = '#047857';
      activeCtx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      activeCtx.fillText(`${wLog.weightKg.toFixed(1)} kg`, 420, rowY + 30);

      activeCtx.fillStyle = '#475569';
      activeCtx.font = '400 18px "Plus Jakarta Sans", sans-serif';
      activeCtx.fillText(detailStr.slice(0, 42), 640, rowY + 30);
    });

    yCursor += tableH + 28;
  }

  // Medicine History Section
  ensureSpace(120);
  activeCtx.fillStyle = '#0F172A';
  activeCtx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  activeCtx.fillText('Medicine & Treatment History', 64, yCursor);
  yCursor += 22;

  const logs = [...goat.medicineLogs].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );

  if (logs.length === 0) {
    activeCtx.fillStyle = '#64748B';
    activeCtx.font = '400 22px "Plus Jakarta Sans", sans-serif';
    activeCtx.fillText('No medicine treatments recorded yet.', 64, yCursor + 36);
    yCursor += 68;
  } else {
    for (const log of logs.slice(0, 5)) {
      ensureSpace(108);
      drawRoundedRect(activeCtx, 64, yCursor, width - 128, 92, 14);
      activeCtx.fillStyle = '#FFFFFF';
      activeCtx.fill();
      activeCtx.strokeStyle = '#E2E8F0';
      activeCtx.lineWidth = 1.5;
      activeCtx.stroke();

      activeCtx.fillStyle = '#0F172A';
      activeCtx.font = '600 23px "Plus Jakarta Sans", sans-serif';
      activeCtx.fillText(log.medicineName, 92, yCursor + 38);

      activeCtx.fillStyle = '#64748B';
      activeCtx.font = '400 19px "Plus Jakarta Sans", sans-serif';
      activeCtx.fillText(
        `${formatDisplayDateTime(log.timestampISO)}   •   Interval: ${log.doseIntervalDays} days`,
        92,
        yCursor + 70
      );
      yCursor += 108;
    }
  }

  yCursor += 20;

  // Clinical Notes Section
  ensureSpace(120);
  activeCtx.fillStyle = '#0F172A';
  activeCtx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  activeCtx.fillText('Field Observations & Extracted Notes', 64, yCursor);
  yCursor += 22;

  const notes = [...goat.notes].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );

  if (notes.length === 0) {
    activeCtx.fillStyle = '#64748B';
    activeCtx.font = '400 22px "Plus Jakarta Sans", sans-serif';
    activeCtx.fillText('No observation notes logged.', 64, yCursor + 36);
  } else {
    for (const note of notes.slice(0, 6)) {
      activeCtx.font = '500 21px "Plus Jakarta Sans", sans-serif';
      const combinedNoteText = note.title
        ? note.text
          ? `${note.title}: ${note.text}`
          : note.title
        : note.text;
      const lines = wrapCanvasText(activeCtx, combinedNoteText, width - 220);
      const boxH = 56 + lines.length * 28;
      ensureSpace(boxH + 18);

      drawRoundedRect(activeCtx, 64, yCursor, width - 128, boxH, 14);
      activeCtx.fillStyle = '#FFFFFF';
      activeCtx.fill();
      activeCtx.strokeStyle = note.sentiment === 'warning' ? '#F59E0B' : '#CBD5E1';
      activeCtx.lineWidth = 1.5;
      activeCtx.stroke();

      activeCtx.fillStyle = '#059669';
      activeCtx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      activeCtx.fillText(
        `${formatShortMonthDay(note.timestampISO)}  •  Extracted: ${note.extractedLabel}`,
        92,
        yCursor + 30
      );

      activeCtx.fillStyle = '#1E293B';
      activeCtx.font = '500 21px "Plus Jakarta Sans", sans-serif';
      lines.forEach((line, i) => {
        activeCtx.fillText(line, 92, yCursor + 62 + i * 28);
      });
      yCursor += boxH + 14;
    }
  }

  // Final Footer
  activeCtx.fillStyle = '#94A3B8';
  activeCtx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  activeCtx.fillText(
    'Capra — Smart Herd Monitor • Offline-First Goat Health & Herd Intelligence',
    64,
    height - 42
  );

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  pages.forEach((pageCanvas, idx) => {
    if (idx > 0) doc.addPage();
    doc.addImage(pageCanvas.toDataURL('image/png'), 'PNG', 0, 0, 595.28, 841.89);
  });
  const cleanFileName = goat.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.save(`Capra_${goat.rollNo.replace('#', '')}_${cleanFileName || 'Report'}.pdf`);
}

export async function generateHerdOverviewPdf(goats: GoatProfile[]): Promise<void> {
  const width = 1240;
  const height = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  const headerGrad = ctx.createLinearGradient(0, 0, width, 200);
  headerGrad.addColorStop(0, '#090A0F');
  headerGrad.addColorStop(0.6, '#0F172A');
  headerGrad.addColorStop(1, '#1D4ED8');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, width, 200);

  ctx.fillStyle = '#34D399';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CAPRA — COMPLETE HERD HEALTH REPORT', 64, 68);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Herd Overview (${goats.length} Goats)`, 64, 124);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Generated ${formatDisplayDateTime(new Date().toISOString())}`, 64, 166);

  const avgHealth =
    goats.length > 0
      ? Math.round(
          goats.reduce((sum, g) => sum + computeGoatHealthScore(g), 0) / goats.length
        )
      : 0;
  const minDoseDays =
    goats.length > 0 ? Math.min(...goats.map((g) => g.nextDoseDays)) : 0;
  const totalLogs = goats.reduce((sum, g) => sum + g.medicineLogs.length, 0);

  // KPI strip
  const kpis = [
    { label: 'Overall Herd Health', val: `${avgHealth}%` },
    { label: 'Soonest Next Dose', val: `${minDoseDays} Days` },
    { label: 'Logged Treatments', val: `${totalLogs}` },
  ];
  kpis.forEach((k, i) => {
    const x = 64 + i * 380;
    drawRoundedRect(ctx, x, 232, 352, 120, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(k.label, x + 28, 276);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(k.val, x + 28, 326);
  });

  let y = 392;
  for (const goat of goats.slice(0, 7)) {
    const score = computeGoatHealthScore(goat);
    const meta = getHealthStatusMeta(score);
    drawRoundedRect(ctx, 64, y, width - 128, 164, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    const img = goat.avatarUrl ? await loadImage(goat.avatarUrl) : null;
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(146, y + 82, 50, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, 96, y + 32, 100, 100);
      ctx.restore();
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.arc(146, y + 82, 50, 0, Math.PI * 2);
      ctx.fillStyle = '#EFF6FF';
      ctx.fill();
      ctx.strokeStyle = '#0A84FF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#0A84FF';
      ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(goat.rollNo, 146, y + 82);
      ctx.restore();
    }

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${goat.rollNo}  ${goat.name}`, 224, y + 54);

    ctx.fillStyle = '#475569';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Next Dose: ${goat.nextDoseDays} Days  •  ${goat.medicineLogs.length} Medicines  •  ${goat.notes.length} Notes`,
      224,
      y + 92
    );

    const lastNote = goat.notes[goat.notes.length - 1];
    ctx.fillStyle = '#059669';
    ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      lastNote
        ? `Latest Note: ${lastNote.extractedLabel} (${formatShortMonthDay(lastNote.timestampISO)})`
        : 'No notes recorded yet',
      224,
      y + 128
    );

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${score}%`, width - 210, y + 78);
    ctx.fillStyle = '#059669';
    ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(meta.label, width - 210, y + 110);

    y += 184;
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Capra — Smart Herd Monitor • Offline-First Goat Health & Herd Intelligence', 64, height - 42);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 595.28, 841.89);
  doc.save(`Capra_Herd_Summary_${new Date().toISOString().slice(0, 10)}.pdf`);
}

function formatCompactMedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${formatShortMonthDay(iso)} ${d.getFullYear()}`;
}

export async function generateChartOnlyHerdPdf(
  goats: GoatProfile[],
  chartCanvases: Record<string, HTMLCanvasElement | null>,
  isLightTheme = false
): Promise<void> {
  if (goats.length === 0) return;

  const width = 1240;
  const height = 1754; // A4 at ~150dpi
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageSize = 2; // 2 goats per page so chart graph + medicines fit clearly

  const totalPages = Math.ceil(goats.length / pageSize);

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, width, height);

    // Compact top header banner
    const headerH = pageIdx === 0 ? 170 : 112;
    const headerGrad = ctx.createLinearGradient(0, 0, width, headerH);
    headerGrad.addColorStop(0, '#000000');
    headerGrad.addColorStop(0.6, '#0F172A');
    headerGrad.addColorStop(1, '#0A84FF');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, width, headerH);

    if (pageIdx === 0) {
      ctx.fillStyle = '#30D158';
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('CAPRA — HEALTH CHART REPORT', 64, 58);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`All Goats Health Charts (${goats.length})`, 64, 108);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `Generated ${formatDisplayDateTime(new Date().toISOString())}  •  Page ${pageIdx + 1} of ${totalPages}`,
        64,
        144
      );
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('CAPRA — HEALTH CHARTS (CONTINUED)', 64, 58);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Page ${pageIdx + 1} of ${totalPages}`, 64, 90);
    }

    const slice = goats.slice(pageIdx * pageSize, (pageIdx + 1) * pageSize);
    let yCursor = headerH + 36;
    const cardHeight = 700;

    for (const goat of slice) {
      const score = computeGoatHealthScore(goat);
      const statusMeta = getHealthStatusMeta(score);

      // Card container
      drawRoundedRect(ctx, 56, yCursor, width - 112, cardHeight, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 1. Goat Profile (Avatar, Roll No, Name)
      const avatarImg = goat.avatarUrl ? await loadImage(goat.avatarUrl) : null;
      const cx = 134;
      const cy = yCursor + 76;
      if (avatarImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 48, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(avatarImg, cx - 48, cy - 48, 96, 96);
        ctx.restore();
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 48, 0, Math.PI * 2);
        ctx.fillStyle = '#EFF6FF';
        ctx.fill();
        ctx.strokeStyle = '#0A84FF';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#0A84FF';
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(goat.rollNo, cx, cy);
        ctx.restore();
      }

      ctx.fillStyle = '#0A84FF';
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(goat.rollNo, 204, yCursor + 58);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(goat.name, 204, yCursor + 100);

      // 2. Current Health Score (%)
      drawRoundedRect(ctx, width - 292, yCursor + 30, 208, 92, 16);
      ctx.fillStyle = score >= 80 ? '#ECFDF5' : '#FFFBEB';
      ctx.fill();
      ctx.strokeStyle = score >= 80 ? '#10B981' : '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = score >= 80 ? '#047857' : '#B45309';
      ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${score}%`, width - 266, yCursor + 76);
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(statusMeta.label, width - 266, yCursor + 106);

      // 3. Medicines Given (Names & Dates ONLY — No photos)
      const medTop = yCursor + 148;
      drawRoundedRect(ctx, 84, medTop, width - 168, 126, 14);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Medicines Given', 108, medTop + 34);

      const sortedMeds = [...goat.medicineLogs].sort(
        (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
      );

      if (sortedMeds.length === 0) {
        ctx.fillStyle = '#64748B';
        ctx.font = '400 19px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('No medicines recorded yet.', 108, medTop + 72);
      } else {
        const medSummary = sortedMeds
          .slice(0, 6)
          .map((m) => `${m.medicineName} (${formatCompactMedDate(m.timestampISO)})`)
          .join('   •   ');
        ctx.fillStyle = '#0F172A';
        ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
        const lines = wrapCanvasText(ctx, medSummary, width - 220).slice(0, 2);
        lines.forEach((line, idx) => {
          ctx.fillText(line, 108, medTop + 70 + idx * 30);
        });
      }

      // 4. Health Chart Graph Visual
      const chartBoxTop = medTop + 146;
      const chartBoxH = 380;
      drawRoundedRect(ctx, 84, chartBoxTop, width - 168, chartBoxH, 16);
      ctx.fillStyle = isLightTheme ? '#F1F5F9' : '#0B101B';
      ctx.fill();
      if (isLightTheme) {
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      const chartCanvas = chartCanvases[goat.id];
      if (chartCanvas && chartCanvas.width > 0 && chartCanvas.height > 0) {
        const innerW = width - 208;
        const innerH = chartBoxH - 36;
        const scale = Math.min(innerW / chartCanvas.width, innerH / chartCanvas.height);
        const drawW = chartCanvas.width * scale;
        const drawH = chartCanvas.height * scale;
        const drawX = 104 + (innerW - drawW) / 2;
        const drawY = chartBoxTop + 18 + (innerH - drawH) / 2;
        ctx.drawImage(chartCanvas, drawX, drawY, drawW, drawH);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('Health chart visual unavailable.', 112, chartBoxTop + 190);
      }

      yCursor += cardHeight + 32;
    }

    // Footer
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Capra — Smart Herd Monitor • Health Chart Report', 64, height - 38);

    if (pageIdx > 0) {
      doc.addPage();
    }
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 595.28, 841.89);
  }

  doc.save(`Capra_Health_Charts_${new Date().toISOString().slice(0, 10)}.pdf`);
}

