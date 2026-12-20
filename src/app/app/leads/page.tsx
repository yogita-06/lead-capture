"use client";

import * as React from "react";
import Link from "next/link";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  Download,
  ExternalLink,
  Search,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatRelativeDate } from "@/lib/utils";

interface LeadItem {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  company: string | null;
  serviceInterested: string | null;
  sourceName: string;
  qualificationScore: number;
  classification: string;
  priority: string;
  status: string;
  stageName: string | null;
  assignedName: string | null;
  estimatedValue: number;
  nextFollowUpAt: string | null;
  createdAt: string;
}

const columnHelper = createColumnHelper<LeadItem>();

export default function LeadsPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<LeadItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [classification, setClassification] = React.useState("all");
  const [source, setSource] = React.useState("all");
  const [sortBy, setSortBy] = React.useState("createdAt");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [loading, setLoading] = React.useState(true);
  const [selectedIds, setSelectedIds] = React.useState<Record<string, boolean>>({});
  const [importOpen, setImportOpen] = React.useState(false);
  const [csvText, setCsvText] = React.useState(
    "firstName,lastName,email,company,serviceInterested,budgetRange,timeline\nTaylor,Morgan,taylor.morgan@example.com,Vanguard Co,AI Lead Automation,$8,000 - $15,000,Within 1 month"
  );
  const [importing, setImporting] = React.useState(false);

  const fetchLeads = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "15",
        search,
        classification,
        source,
        sortBy,
        sortDir,
      });
      const res = await fetch(`/api/leads?${qs.toString()}`);
      const json = await res.json();
      if (json.ok) {
        setItems(json.data.items);
        setTotal(json.data.pagination.total);
        setTotalPages(json.data.pagination.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, classification, source, sortBy, sortDir]);

  React.useEffect(() => {
    const t = setTimeout(fetchLeads, 150);
    return () => clearTimeout(t);
  }, [fetchLeads]);

  const selectedList = Object.entries(selectedIds)
    .filter(([, v]) => v)
    .map(([id]) => id);

  async function handleBulkArchive() {
    if (selectedList.length === 0) return;
    const res = await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedList, action: "archive" }),
    });
    if (res.ok) {
      toast({ title: `Archived ${selectedList.length} lead(s)` });
      setSelectedIds({});
      fetchLeads();
    }
  }

  function handleExportCsv() {
    const headers = [
      "First Name",
      "Last Name",
      "Email",
      "Company",
      "Source",
      "Score",
      "Classification",
      "Stage",
      "Est. Value",
    ];
    const rows = items.map((l) => [
      l.firstName,
      l.lastName,
      l.email,
      l.company || "",
      l.sourceName,
      String(l.qualificationScore),
      l.classification,
      l.stageName || "",
      String(l.estimatedValue),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "leadpilot-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    try {
      const lines = csvText.trim().split(/\r?\n/);
      if (lines.length < 2) {
        toast({ title: "CSV must include header and at least one row", type: "error" });
        return;
      }
      const headers = lines[0].split(",").map((h) => h.trim());
      const rows = lines.slice(1).map((line) => {
        const vals = line.split(",").map((v) => v.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = vals[i] ?? "";
        });
        return obj;
      });
      const res = await fetch("/api/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const json = await res.json();
      if (res.ok) {
        toast({
          title: `Imported ${json.data.imported} lead(s)`,
          description: `${json.data.duplicates} duplicate(s), ${json.data.invalidRows.length} invalid row(s).`,
        });
        setImportOpen(false);
        fetchLeads();
      }
    } finally {
      setImporting(false);
    }
  }

  const columns = React.useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: () => (
          <input
            type="checkbox"
            aria-label="Select all leads"
            checked={items.length > 0 && selectedList.length === items.length}
            onChange={(e) => {
              const next: Record<string, boolean> = {};
              if (e.target.checked) items.forEach((i) => (next[i.id] = true));
              setSelectedIds(next);
            }}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.firstName}`}
            checked={Boolean(selectedIds[row.original.id])}
            onChange={(e) =>
              setSelectedIds((prev) => ({ ...prev, [row.original.id]: e.target.checked }))
            }
          />
        ),
      }),
      columnHelper.accessor("firstName", {
        header: "Lead",
        cell: ({ row }) => (
          <Link
            href={`/app/leads/${row.original.id}`}
            className="font-medium text-foreground hover:text-primary inline-flex items-center gap-1"
          >
            <span>
              {row.original.firstName} {row.original.lastName}
            </span>
            <ExternalLink className="h-3 w-3 opacity-60" />
          </Link>
        ),
      }),
      columnHelper.accessor("company", {
        header: "Company",
        cell: ({ row }) => (
          <div>
            <div className="text-foreground">{row.original.company || "—"}</div>
            <div className="text-xs text-muted">{row.original.email}</div>
          </div>
        ),
      }),
      columnHelper.accessor("sourceName", {
        header: "Source",
        cell: ({ getValue }) => <Badge variant="neutral">{getValue()}</Badge>,
      }),
      columnHelper.accessor("qualificationScore", {
        header: () => (
          <button
            type="button"
            onClick={() => {
              setSortBy("qualificationScore");
              setSortDir((d) => (d === "desc" ? "asc" : "desc"));
            }}
            className="inline-flex items-center gap-1 cursor-pointer"
          >
            Score <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const score = row.original.qualificationScore;
          const variant =
            score >= 78 ? "success" : score >= 55 ? "primary" : score >= 35 ? "warning" : "danger";
          return (
            <Badge variant={variant} className="tabular-nums">
              {score}/100 · {row.original.classification.toUpperCase()}
            </Badge>
          );
        },
      }),
      columnHelper.accessor("stageName", {
        header: "Stage",
        cell: ({ getValue }) => (
          <span className="text-xs font-medium text-foreground">{getValue() || "New"}</span>
        ),
      }),
      columnHelper.accessor("estimatedValue", {
        header: "Est. Value",
        cell: ({ getValue }) => (
          <span className="tabular-nums font-medium">{formatCurrency(getValue())}</span>
        ),
      }),
      columnHelper.accessor("createdAt", {
        header: "Created",
        cell: ({ getValue }) => (
          <span className="text-xs text-muted">{formatRelativeDate(getValue())}</span>
        ),
      }),
    ],
    [items, selectedIds, selectedList.length]
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Leads CRM</h1>
          <p className="text-xs text-muted">
            {total} total records · Server-side search, filtering, and bulk operations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedList.length > 0 && (
            <Button variant="danger" size="sm" onClick={handleBulkArchive}>
              Archive Selected ({selectedList.length})
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <Input
            placeholder="Search name, email, or company..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter by classification"
          value={classification}
          onChange={(e) => {
            setPage(1);
            setClassification(e.target.value);
          }}
          className="w-40"
        >
          <option value="all">All Classifications</option>
          <option value="hot">Hot</option>
          <option value="warm">Warm</option>
          <option value="cold">Cold</option>
          <option value="needs_review">Needs Review</option>
        </Select>
        <Select
          aria-label="Filter by source"
          value={source}
          onChange={(e) => {
            setPage(1);
            setSource(e.target.value);
          }}
          className="w-40"
        >
          <option value="all">All Sources</option>
          <option value="Website Form">Website Form</option>
          <option value="n8n Webhook">n8n Webhook</option>
          <option value="CSV Import">CSV Import</option>
          <option value="Manual Entry">Manual Entry</option>
        </Select>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-elevated/50 text-xs font-semibold text-muted">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3 whitespace-nowrap">
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-muted">
                    Loading leads...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-muted">
                    No leads match your current filters.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-elevated/40 transition-colors">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 whitespace-nowrap">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted">
          <span>
            Page {page} of {totalPages} ({total} leads)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Leads from CSV"
        description="Paste CSV rows with header columns (firstName, lastName, email, company, serviceInterested, budgetRange, timeline)."
      >
        <form onSubmit={handleCsvImport} className="space-y-4">
          <Textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={importing}>
              {importing ? "Importing & Qualifying..." : "Run CSV Import"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
