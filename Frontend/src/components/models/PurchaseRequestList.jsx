import { useState, useEffect, useMemo, useCallback } from "react";
import { fetchPurchaseRequests } from "../../api/purchaseRequestApi";
import Button from "../common/Button";
import PurchaseRequestView from "./PurchaseRequestView";

const STATUS_STYLES = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  reject: "bg-rose-50 text-rose-700 ring-rose-100",
  rejected: "bg-rose-50 text-rose-700 ring-rose-100",
  hold: "bg-amber-50 text-amber-700 ring-amber-100",
  "on hold": "bg-amber-50 text-amber-700 ring-amber-100",
  pending: "bg-sky-50 text-sky-700 ring-sky-100",
  requested: "bg-sky-50 text-sky-700 ring-sky-100",
  "partially approved": "bg-amber-50 text-amber-700 ring-amber-100",
  inactive: "bg-slate-100 text-slate-600 ring-slate-200",
};

const normalize = (value) => String(value ?? "").trim().toLowerCase();
const displayValue = (value) => String(value ?? "").trim() || "—";
const requestNumber = (request) => request.pr_number || (request.request_id == null ? "—" : `PR-${request.request_id}`);

const StatusBadge = ({ status }) => {
  const style = STATUS_STYLES[normalize(status)] || "bg-slate-100 text-slate-600 ring-slate-200";

  return (
    <span className={`inline-flex max-w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-center text-[10px] font-bold ring-1 ${style}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {displayValue(status)}
    </span>
  );
};

const headerCell = "px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-300";
const bodyCell = "px-4 py-3.5 align-middle text-xs text-slate-700";
const actionButton = "flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 [&>span:empty]:hidden";

const PurchaseRequestList = ({ onCreate }) => {
  const [purchaseRequest, setPurchaseRequest] = useState([]);
  const [isViewModelOpen, setIsViewModelOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [searchRequest, setSearchRequest] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const getPurchaseRequests = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");

    try {
      const data = await fetchPurchaseRequests();
      if (!Array.isArray(data)) {
        throw new Error("Unexpected purchase request response");
      }

      setPurchaseRequest(data);
    } catch (error) {
      console.error("Failed to load purchase requests:", error);
      setLoadError(error.response?.data?.message || "Unable to load purchase requests. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    getPurchaseRequests();
  }, [getPurchaseRequests]);

  const openView = (req) => {
    setSelectedRequest(req);
    setIsViewModelOpen(true);
  };

  const closeView = () => {
    setIsViewModelOpen(false);
    setSelectedRequest(null);
  };

  // Filter only values already returned by the existing API.
  const statusOptions = useMemo(() => {
    const unique = new Map();

    purchaseRequest.forEach((request) => {
      const label = String(request.requestStatus ?? "").trim();
      if (label && !unique.has(normalize(label))) {
        unique.set(normalize(label), label);
      }
    });

    return Array.from(unique, ([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [purchaseRequest]);

  const filteredRequests = useMemo(() => {
    const query = normalize(searchRequest);

    return purchaseRequest.filter((req) => {
      const matchesSearch = !query || [
        requestNumber(req),
        req.request_id,
        req.projectName,
        req.contactPerson,
        req.contactInfo,
        req.requestStatus,
      ].some((value) => normalize(value).includes(query));

      const matchesStatus = !statusFilter || normalize(req.requestStatus) === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [purchaseRequest, searchRequest, statusFilter]);

  // Keep the selected status available if it disappears after a refresh.
  const selectedStatusExists = statusOptions.some((option) => option.value === statusFilter);
  const hasFilters = Boolean(searchRequest.trim() || statusFilter);
  const resetFilters = () => {
    setSearchRequest("");
    setStatusFilter("");
  };

  return (
    <div className="main-screen h-full overflow-hidden bg-slate-100">
      <div className="mx-3 my-2 flex h-[calc(100%-1.5rem)] min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {/* Page header */}
        <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
                <i className="fa-solid fa-clipboard-list text-base" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-slate-900">
                    Purchase Requests
                  </h1>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-700">
                    {purchaseRequest.length} {purchaseRequest.length === 1 ? "Request" : "Requests"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Track material requests, project details and request status
                </p>
              </div>
            </div>

            {/* Creation availability continues to be controlled by the parent. */}
            {onCreate && (
              <Button
                type="button"
                lable="+ New Request"
                onClick={onCreate}
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
              />
            )}
          </div>

          {/* Search and filters */}
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-45 flex-1">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={searchRequest}
                onChange={(e) => setSearchRequest(e.target.value)}
                aria-label="Search purchase requests"
                placeholder="Search PR no., project, initiator or contact..."
                className="block w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-50"
              />
            </div>

            <div className="relative min-w-35">
              <i className="fa-solid fa-filter pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" aria-hidden="true" />
              <select
                aria-label="Filter by request status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-8 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-50"
              >
                <option value="">All Statuses</option>
                {statusFilter && !selectedStatusExists && <option value={statusFilter}>{statusFilter}</option>}
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <i className="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" aria-hidden="true" />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl px-3 py-2.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
              >
                Clear Filters
              </button>
            )}

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] text-slate-500" aria-live="polite">
              <i className="fa-solid fa-list text-slate-400" aria-hidden="true" />
              <span>Showing <strong className="text-slate-700">{filteredRequests.length}</strong></span>
            </div>
          </div>
        </header>

        {/* Independent scrolling area with sticky table header */}
        <div className="min-h-0 flex-1 overflow-auto overscroll-contain bg-slate-50/70 px-3 pb-3">
          <div className="min-w-225 rounded-b-2xl border-x border-b border-slate-200 bg-white shadow-sm">
            <table className="w-full table-fixed border-separate border-spacing-0 text-xs">
              <colgroup>
                <col className="w-[25%]" />
                <col className="w-[23%]" />
                <col className="w-[16%]" />
                <col className="w-[17%]" />
                <col className="w-[11%]" />
                <col className="w-[8%]" />
              </colgroup>
              <thead className="sticky top-0 z-20 bg-slate-900">
                <tr>
                  <th scope="col" className={`${headerCell} text-left`}>PR No.</th>
                  <th scope="col" className={`${headerCell} text-left`}>Project</th>
                  <th scope="col" className={`${headerCell} text-left`}>Initiator</th>
                  <th scope="col" className={`${headerCell} text-left`}>Contact Info</th>
                  <th scope="col" className={`${headerCell} text-center`}>Status</th>
                  <th scope="col" className="px-1 py-3 text-center text-[10px] font-bold uppercase tracking-wider text-slate-300">Action</th>
                </tr>
              </thead>

              <tbody>
                {isLoading && purchaseRequest.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-20 text-center">
                      <div role="status" className="flex min-h-48 flex-col items-center justify-center gap-3 text-slate-500">
                        <span className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-600" aria-hidden="true" />
                        <p className="text-xs font-medium">Loading purchase requests...</p>
                      </div>
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div role="alert" className="flex min-h-48 flex-col items-center justify-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                          <i className="fa-solid fa-circle-exclamation text-xl" aria-hidden="true" />
                        </div>
                        <h3 className="mt-4 text-sm font-bold text-slate-700">Could not load requests</h3>
                        <p className="mt-1 max-w-sm text-xs text-slate-500">{loadError}</p>
                        <button type="button" onClick={getPurchaseRequests} className="mt-4 rounded-lg bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                          Try Again
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div className="flex min-h-48 flex-col items-center justify-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                          <i className="fa-solid fa-folder-open text-2xl" aria-hidden="true" />
                        </div>
                        <h3 className="mt-4 text-sm font-bold text-slate-700">
                          {hasFilters ? "No matching requests" : "No purchase requests yet"}
                        </h3>
                        <p className="mt-1 max-w-sm text-xs text-slate-400">
                          {hasFilters ? "Try a different search or clear your filters." : "Purchase requests will appear here once created."}
                        </p>
                        {hasFilters ? (
                          <button type="button" onClick={resetFilters} className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-200">
                            Clear Filters
                          </button>
                        ) : onCreate ? (
                          <Button type="button" lable="+ New Request" onClick={onCreate} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700" />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => (
                    <tr key={req.request_id} className="group bg-white transition-colors duration-150 hover:bg-slate-50 [&>td]:border-b [&>td]:border-slate-100 last:[&>td]:border-b-0">
                      <td className={bodyCell}>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <i className="fa-solid fa-file-lines text-sm" aria-hidden="true" />
                          </div>
                          <p className="wrap-break-word text-xs font-bold text-slate-800" title={requestNumber(req)}>{requestNumber(req)}</p>
                        </div>
                      </td>
                      <td className={bodyCell}>
                        <p className="wrap-break-word text-xs font-semibold leading-relaxed text-slate-800">{displayValue(req.projectName)}</p>
                      </td>
                      <td className={bodyCell}>
                        <p className="wrap-break-word text-xs font-medium text-slate-700">{displayValue(req.contactPerson)}</p>
                      </td>
                      <td className={bodyCell}>
                        <p className="wrap-break-word text-xs text-slate-600">{displayValue(req.contactInfo)}</p>
                      </td>
                      <td className={`${bodyCell} text-center`}>
                        <StatusBadge status={req.requestStatus} />
                      </td>
                      <td className="px-1 py-3.5 text-center align-middle">
                        <div className="flex items-center justify-center">
                          <Button
                            type="button"
                            title={`View ${requestNumber(req)}`}
                            onClick={() => openView(req)}
                            className={actionButton}
                            icon={<i className="fa-solid fa-eye text-[11px]" aria-hidden="true" />}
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

        {/* Results footer */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 text-[10px] text-slate-500" role="status">
            <span className={`h-1.5 w-1.5 rounded-full ${loadError ? "bg-rose-500" : isLoading ? "bg-amber-500" : "bg-emerald-500"}`} />
            {isLoading ? "Refreshing requests..." : loadError ? "Unable to load requests" : "Purchase Request Management"}
          </div>
          <p className="text-[10px] text-slate-500">
            Showing {filteredRequests.length} of {purchaseRequest.length} {purchaseRequest.length === 1 ? "request" : "requests"}
          </p>
        </footer>

        {isViewModelOpen && selectedRequest && (
          <PurchaseRequestView
            req={selectedRequest}
            onClose={closeView}
            refreshRequest={getPurchaseRequests}
          />
        )}
      </div>
    </div>
  );
};

export default PurchaseRequestList;