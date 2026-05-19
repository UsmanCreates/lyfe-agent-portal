"use client";

import { format } from "date-fns";
import {
  CalendarIcon,
  Download,
  ListFilter,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { TransactionStatus } from "@/types";

interface Props {
  search: string;
  onSearchChange: (s: string) => void;
  dateRange: DateRange;
  onDateRangeChange: (next: DateRange) => void;
  statuses: ReadonlyArray<TransactionStatus>;
  onStatusesChange: (next: ReadonlyArray<TransactionStatus>) => void;
  onExport: () => void;
  onClear: () => void;
  isExporting: boolean;
  // Show "Clear filters" only when at least one filter is non-default.
  isFiltered: boolean;
}

const STATUS_OPTIONS: Array<{ value: TransactionStatus; label: string }> = [
  { value: "success", label: "Success" },
  { value: "failed", label: "Failed" },
  { value: "pending", label: "Pending" },
];

export function FilterBar({
  search,
  onSearchChange,
  dateRange,
  onDateRangeChange,
  statuses,
  onStatusesChange,
  onExport,
  onClear,
  isExporting,
  isFiltered,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Search — grows to consume available row width on desktop */}
      <div className="relative min-w-[180px] flex-1">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search reference or phone…"
          className="pl-9"
          aria-label="Search transactions"
        />
      </div>

      <DateRangeButton value={dateRange} onChange={onDateRangeChange} />

      <StatusMultiSelect
        selected={statuses}
        onChange={onStatusesChange}
      />

      <Button
        type="button"
        variant="outline"
        onClick={onExport}
        disabled={isExporting}
      >
        <Download className="mr-2 h-4 w-4" />
        {isExporting ? "Exporting…" : "Export CSV"}
      </Button>

      {isFiltered && (
        <Button
          type="button"
          variant="link"
          onClick={onClear}
          className="h-auto px-2 text-xs text-muted-foreground"
        >
          <X className="mr-1 h-3 w-3" />
          Clear filters
        </Button>
      )}
    </div>
  );
}

// ---------- Date range picker ----------

function DateRangeButton({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (next: DateRange) => void;
}) {
  // The popover is uncontrolled; opening it lazily mounts the calendar.
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "min-w-[200px] justify-start font-normal",
            !value.from && "text-muted-foreground",
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {value.from ? (
            value.to ? (
              <>
                {format(value.from, "MMM d, yyyy")} – {format(value.to, "MMM d, yyyy")}
              </>
            ) : (
              <>
                {format(value.from, "MMM d, yyyy")} – …
              </>
            )
          ) : (
            "Pick a date range"
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          selected={value}
          onSelect={(next) => {
            // react-day-picker hands us `undefined` when the user clears
            // the selection — surface an empty range rather than letting
            // a null state crash downstream filtering.
            onChange(next ?? { from: undefined, to: undefined });
          }}
          numberOfMonths={2}
          captionLayout="dropdown"
        />
      </PopoverContent>
    </Popover>
  );
}

// ---------- Status multi-select ----------

function StatusMultiSelect({
  selected,
  onChange,
}: {
  selected: ReadonlyArray<TransactionStatus>;
  onChange: (next: ReadonlyArray<TransactionStatus>) => void;
}) {
  const [open, setOpen] = useState(false);
  const label =
    selected.length === 0
      ? "Status: All"
      : selected.length === 1
        ? `Status: ${STATUS_OPTIONS.find((o) => o.value === selected[0])?.label}`
        : `Status: ${selected.length} selected`;

  function toggle(value: TransactionStatus) {
    const next = selected.includes(value)
      ? selected.filter((v) => v !== value)
      : [...selected, value];
    onChange(next);
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline">
          <ListFilter className="mr-2 h-4 w-4" />
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel>Filter status</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {STATUS_OPTIONS.map((opt) => (
          <DropdownMenuCheckboxItem
            key={opt.value}
            checked={selected.includes(opt.value)}
            onCheckedChange={() => toggle(opt.value)}
            // Keep menu open so the user can toggle multiple in a row.
            onSelect={(e) => e.preventDefault()}
          >
            {opt.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
