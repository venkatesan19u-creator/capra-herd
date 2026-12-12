import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Baby,
  BellRing,
  Check,
  Clock,
  IndianRupee,
  Pill,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  GoatProfile,
  LedgerEntry,
  LedgerEntryType,
  MedicineLog,
  VetMemoryRule,
} from '../types';
import { scanGoatActivityAndHealth } from '../utils/activityScanner';
import { formatDisplayDateTime, formatShortMonthDay } from '../utils/noteParser';

interface ScheduleViewProps {
  goats: GoatProfile[];
  vetRules: VetMemoryRule[];
  notificationsEnabled: boolean;
  onOpenAddGoat: () => void;
  onQuickMarkDoseGiven: (goatId: string) => void;
  onAdjustNextDoseDays: (goatId: string, delta: number) => void;
  onOpenNotifications: () => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  goats,
  vetRules,
  notificationsEnabled,
  onOpenAddGoat,
  onQuickMarkDoseGiven,
  onAdjustNextDoseDays,
  onOpenNotifications,
}) => {
  const scannedSorted = goats
    .map((goat) => ({
      goat,
      scan: scanGoatActivityAndHealth(goat, vetRules),
    }))
    .sort((a, b) => a.scan.daysRemaining - b.scan.daysRemaining);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="ios-title text-[22px] sm:text-2xl font-semibold text-white">
            Dose Schedule
          </h1>
          <p className="text-xs sm:text-[13px] font-normal text-[#8E8E93]">
            Memory-driven timeline &amp; activity scan
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="ios-pill flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-white min-h-[44px] shrink-0 whitespace-nowrap"
        >
          <BellRing
            className={`h-4 w-4 stroke-[2] ${
              notificationsEnabled ? 'text-[#30D158]' : 'text-[#8E8E93]'
            }`}
          />
          <span>{notificationsEnabled ? 'Alerts On' : 'Set Alerts'}</span>
        </button>
      </header>

      {scannedSorted.length === 0 ? (
        <div className="ios-glass rounded-[28px] p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-white">No Goats Scheduled</p>
          <p className="text-xs text-[#8E8E93]">
            Register a goat to track upcoming medicine dose dates.
          </p>
          <button
            type="button"
            onClick={onOpenAddGoat}
            className="ios-blue-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-medium min-h-[44px]"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            <span>Add Goat</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {scannedSorted.map(({ goat, scan }) => {
            const isUrgent = scan.daysRemaining <= 3;
            const dueDateLabel = goat.nextDueDateISO
              ? formatShortMonthDay(goat.nextDueDateISO)
              : null;

            return (
              <div key={goat.id} className="ios-glass rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {goat.avatarUrl ? (
                      <img
                        src={goat.avatarUrl}
                        alt={goat.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-full object-cover border border-white/20"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] text-xs font-bold text-[#0A84FF] tabular-nums">
                        {goat.rollNo}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[#0A84FF] tabular-nums">
                          {goat.rollNo}
                        </span>
                        <h2 className="ios-title truncate text-sm sm:text-base font-semibold text-white">
                          {goat.name}
                        </h2>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-normal text-[#0A84FF]">
                        Next: {scan.nextMedicineName}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-sm font-light tabular-nums ${
                        scan.daysRemaining < 0
                          ? 'text-[#FF453A]'
                          : isUrgent
                            ? 'text-[#30D158]'
                            : 'text-white'
                      }`}
                    >
                      {scan.daysRemaining < 0
                        ? `Overdue ${Math.abs(scan.daysRemaining)}d`
                        : scan.daysRemaining === 0
                          ? 'Due Today'
                          : `In ${scan.daysRemaining} Days`}
                    </span>
                    <p className="text-[11px] text-[#8E8E93] tabular-nums">
                      {dueDateLabel
                        ? `Due ${dueDateLabel}`
                        : `${goat.medicineLogs.length} ${
                            goat.medicineLogs.length === 1 ? 'dose' : 'doses'
                          } logged`}
                    </p>
                  </div>
                </div>

                {/* Activity & Health Scanner Summary */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8E8E93]">
                    <Activity className="h-3.5 w-3.5 text-[#0A84FF]" />
                    <span className="truncate">{scan.lastGivenText}</span>
                  </div>
                  {scan.kiddingBadgeLabel && (
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#30D158]">
                      <Baby className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {scan.kiddingBadgeLabel}
                        {scan.kiddingDueDateLabel
                          ? ` (${scan.kiddingDueDateLabel})`
                          : ''}
                      </span>
                    </div>
                  )}
                  {scan.noteSummaryText && (
                    <p className="text-[11px] text-[#D1D1D6] truncate pl-5">
                      {scan.noteSummaryText}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAdjustNextDoseDays(goat.id, -1)}
                      className="ios-pill flex h-10 min-w-[46px] items-center justify-center rounded-full px-3 text-xs font-medium text-white tabular-nums"
                      aria-label={`Decrease days for ${goat.name}`}
                    >
                      -1d
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustNextDoseDays(goat.id, 1)}
                      className="ios-pill flex h-10 min-w-[46px] items-center justify-center rounded-full px-3 text-xs font-medium text-white tabular-nums"
                      aria-label={`Increase days for ${goat.name}`}
                    >
                      +1d
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickMarkDoseGiven(goat.id)}
                    className="ios-emerald-btn flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium min-h-[44px] active:scale-95 whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2]" />
                    <span>Mark Dose Given</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const EXPENSE_CATEGORIES = [
  'Feed',
  'Medicine',
  'Vet / Other',
];

const INCOME_CATEGORIES = [
  'Goat Sale',
  'Kid Sale',
  'Milk / Other Income',
];

function formatInr(value: number): string {
  return `₹${Math.abs(value).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
}

interface MedicineLogbookViewProps {
  goats: GoatProfile[];
  ledgerEntries: LedgerEntry[];
  onOpenAddGoat: () => void;
  onOpenAddMedicine: () => void;
  onDeleteMedicineLog: (goatId: string, logId: string) => void;
  onAddLedgerEntry: (entry: LedgerEntry) => void;
  onDeleteLedgerEntry: (entryId: string) => void;
}

export const MedicineLogbookView: React.FC<MedicineLogbookViewProps> = ({
  goats,
  ledgerEntries,
  onOpenAddGoat,
  onOpenAddMedicine,
  onDeleteMedicineLog,
  onAddLedgerEntry,
  onDeleteLedgerEntry,
}) => {
  const [subTab, setSubTab] = useState<'medicines' | 'ledger'>('medicines');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterGoatId, setFilterGoatId] = useState<string>('all');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Farm Ledger state
  const [entryType, setEntryType] = useState<LedgerEntryType>('expense');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [dateInput, setDateInput] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [ledgerGoatId, setLedgerGoatId] = useState<string>('');
  const [confirmDeleteLedgerId, setConfirmDeleteLedgerId] = useState<
    string | null
  >(null);

  const allEntries = useMemo(() => {
    const entries: Array<
      MedicineLog & { goatName: string; rollNo: string; goatAvatar: string }
    > = [];
    for (const goat of goats) {
      for (const log of goat.medicineLogs) {
        entries.push({
          ...log,
          goatName: goat.name,
          rollNo: goat.rollNo,
          goatAvatar: goat.avatarUrl,
        });
      }
    }
    return entries.sort(
      (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
    );
  }, [goats]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (filterGoatId !== 'all' && entry.goatId !== filterGoatId) return false;
      if (!q) return true;
      return (
        entry.medicineName.toLowerCase().includes(q) ||
        entry.goatName.toLowerCase().includes(q) ||
        entry.rollNo.toLowerCase().includes(q)
      );
    });
  }, [allEntries, filterGoatId, searchQuery]);

  const ledgerSummary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    for (const item of ledgerEntries) {
      if (item.type === 'income') totalIncome += item.amount;
      else totalExpense += item.amount;
    }
    return {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
    };
  }, [ledgerEntries]);

  const sortedLedger = useMemo(
    () =>
      [...ledgerEntries].sort(
        (a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime()
      ),
    [ledgerEntries]
  );

  const handleTypeSwitch = (nextType: LedgerEntryType) => {
    setEntryType(nextType);
    setCategory(
      nextType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]
    );
  };

  const handleSaveLedger = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amountInput.trim());
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return;

    const chosenDateISO = dateInput
      ? new Date(`${dateInput}T12:00:00`).toISOString()
      : new Date().toISOString();

    onAddLedgerEntry({
      id: `ledger-${Date.now()}`,
      type: entryType,
      category,
      amount: Number(parsedAmount.toFixed(2)),
      note: noteInput.trim(),
      dateISO: chosenDateISO,
      goatId: ledgerGoatId || undefined,
    });

    setAmountInput('');
    setNoteInput('');
  };

  const activeCategories =
    entryType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="ios-title text-[22px] sm:text-2xl font-semibold text-white">
            {subTab === 'medicines' ? 'Medicine Logbook' : 'Farm Ledger'}
          </h1>
          <p className="text-xs sm:text-[13px] font-normal text-[#8E8E93]">
            {subTab === 'medicines'
              ? 'Herd treatments, timestamps & quick entry'
              : 'Expenses, goat sales & net farm profit'}
          </p>
        </div>

        {subTab === 'medicines' && goats.length > 0 && (
          <button
            type="button"
            onClick={onOpenAddMedicine}
            className="ios-blue-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium min-h-[44px] shrink-0 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            <span>Quick Log</span>
          </button>
        )}
      </header>

      {/* Top Segmented Switcher: Medicines | Farm Ledger */}
      <div className="ios-dock-capsule grid grid-cols-2 gap-1 rounded-full p-1">
        <button
          type="button"
          onClick={() => setSubTab('medicines')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-medium transition whitespace-nowrap ${
            subTab === 'medicines'
              ? 'ios-dock-active text-white'
              : 'text-[#8E8E93] hover:text-white'
          }`}
        >
          <Pill className="h-3.5 w-3.5 stroke-[2] text-[#0A84FF]" />
          <span>Medicines</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('ledger')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-medium transition whitespace-nowrap ${
            subTab === 'ledger'
              ? 'ios-dock-active text-white'
              : 'text-[#8E8E93] hover:text-white'
          }`}
        >
          <IndianRupee className="h-3.5 w-3.5 stroke-[2] text-[#30D158]" />
          <span>Farm Ledger</span>
        </button>
      </div>

      {subTab === 'medicines' ? (
        goats.length === 0 ? (
          <div className="ios-glass rounded-[28px] p-8 text-center space-y-3">
            <Pill className="mx-auto h-8 w-8 stroke-[2] text-[#8E8E93]" />
            <p className="text-sm font-semibold text-white">No Goats Registered Yet</p>
            <p className="text-xs font-normal text-[#8E8E93]">
              Add a goat first before logging medicines.
            </p>
            <button
              type="button"
              onClick={onOpenAddGoat}
              className="ios-blue-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-medium min-h-[44px]"
            >
              <Plus className="h-4 w-4 stroke-[2]" />
              <span>Add Goat</span>
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 stroke-[2] text-[#8E8E93]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search medicine or goat..."
                  className="w-full min-h-[44px] rounded-full border border-white/25 bg-white/[0.08] pl-10 pr-4 py-2.5 text-sm font-normal text-white placeholder:text-[#8E8E93]/75 focus:border-white/50 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setFilterGoatId('all')}
                  className={`rounded-full px-3.5 py-2 text-xs font-medium whitespace-nowrap transition min-h-[40px] ${
                    filterGoatId === 'all'
                      ? 'ios-blue-btn'
                      : 'ios-pill text-[#8E8E93] hover:text-white'
                  }`}
                >
                  All Herd ({allEntries.length})
                </button>
                {goats.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setFilterGoatId(g.id)}
                    className={`rounded-full px-3.5 py-2 text-xs font-medium whitespace-nowrap transition min-h-[40px] ${
                      filterGoatId === g.id
                        ? 'ios-blue-btn'
                        : 'ios-pill text-[#8E8E93] hover:text-white'
                    }`}
                  >
                    {g.rollNo} {g.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredEntries.length === 0 ? (
                <div className="ios-glass rounded-3xl p-8 text-center">
                  <Pill className="mx-auto h-8 w-8 text-[#8E8E93]" />
                  <p className="mt-2 text-sm text-[#8E8E93]">
                    No medicine records logged yet.
                  </p>
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const delKey = `${entry.goatId}:${entry.id}`;
                  return (
                    <div
                      key={entry.id}
                      className="ios-glass flex items-center justify-between gap-3 rounded-3xl p-3.5"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        {entry.photoDataUrl ? (
                          <img
                            src={entry.photoDataUrl}
                            alt={entry.medicineName}
                            referrerPolicy="no-referrer"
                            className="h-14 w-14 shrink-0 rounded-2xl object-cover border border-white/20"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0A84FF]/15 text-[#0A84FF]">
                            <Pill className="h-6 w-6" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-[#0A84FF] tabular-nums">
                              {entry.rollNo}
                            </span>
                            <span className="text-[#8E8E93]">·</span>
                            <span className="truncate text-[#D1D1D6]">
                              {entry.goatName}
                            </span>
                          </div>
                          <h3 className="mt-0.5 truncate text-sm sm:text-base font-semibold text-white">
                            {entry.medicineName}
                          </h3>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8E8E93] tabular-nums">
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>{formatDisplayDateTime(entry.timestampISO)}</span>
                            <span>·</span>
                            <span>Every {entry.doseIntervalDays}d</span>
                          </div>
                        </div>
                      </div>

                      {confirmDeleteKey === delKey ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteMedicineLog(entry.goatId, entry.id);
                              setConfirmDeleteKey(null);
                            }}
                            className="rounded-full bg-[#FF453A] px-3 py-2 text-xs font-medium text-white min-h-[38px]"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="ios-pill rounded-full px-3 py-2 text-xs text-white min-h-[38px]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          aria-label={`Delete ${entry.medicineName}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#8E8E93] hover:bg-red-500/15 hover:text-[#FF453A]"
                        >
                          <Trash2 className="h-4 w-4 stroke-[2]" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        )
      ) : (
        /* FARM EXPENSE & SALES LEDGER */
        <div className="space-y-4">
          {/* 3 Summary Cards: Total Income, Total Expense, Net Profit/Loss */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="ios-glass rounded-2xl p-3 space-y-1">
              <p className="text-[11px] font-normal text-[#8E8E93] truncate">
                Income
              </p>
              <p className="text-base sm:text-lg font-light text-[#30D158] tabular-nums truncate">
                {formatInr(ledgerSummary.totalIncome)}
              </p>
            </div>

            <div className="ios-glass rounded-2xl p-3 space-y-1">
              <p className="text-[11px] font-normal text-[#8E8E93] truncate">
                Expense
              </p>
              <p className="text-base sm:text-lg font-light text-[#FF453A] tabular-nums truncate">
                {formatInr(ledgerSummary.totalExpense)}
              </p>
            </div>

            <div className="ios-glass rounded-2xl p-3 space-y-1">
              <p className="text-[11px] font-normal text-[#8E8E93] truncate">
                {ledgerSummary.netProfit >= 0 ? 'Net Profit' : 'Net Loss'}
              </p>
              <p
                className={`text-base sm:text-lg font-light tabular-nums truncate ${
                  ledgerSummary.netProfit >= 0
                    ? 'text-[#30D158]'
                    : 'text-[#FF453A]'
                }`}
              >
                {ledgerSummary.netProfit < 0 ? '-' : ''}
                {formatInr(ledgerSummary.netProfit)}
              </p>
            </div>
          </div>

          {/* Add Expense / Income Form */}
          <form
            onSubmit={handleSaveLedger}
            className="ios-glass rounded-[28px] p-4 space-y-3"
          >
            <div className="ios-dock-capsule grid grid-cols-2 gap-1 rounded-full p-1">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition ${
                  entryType === 'expense'
                    ? 'ios-dock-active text-white'
                    : 'text-[#8E8E93] hover:text-white'
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5 stroke-[2] text-[#FF453A]" />
                <span>Expense</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('income')}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition ${
                  entryType === 'income'
                    ? 'ios-dock-active text-white'
                    : 'text-[#8E8E93] hover:text-white'
                }`}
              >
                <ArrowDownLeft className="h-3.5 w-3.5 stroke-[2] text-[#30D158]" />
                <span>Income</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[#8E8E93] mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-white/25 bg-[#1C1C1E] px-3.5 py-2 text-xs sm:text-sm text-white focus:border-white/50 focus:outline-none"
                >
                  {activeCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#8E8E93] mb-1">
                  Amount (₹)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={amountInput}
                  onChange={(e) =>
                    setAmountInput(e.target.value.replace(/[^0-9.]/g, ''))
                  }
                  placeholder="e.g., 1500"
                  className="w-full min-h-[44px] rounded-2xl border border-white/25 bg-white/[0.08] px-3.5 py-2 text-sm font-medium text-white tabular-nums placeholder:text-[#8E8E93]/65 focus:border-white/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[#8E8E93] mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-white/25 bg-white/[0.08] px-3.5 py-2 text-sm text-white tabular-nums focus:border-white/50 focus:outline-none"
                />
              </div>

              {goats.length > 0 && (
                <div>
                  <label className="block text-[11px] font-medium text-[#8E8E93] mb-1">
                    Goat (Optional)
                  </label>
                  <select
                    value={ledgerGoatId}
                    onChange={(e) => setLedgerGoatId(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl border border-white/25 bg-[#1C1C1E] px-3.5 py-2 text-xs sm:text-sm text-white focus:border-white/50 focus:outline-none"
                  >
                    <option value="">All Farm / General</option>
                    {goats.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.rollNo} — {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#8E8E93] mb-1">
                Note
              </label>
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="e.g., 2 bags feed / Sold male kid"
                className="w-full min-h-[44px] rounded-2xl border border-white/25 bg-white/[0.08] px-3.5 py-2 text-sm text-white placeholder:text-[#8E8E93]/65 focus:border-white/50 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className={`w-full min-h-[46px] rounded-full py-2.5 text-sm font-medium transition active:scale-[0.98] ${
                entryType === 'income'
                  ? 'ios-emerald-btn'
                  : 'ios-blue-btn'
              }`}
            >
              {entryType === 'income' ? 'Save Income' : 'Save Expense'}
            </button>
          </form>

          {/* Ledger History List */}
          <div className="space-y-2.5">
            {sortedLedger.length === 0 ? (
              <div className="ios-glass rounded-3xl p-8 text-center">
                <IndianRupee className="mx-auto h-8 w-8 text-[#8E8E93]" />
                <p className="mt-2 text-sm text-[#8E8E93]">
                  No farm income or expense entries yet.
                </p>
              </div>
            ) : (
              sortedLedger.map((item) => {
                const taggedGoat = item.goatId
                  ? goats.find((g) => g.id === item.goatId)
                  : undefined;

                return (
                  <div
                    key={item.id}
                    className="ios-glass flex items-center justify-between gap-3 rounded-2xl p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          item.type === 'income'
                            ? 'bg-[#30D158]/15 text-[#30D158]'
                            : 'bg-[#FF453A]/15 text-[#FF453A]'
                        }`}
                      >
                        {item.type === 'income' ? (
                          <ArrowDownLeft className="h-5 w-5" />
                        ) : (
                          <ArrowUpRight className="h-5 w-5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {item.category}
                        </p>
                        <p className="truncate text-xs text-[#8E8E93]">
                          {formatShortMonthDay(item.dateISO)}
                          {taggedGoat ? ` · ${taggedGoat.rollNo}` : ''}
                          {item.note ? ` · ${item.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          item.type === 'income'
                            ? 'text-[#30D158]'
                            : 'text-[#FF453A]'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}
                        {formatInr(item.amount)}
                      </span>

                      {confirmDeleteLedgerId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteLedgerEntry(item.id);
                              setConfirmDeleteLedgerId(null);
                            }}
                            className="rounded-full bg-[#FF453A] px-2.5 py-1 text-[11px] font-medium text-white min-h-[34px]"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLedgerId(null)}
                            className="ios-pill rounded-full px-2.5 py-1 text-[11px] text-white min-h-[34px]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLedgerId(item.id)}
                          aria-label={`Delete ledger entry ${item.category}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-[#8E8E93] hover:bg-red-500/15 hover:text-[#FF453A]"
                        >
                          <Trash2 className="h-4 w-4 stroke-[2]" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
