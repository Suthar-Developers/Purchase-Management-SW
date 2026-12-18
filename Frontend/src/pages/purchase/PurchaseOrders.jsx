import { useState, useEffect, useMemo, useCallback } from "react";
import dayjs from "dayjs";
import { fetchApprovedPR } from "../../api/purchaseOrderApi";
import PurchaseOrderForm from "../../components/models/PurchaseOrderForm";
import PurchaseRequestView from "../../components/models/PurchaseRequestView";
import Button from "../../components/common/Button";

const displayValue = (value) => String(value ?? "").trim() || "—";
const normalize = (value) => String(value ?? "").trim().toLowerCase();

const formatPRDate = (value) => {
    if (!value) return "—";
    const date = dayjs(value);
    return date.isValid() ? date.format("DD MMM YYYY, hh:mm A") : "—";
};

const matchesPRDate = (value, filter) => {
    if (filter === "all") return true;
    if (!value) return false;

    const date = dayjs(value);
    if (!date.isValid()) return false;

    const today = dayjs().startOf("day");
    const endOfToday = today.endOf("day");

    if (filter === "today") {
        return date.isSame(today, "day");
    }
    if (filter === "last7") {
        return !date.isBefore(today.subtract(6, "day")) && !date.isAfter(endOfToday);
    }
    if (filter === "last30") {
        return !date.isBefore(today.subtract(29, "day")) && !date.isAfter(endOfToday);
    }
    if (filter === "month") {
        return date.isSame(today, "month");
    }
    return true;
};

const StatusBadge = ({ status }) => {
    const colors = {
        approved: "bg-emerald-50 text-emerald-700 ring-emerald-100",
        "partially approved": "bg-amber-50 text-amber-700 ring-amber-100",
        rejected: "bg-rose-50 text-rose-700 ring-rose-100",
        pending: "bg-sky-50 text-sky-700 ring-sky-100",
        requested: "bg-sky-50 text-sky-700 ring-sky-100",
        hold: "bg-amber-50 text-amber-700 ring-amber-100",
    };

    return (
        <span className={`inline-flex max-w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-center text-[10px] font-bold ring-1 ${colors[normalize(status)] || "bg-slate-100 text-slate-600 ring-slate-200"}`}>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
            {displayValue(status)}
        </span>
    );
};

const headerCell = "px-4 py-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-200";
const bodyCell = "px-4 py-4 align-middle text-xs text-slate-700";

const PurchaseOrders = () => {
    const [approvedPRs, setApprovedPRs] = useState([]);
    const [selectedPR, setSelectedPR] = useState(null);
    const [isOpenManualPOForm, setIsOpenManualPOForm] = useState(false);
    const [isPRViewModelOpen, setIsPRViewModelOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [dateFilter, setDateFilter] = useState("all");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const loadApprovedPR = useCallback(async () => {
        setIsLoading(true);
        setLoadError("");

        try {
            const res = await fetchApprovedPR();
            const data = res?.data ?? res;
            if (!Array.isArray(data)) {
                throw new Error("Invalid approved purchase request response");
            }

            setApprovedPRs(data);
        } catch (error) {
            console.error("Error fetching approved PRs:", error);
            setLoadError(error.response?.data?.message || "Unable to load approved purchase requests.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadApprovedPR();
    }, [loadApprovedPR]);

    const filteredPRs = useMemo(() => {
        const query = normalize(search);
        return approvedPRs.filter((pr) => {
            const matchesSearch = !query || [
                pr.pr_number,
                pr.request_id,
                pr.projectName,
                pr.contactPerson,
                pr.contactInfo,
                pr.requestStatus,
            ].some((value) => normalize(value).includes(query));

            return matchesSearch && matchesPRDate(pr.created_pr_at, dateFilter);
        });
    }, [approvedPRs, search, dateFilter]);

    const hasFilters = Boolean(search.trim() || dateFilter !== "all");

    const clearFilters = () => {
        setSearch("");
        setDateFilter("all");
    };

    const openPOForm = (pr = null) => {
        setSelectedPR(pr);
        setIsPRViewModelOpen(false);
        setIsOpenManualPOForm(true);
    };

    const closePOForm = () => {
        setIsOpenManualPOForm(false);
        setSelectedPR(null);
        loadApprovedPR();
    };

    const openPRViewModel = (pr) => {
        setSelectedPR(pr);
        setIsPRViewModelOpen(true);
    };

    const closePRViewModel = () => {
        setIsPRViewModelOpen(false);
        setSelectedPR(null);
    };

    return (
        <div className="main-screen flex h-full min-h-0 flex-col overflow-hidden bg-slate-100">
            <div className="flex min-h-0 flex-1 flex-col gap-5 px-3 py-4 sm:px-5 lg:px-6">
                {/* Page heading */}
                <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div className="min-w-0">
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                            Create Purchase Order
                        </h1>
                        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                            Approved requests ready for purchase order creation
                        </p>
                    </div>

                    <Button
                        type="button"
                        lable="Create PO Manually"
                        preIcon={<i className="fa-solid fa-plus text-xs" aria-hidden="true" />}
                        onClick={() => openPOForm()}
                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:px-5"
                    />
                </header>

                {/* Approved PR work area */}
                <section className="flex min-h-0 w-full flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {/* Table toolbar */}
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                                Approved Purchase Requests
                            </h2>
                            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700" aria-label={`${approvedPRs.length} approved purchase requests`}>
                                {approvedPRs.length}
                            </span>
                        </div>

                        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
                            <div className="relative w-full min-w-50 sm:w-72">
                                <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden="true" />
                                <input
                                    type="search"
                                    aria-label="Search approved purchase requests"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search PR no., project, contact..."
                                    className="block w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                                />
                            </div>

                            <div className="relative min-w-35">
                                <i className="fa-regular fa-calendar pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500" aria-hidden="true" />
                                <select
                                    value={dateFilter}
                                    onChange={(e) => setDateFilter(e.target.value)}
                                    aria-label="Filter by PR date"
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
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                                >
                                    Clear filters
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Responsive table; header stays visible while scrolling */}
                    <div className="min-h-0 overflow-auto overscroll-contain px-4 sm:px-5">
                        <div className="min-w-260 rounded-xl border border-slate-200">
                            <table className="w-full table-fixed border-separate border-spacing-0 text-xs">
                                <colgroup>
                                    <col className="w-[15%]" />
                                    <col className="w-[18%]" />
                                    <col className="w-[13%]" />
                                    <col className="w-[14%]" />
                                    <col className="w-[15%]" />
                                    <col className="w-[10%]" />
                                    <col className="w-[15%]" />
                                </colgroup>
                                <thead className="sticky top-0 z-20 bg-slate-900">
                                    <tr>
                                        <th scope="col" className={`${headerCell} rounded-tl-[11px] text-left`}>PR No.</th>
                                        <th scope="col" className={`${headerCell} text-center`}>PR Date</th>
                                        <th scope="col" className={`${headerCell} text-left`}>Project</th>
                                        <th scope="col" className={`${headerCell} text-left`}>Contact Person</th>
                                        <th scope="col" className={`${headerCell} text-left`}>Contact Info</th>
                                        <th scope="col" className={`${headerCell} text-center`}>PR Status</th>
                                        <th scope="col" className={`${headerCell} rounded-tr-[11px] text-center`}>Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {isLoading && approvedPRs.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="py-16 text-center">
                                                <div role="status" className="flex flex-col items-center justify-center gap-3 text-slate-500">
                                                    <span className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-600" aria-hidden="true" />
                                                    <p className="text-xs font-medium">Loading approved requests...</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : loadError ? (
                                        <tr>
                                            <td colSpan={7} className="px-6 py-12 text-center">
                                                <div role="alert" className="flex flex-col items-center justify-center">
                                                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                                                        <i className="fa-solid fa-circle-exclamation text-lg" aria-hidden="true" />
                                                    </div>
                                                    <p className="mt-3 text-sm font-bold text-slate-700">Unable to load approved requests</p>
                                                    <p className="mt-1 text-xs text-slate-500">{loadError}</p>
                                                    <button type="button" onClick={loadApprovedPR} className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                                                        Try Again
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredPRs.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-6 py-12 text-center">
                                                <div className="flex flex-col items-center justify-center">
                                                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                                        <i className="fa-solid fa-folder-open text-lg" aria-hidden="true" />
                                                    </div>
                                                    <p className="mt-3 text-sm font-bold text-slate-700">
                                                        {hasFilters ? "No matching requests" : "No approved purchase requests"}
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        {hasFilters ? "Try another search or date range." : "Approved requests will appear here when available."}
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
                                        filteredPRs.map((pr) => (
                                            <tr key={pr.request_id} className="bg-white transition-colors duration-150 hover:bg-slate-50 [&>td]:border-b [&>td]:border-slate-100 last:[&>td]:border-b-0">
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-semibold text-slate-900" title={displayValue(pr.pr_number)}>
                                                        {displayValue(pr.pr_number)}
                                                    </p>
                                                </td>
                                                <td className={`${bodyCell} text-center`}>
                                                    <p className="text-slate-600">{formatPRDate(pr.created_pr_at)}</p>
                                                </td>
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-semibold text-slate-800">{displayValue(pr.projectName)}</p>
                                                </td>
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word font-medium">{displayValue(pr.contactPerson)}</p>
                                                </td>
                                                <td className={bodyCell}>
                                                    <p className="wrap-break-word text-slate-600">{displayValue(pr.contactInfo)}</p>
                                                </td>
                                                <td className={`${bodyCell} text-center`}>
                                                    <StatusBadge status={pr.requestStatus} />
                                                </td>
                                                <td className="px-2 py-4 text-center align-middle">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <Button
                                                            type="button"
                                                            lable="Create PO"
                                                            onClick={() => openPOForm(pr)}
                                                            className="min-h-8 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100"
                                                        />
                                                        <Button
                                                            type="button"
                                                            title={`View ${pr.pr_number || "purchase request"}`}
                                                            onClick={() => openPRViewModel(pr)}
                                                            icon={<i className="fa-solid fa-eye text-xs" aria-hidden="true" />}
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

                    <footer className="flex shrink-0 items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:px-5">
                        <p aria-live="polite">
                            {isLoading ? "Refreshing approved requests..." : loadError ? "Unable to load requests" : (
                                <>Showing <span className="font-semibold text-slate-700">{filteredPRs.length}</span>{hasFilters ? ` of ${approvedPRs.length}` : ""} approved {filteredPRs.length === 1 ? "request" : "requests"}</>
                            )}
                        </p>
                    </footer>
                </section>
            </div>

            {isOpenManualPOForm && (
                <PurchaseOrderForm selectedRequest={selectedPR} onClose={closePOForm} />
            )}

            {isPRViewModelOpen && selectedPR && (
                <PurchaseRequestView req={selectedPR} onClose={closePRViewModel} />
            )}
        </div>
    );
};

export default PurchaseOrders;
