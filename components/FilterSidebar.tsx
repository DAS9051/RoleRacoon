"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, useTransition } from "react";

const CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "swe", label: "Software Engineering" },
  { value: "data", label: "Data / ML" },
  { value: "research", label: "Research" },
];

const EMPLOYMENT_TYPES = [
  { value: "", label: "Any Work Mode" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "on-site", label: "On-site" },
];

const POSTED_WINDOWS = [
  { value: "", label: "Any Time" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "14d", label: "Last 14 days" },
  { value: "30d", label: "Last 30 days" },
];

export default function FilterSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const updateParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page"); // reset to page 1 on filter change
      startTransition(() => {
        router.push(`${pathname}?${params.toString()}`);
      });
    },
    [router, pathname, searchParams]
  );

  const get = (key: string) => searchParams.get(key) ?? "";

  return (
    <aside
      className={`space-y-5 transition-opacity ${isPending ? "opacity-50" : ""}`}
      aria-label="Job filters"
    >
      {/* Keywords */}
      <div>
        <label htmlFor="keywords" className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
          Keywords
        </label>
        <input
          id="keywords"
          type="search"
          defaultValue={get("keywords")}
          placeholder="e.g. React, Golang, NLP..."
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-raccoon-500 focus:outline-none focus:ring-1 focus:ring-raccoon-500"
          onBlur={(e) => updateParam("keywords", e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") updateParam("keywords", (e.target as HTMLInputElement).value);
          }}
        />
      </div>

      {/* Category */}
      <FilterSelect
        id="category"
        label="Category"
        options={CATEGORIES}
        value={get("category")}
        onChange={(v) => updateParam("category", v)}
      />

      {/* Work Mode */}
      <FilterSelect
        id="employmentType"
        label="Work Mode"
        options={EMPLOYMENT_TYPES}
        value={get("employmentType")}
        onChange={(v) => updateParam("employmentType", v)}
      />

      {/* Posted Window */}
      <FilterSelect
        id="postedWindow"
        label="Posted Within"
        options={POSTED_WINDOWS}
        value={get("postedWindow")}
        onChange={(v) => updateParam("postedWindow", v)}
      />

      {/* Ghost filter toggles */}
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
          Anti-Ghost Filter
        </p>
        <ToggleRow
          id="includelikelyclosed"
          label="Show likely-closed"
          checked={get("includelikelyclosed") === "true"}
          onChange={(v) => updateParam("includelikelyclosed", v ? "true" : "")}
        />
        <ToggleRow
          id="includeclosed"
          label="Show confirmed closed"
          checked={get("includeclosed") === "true"}
          onChange={(v) => updateParam("includeclosed", v ? "true" : "")}
        />
      </div>

      {/* Clear */}
      <button
        onClick={() => {
          startTransition(() => router.push(pathname));
        }}
        className="w-full rounded-lg border border-gray-300 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
      >
        Clear filters
      </button>
    </aside>
  );
}

function FilterSelect({
  id,
  label,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-raccoon-500 focus:outline-none focus:ring-1 focus:ring-raccoon-500"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ToggleRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-2">
      <span className="text-sm text-gray-700">{label}</span>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-raccoon-500 focus:ring-offset-2 ${
          checked ? "bg-raccoon-600" : "bg-gray-300"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
            checked ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}
