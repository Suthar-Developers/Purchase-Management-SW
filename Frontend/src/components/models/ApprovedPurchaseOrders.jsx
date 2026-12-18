import { useState, useEffect, useMemo, useCallback } from "react";
import dayjs from "dayjs";
import { fetchApprovedPurchaseOrders } from "../../api/purchaseOrderApi";
import PurchaseOrderForm from "../../components/models/PurchaseOrderForm";
import Button from "../common/Button";

const displayValue = (value) =>
    value == null || String(value).trim() === "" ? "—" : String(value);

const normalize = (value) => String(value ?? "").trim().toLowerCase();

const formatPODate = (value) => {
    if (!value) return "—";
    const date = dayjs(value);
    return date.isValid() ? date.format("DD MMM YYYY") : "—";
};

const amountFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const formatAmount = (value) => {
    if (value == null || String(value).trim() === "") return "—";
    const amount = Number(value);
    return Number.isFinite(amount) ? amountFormatter.format(amount) : displayValue(value);
};

const matchesDate = (value, filter) => {
    if (filter === "all") return true;
    if (!value) return false;

    const date = dayjs(value);
    if (!date.isValid()) return false;

    const today = dayjs().startOf("day");
    const endOfToday = today.endOf("day");

    if (filter === "today") return date.isSame(today, "day");
    if (filter === "last7") {
        return !date.isBefore(today.subtract(6, "day")) && !date.isAfter(endOfToday);
    }
    if (filter === "last30") {
        return !date.isBefore(today.subtract(29, "day")) && !date.isAfter(endOfToday);
    }
    if (filter === "month") return date.isSame(today, "month");
    return true;
};

const STATUS_STYLES = {
    draft: "bg-slate-100 text-slate-600 ring-slate-200",
    drafted: "bg-slate-100 text-slate-600 ring-slate-200",
    pending: "bg-amber-50 text-amber-700 ring-amber-100",
    requested: "bg-indigo-50 text-indigo-700 ring-indigo-100",
    "pending approval": "bg-amber-50 text-amber-700 ring-amber-100",
    "partially approved": "bg-amber-50 text-amber-700 ring-amber-100",
    approved: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    rejected: "bg-rose-50 text-rose-700 ring-rose-100",
    reject: "bg-rose-50 text-rose-700 ring-rose-100",
    hold: "bg-amber-50 text-amber-700 ring-amber-100",
    "on hold": "bg-amber-50 text-amber-700 ring-amber-100",
    cancelled: "bg-rose-50 text-rose-700 ring-rose-100",
};

const StatusBadge = ({ status }) => (
    <span className={`inline-flex max-w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-center text-[10px] font-bold ring-1 ${STATUS_STYLES[normalize(status)] || "bg-slate-100 text-slate-600 ring-slate-200"}`}>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
        {displayValue(status)}
    </span>
);

const headerCell = "px-3 py-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-200";
const bodyCell = "px-3 py-3.5 align-middle text-xs text-slate-700";

const ApprovedPurchaseOrders = () => {
    const [approvedPOs, setApprovedPOs] = useState([]);
    const [selectedPO, setSelectedPO] = useState(null);
    const [isOpenPOForm, setIsOpenPOForm] = useState(false);
    const [search, setSearch] = useState("");
    const [dateFilter, setDateFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const loadApprovedPO = useCallback(async () => {
        setIsLoading(true);
        setLoadError("");

        try {
            const response = await fetchApprovedPurchaseOrders();
            const data = Array.isArray(response) ? response : response?.data;

            if (!Array.isArray(data)) {
                throw new Error("Invalid approved purchase order response");
            }

            setApprovedPOs(data);
        } catch (error) {
            console.error("Unable to fetch approved purchase orders:", error);
            setLoadError(error.response?.data?.message || "Unable to load approved purchase orders. Please try again.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadApprovedPO();
    }, [loadApprovedPO]);

    const openPOViewModel = (po) => {
        setSelectedPO(po);
        setIsOpenPOForm(true);
    };

    const closePOViewModel = () => {
        setIsOpenPOForm(false);
        setSelectedPO(null);
        loadApprovedPO();
    };

    const statusOptions = useMemo(() => {
        const statuses = new Map();
        approvedPOs.forEach((po) => {
            const status = String(po.po_status ?? "").trim();
            if (status && !statuses.has(normalize(status))) {
                statuses.set(normalize(status), status);
            }
        });
        return Array.from(statuses, ([value, label]) => ({ value, label }))
            .sort((a, b) => a.label.localeCompare(b.label));
    }, [approvedPOs]);

    const filteredPOs = useMemo(() => {
        const query = normalize(search);

        return approvedPOs.filter((po) => {
            const matchesSearch = !query || [
                po.po_number,
                po.po_id,
                po.projectName,
                po.vendorName,
                po.order_placed_by,
                po.initiator,
                po.initiator_number,
                po.po_status,
            ].some((value) => normalize(value).includes(query));

            const matchesStatus = !statusFilter || normalize(po.po_status) === statusFilter;
            return matchesSearch && matchesStatus && matchesDate(po.order_date, dateFilter);
        });
    }, [approvedPOs, search, statusFilter, dateFilter]);

    const hasFilters = Boolean(search.trim() || statusFilter || dateFilter !== "all");
    const selectedStatusExists = statusOptions.some((option) => option.value === statusFilter);

    const clearFilters = () => {
        setSearch("");
        setStatusFilter("");
        setDateFilter("all");
    };

    return (
        <div className="main-screen flex h-full min-h-0 flex-col overflow-hidden bg-slate-100">
            <div className="flex min-h-0 flex-1 flex-col gap-5 px-3 py-4 sm:px-5 lg:px-6">
                {/* Page heading */}
                <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div className="flex min-w-0 items-center gap-3.5">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                            <i className="fa-solid fa-file-circle-check text-lg" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                                Approved Purchase Orders
                            </h1>
                            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                                View approved purchase orders and their project and vendor details
                            </p>
                        </div>
                    </div>

                    <Button
                        type="button"
                        lable={isLoading ? "Refreshing..." : "Refresh"}
                        preIcon={<i className={`fa-solid fa-rotate-right text-xs ${isLoading ? "fa-spin" : ""}`} aria-hidden="true" />}
                        disabled={isLoading}
                        onClick={loadApprovedPO}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    />
                </header>

                {/* Approved order workspace */}
                <section className="flex min-h-0 w-full flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                                Approved Orders
                            </h2>
                            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700" aria-label={`${approvedPOs.length} approved purchase orders`}>
                                {approvedPOs.length}
                            </span>
                        </div>

                        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">
                            <div className="relative w-full min-w-50 sm:w-64">
                                <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden="true" />
                                <input
                                    type="search"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    aria-label="Search approved purchase orders"
                                    placeholder="Search PO no., project, vendor..."
                                    className="block w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                                />
                            </div>

                            <div className="relative min-w-32.5">
                                <i className="fa-solid fa-filter pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" aria-hidden="true" />
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    aria-label="Filter by PO status"
                                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-8 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                                >
                                    <option value="">All statuses</option>
                                    {statusFilter && !selectedStatusExists && <option value={statusFilter}>{statusFilter}</option>}
                                    {statusOptions.map((option) => (
                                        <option key={option.value} value={option.value}>{option.label}</option>
                                    ))}
                                </select>
                                <i className="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" aria-hidden="true" />
                            </div>

                            <div className="relative min-w-35">
                                <i className="fa-regular fa-calendar pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500" aria-hidden="true" />
                                <select
                                    value={dateFilter}
                                    onChange={(e) => setDateFilter(e.target.value)}
                                    aria-label="Filter by PO date"
                                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                                >
                                    <option value="all">All dates</option>
                                    <option value="today">Today</option>
                                    <option value="last7">Last 7 days</option>
                                    <option value="last30">Last 30 days</option>
                                    <option value="month">This month</option>
                                </select>
                                <i className="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" aria-hidden="true" />
                            </div>

                            {hasFilters && (
                                <button type="button" onClick={clearFilters} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-indigo-600">
                                    Clear filters
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Ten-column table with independent scrolling */}
                    <div className="min-h-0 overflow-auto overscroll-contain px-4 sm:px-5">
                        <div className="min-w-307.5 rounded-xl border border-slate-200">
                            <table className="w-full table-fixed border-separate border-spacing-0 text-xs">
                                <colgroup>
                                    <col className="w-[12%]" />
                                    <col className="w-[9%]" />
                                    <col className="w-[12%]" />
                                    <col className="w-[13%]" />
                                    <col className="w-[10%]" />
                                    <col className="w-[10%]" />
                                    <col className="w-[10%]" />
                                    <col className="w-[11%]" />
                                    <col className="w-[8%]" />
                                    <col className="w-[5%]" />
                                </colgroup>
                                <thead className="sticky top-0 z-20 bg-slate-900">
                                    <tr>
                                        <th scope="col" className={`${headerCell} rounded-tl-[11px] text-left`}>PO No.</th>
                                        <th scope="col" className={`${headerCell} text-center`}>PO Date</th>
                                        <th scope="col" className={`${headerCell} text-left`}>Project</th>
                                        <th scope="col" className={`${headerCell} text-left`}>Vendor</th>
                                        <th scope="col" className={`${headerCell} text-left`}>Order Placed By</th>
                                        <th scope="col" className={`${headerCell} text-left`}>Initiator</th>
                                        <th scope="col" className={`${headerCell} text-center`}>Initiator Number</th>
                                        <th scope="col" className={`${headerCell} text-right`}>Total Amount</th>
                                        <th scope="col" className={`${headerCell} text-center`}>PO Status</th>
                                        <th scope="col" className="rounded-tr-[11px] px-1 py-3.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-200">Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {isLoading && approvedPOs.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} className="py-16 text-center">
                                                <div role="status" className="flex flex-col items-center justify-center gap-3 text-slate-500">
                                                    <span className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-600" aria-hidden="true" />
                                                    <p className="text-xs font-medium">Loading approved purchase orders...</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : loadError ? (
                                        <tr>
                                            <td colSpan={10} className="px-6 py-12 text-center">
                                                <div role="alert" className="flex flex-col items-center justify-center">
                                                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                                                        <i className="fa-solid fa-circle-exclamation text-lg" aria-hidden="true" />
                                                    </div>
                                                    <p className="mt-3 text-sm font-bold text-slate-700">Unable to load purchase orders</p>
                                                    <p className="mt-1 text-xs text-slate-500">{loadError}</p>
                                                    <button type="button" onClick={loadApprovedPO} className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                                                        Try Again
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredPOs.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} className="px-6 py-12 text-center">
                                                <div className="flex flex-col items-center justify-center">
                                                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                                        <i className="fa-solid fa-folder-open text-lg" aria-hidden="true" />
                                                    </div>
                                                    <p className="mt-3 text-sm font-bold text-slate-700">
                                                        {hasFilters ? "No matching purchase orders" : "No approved purchase orders"}
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        {hasFilters ? "Try a different search or filter." : "Approved purchase orders will appear here when available."}
                                                    </p>
                                                    {hasFilters && (
                                                        <button type="button" onClick={clearFilters} className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200">
                                                            Clear filters
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredPOs.map((po) => (
                                            <tr key={po.po_id} className="bg-white transition-colors duration-150 hover:bg-slate-50 [&>td]:border-b [&>td]:border-slate-100 last:[&>td]:border-b-0">
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-bold text-slate-900" title={displayValue(po.po_number)}>{displayValue(po.po_number)}</p>
                                                </td>
                                                <td className={`${bodyCell} text-center`}>
                                                    <p className="text-slate-600">{formatPODate(po.order_date)}</p>
                                                </td>
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-semibold text-slate-800">{displayValue(po.projectName)}</p>
                                                </td>
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-semibold text-slate-800">{displayValue(po.vendorName)}</p>
                                                </td>
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-medium">{displayValue(po.order_placed_by)}</p>
                                                </td>
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-medium">{displayValue(po.initiator)}</p>
                                                </td>
                                                <td className={`${bodyCell} text-center`}>
                                                    <p className="wrap-break-word text-slate-600">{displayValue(po.initiator_number)}</p>
                                                </td>
                                                <td className={`${bodyCell} text-right`}>
                                                    <p className="wrap-break-word font-bold tabular-nums text-slate-900">{formatAmount(po.grand_total)}</p>
                                                </td>
                                                <td className={`${bodyCell} text-center`}>
                                                    <StatusBadge status={po.po_status} />
                                                </td>
                                                <td className="px-1 py-3.5 text-center align-middle">
                                                    <div className="flex items-center justify-center">
                                                        <Button
                                                            type="button"
                                                            title={`View ${po.po_number || "purchase order"}`}
                                                            icon={<i className="fa-solid fa-eye text-xs" aria-hidden="true" />}
                                                            onClick={() => openPOViewModel(po)}
                                                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 [&>span:empty]:hidden"
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-5">
                        <p aria-live="polite">
                            {isLoading ? "Refreshing purchase orders..." : loadError ? "Unable to load purchase orders" : (
                                <>Showing <span className="font-semibold text-slate-700">{filteredPOs.length}</span>{hasFilters ? ` of ${approvedPOs.length}` : ""} purchase {filteredPOs.length === 1 ? "order" : "orders"}</>
                            )}
                        </p>
                    </footer>
                </section>
            </div>

            {/* Existing approved PO view workflow */}
            {isOpenPOForm && selectedPO && (
                <PurchaseOrderForm
                    mode="view"
                    selectedRequest={selectedPO}
                    poData={selectedPO}
                    onClose={closePOViewModel}
                    onStatusUpdate={loadApprovedPO}
                />
            )}
        </div>
    );
};

export default ApprovedPurchaseOrders;
