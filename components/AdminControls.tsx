"use client";

import { useState } from "react";

interface RunResult {
  status: string;
  message?: string;
  data?: unknown;
}

export default function AdminControls() {
  const [token, setToken] = useState("");
  const [result, setResult] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  async function callAdmin(endpoint: string, body: Record<string, unknown> = {}) {
    setLoading(endpoint);
    setResult(null);
    try {
      const res = await fetch(`/api/admin/${endpoint}`, {
        method: endpoint === "runs" ? "GET" : "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": token,
        },
        body: endpoint === "runs" ? undefined : JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ status: "error", message: data.error ?? "Request failed" });
      } else {
        setResult({ status: "ok", data });
      }
    } catch (err) {
      setResult({ status: "error", message: (err as Error).message });
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-base font-semibold text-gray-800">Run Controls</h2>

      {/* Token input */}
      <div className="mb-4">
        <label htmlFor="adminToken" className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
          Admin Token
        </label>
        <input
          id="adminToken"
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="ADMIN_TOKEN from .env"
          className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-raccoon-500 focus:outline-none focus:ring-1 focus:ring-raccoon-500"
        />
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-3">
        <ActionButton
          label="Run All Scrapes"
          onClick={() => callAdmin("scrape")}
          loading={loading === "scrape"}
          color="raccoon"
        />
        <ActionButton
          label="Run Verification"
          onClick={() => callAdmin("verify", { limit: 50 })}
          loading={loading === "verify"}
          color="blue"
        />
        <ActionButton
          label="View Run Logs"
          onClick={() => callAdmin("runs")}
          loading={loading === "runs"}
          color="gray"
        />
      </div>

      {/* Result */}
      {result && (
        <div
          className={`mt-4 rounded-lg p-3 text-sm font-mono overflow-x-auto ${
            result.status === "error"
              ? "bg-red-50 text-red-700 border border-red-200"
              : "bg-gray-50 text-gray-800 border border-gray-200"
          }`}
        >
          <pre className="whitespace-pre-wrap break-words">
            {result.status === "error"
              ? result.message
              : JSON.stringify(result.data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  loading,
  color,
}: {
  label: string;
  onClick: () => void;
  loading: boolean;
  color: "raccoon" | "blue" | "gray";
}) {
  const colorMap = {
    raccoon: "bg-raccoon-600 text-white hover:bg-raccoon-700",
    blue: "bg-blue-600 text-white hover:bg-blue-700",
    gray: "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50",
  };

  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${colorMap[color]}`}
    >
      {loading && (
        <svg
          className="h-4 w-4 animate-spin"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      )}
      {label}
    </button>
  );
}
