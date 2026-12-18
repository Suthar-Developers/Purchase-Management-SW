import React, { useEffect, useMemo, useRef, useState } from "react";
import { updateMaterialStatus } from "../../api/purchaseRequestApi";
import Button from "../common/Button";
import useAuth from "../../hooks/useAuth";
import { hasPermission } from "../../utils/permissions";

const displayValue = (value) =>
    value == null || String(value).trim() === "" ? "—" : String(value);

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    if (typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return dateStr;
    }

    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return "—";

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const getMaterials = (req) =>
    Array.isArray(req?.materials) ? req.materials.map((material) => ({ ...material })) : [];

const STATUS_STYLES = {
    approved: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    "partially approved": "bg-amber-50 text-amber-700 ring-amber-100",
    pending: "bg-amber-50 text-amber-700 ring-amber-100",
    requested: "bg-indigo-50 text-indigo-700 ring-indigo-100",
    rejected: "bg-rose-50 text-rose-700 ring-rose-100",
    reject: "bg-rose-50 text-rose-700 ring-rose-100",
    hold: "bg-amber-50 text-amber-700 ring-amber-100",
};

const StatusBadge = ({ status }) => {
    const key = String(status ?? "").trim().toLowerCase();
    const style = STATUS_STYLES[key] || "bg-slate-100 text-slate-600 ring-slate-200";

    return (
        <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${style}`}>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
            {displayValue(status)}
        </span>
    );
};

// Mirrors the overall status logic in purchaseRequestController.js.
const getRequestStatus = (materials) => {
    const statuses = materials.map((material) => material.materialStatus);
    if (statuses.length && statuses.every((status) => status === "Approved")) return "Approved";
    if (statuses.some((status) => status === "Approved")) return "Partially Approved";
    if (statuses.length && statuses.every((status) => status === "Rejected")) return "Rejected";
    return "Pending";
};

const InfoRow = ({ label, value, children }) => (
    <div className="grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-start gap-3 border-b border-slate-200 py-3 last:border-b-0">
        <dt className="text-xs font-medium leading-relaxed text-slate-500">{label}</dt>
        <dd className="min-w-0 wrap-break-word text-xs font-semibold leading-relaxed text-slate-800">
            {children ?? displayValue(value)}
        </dd>
    </div>
);

const MaterialField = ({ label, value }) => (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="wrap-break-word text-xs font-semibold leading-relaxed text-slate-800">{displayValue(value)}</p>
    </div>
);

const MaterialCard = ({ material, index, canApprove, disabled, onAction }) => (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <i className="fa-solid fa-cube text-sm" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                    <p className="text-[10px] font-medium text-slate-400">Material {index + 1}</p>
                    <h4 className="wrap-break-word text-sm font-bold text-slate-900">
                        {displayValue(material.material)}
                    </h4>
                </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
                <StatusBadge status={material.materialStatus || "Pending"} />
                {canApprove && (
                    <Button
                        type="button"
                        lable="Action"
                        title="Update material status"
                        icon={<i className="fa-solid fa-chevron-down text-[10px]" aria-hidden="true" />}
                        onClick={() => onAction(material)}
                        disabled={disabled || material.material_id == null}
                        className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50"
                    />
                )}
            </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <MaterialField label="Qty" value={material.qty} />
            <MaterialField label="Unit" value={material.unit} />
            <MaterialField label="Category" value={material.category} />
            <MaterialField label="Deliver Before" value={formatDate(material.deliverBefore)} />
        </div>
    </article>
);

const ACTIONS = [
    {
        label: "Approve",
        status: "Approved",
        icon: "fa-check",
        className: "bg-emerald-600 text-white hover:bg-emerald-700",
    },
    {
        label: "Pending",
        status: "Pending",
        icon: "fa-pause",
        className: "border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
    },
    {
        label: "Reject",
        status: "Rejected",
        icon: "fa-xmark",
        className: "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
    },
];

const PurchaseRequestView = ({ req, onClose, refreshRequest }) => {
    const { user } = useAuth();
    const canApprove = hasPermission(user, "purchase_requests", "approve");

    const [materials, setMaterials] = useState(() => getMaterials(req));
    const [requestStatus, setRequestStatus] = useState(req?.requestStatus || "");
    const [selectedMaterial, setSelectedMaterial] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState(null);
    const savingRef = useRef(false);

    // Also works when the parent switches to another request without remounting.
    useEffect(() => {
        setMaterials(getMaterials(req));
        setRequestStatus(req?.requestStatus || "");
        setSelectedMaterial(null);
        setActionError("");
        setNotice(null);
    }, [req]);

    const statusCounts = useMemo(() => ({
        approved: materials.filter((material) => material.materialStatus === "Approved").length,
        rejected: materials.filter((material) => material.materialStatus === "Rejected").length,
        remaining: materials.filter((material) => !["Approved", "Rejected"].includes(material.materialStatus)).length,
    }), [materials]);

    const openMaterialAction = (material) => {
        if (!canApprove || savingRef.current || material.material_id == null) return;
        setActionError("");
        setSelectedMaterial(material);
    };

    const closeMaterialAction = () => {
        if (savingRef.current) return;
        setSelectedMaterial(null);
        setActionError("");
    };

    const handleClose = () => {
        if (!savingRef.current) onClose?.();
    };

    const handleMaterialAction = async (materialStatus) => {
        if (!canApprove || !selectedMaterial || savingRef.current) return;

        const materialId = selectedMaterial.material_id;
        if (materialId == null) return;

        savingRef.current = true;
        setIsSaving(true);
        setActionError("");
        setNotice(null);

        try {
            // Do not mutate the original request or show an optimistic status
            // before the backend confirms the material update.
            const res = await updateMaterialStatus(materialId, materialStatus);

            const updatedMaterials = materials.map((material) =>
                material.material_id === materialId
                    ? { ...material, materialStatus }
                    : material
            );

            setMaterials(updatedMaterials);
            setRequestStatus(getRequestStatus(updatedMaterials));
            setSelectedMaterial(null);
            setNotice({
                message: res?.message || "Material status updated successfully.",
                type: "success",
            });

            // PurchaseRequestList supplies this callback, but some PO screens
            // do not. A missing callback must not make a successful save fail.
            if (typeof refreshRequest === "function") {
                try {
                    await refreshRequest();
                } catch (refreshError) {
                    console.error("Unable to refresh purchase requests:", refreshError);
                    setNotice({
                        type: "warning",
                        message: "Material updated successfully. Refresh the request list to see the latest status.",
                    });
                }
            }
        } catch (error) {
            console.error("Material status update failed:", error);
            setActionError(error.response?.data?.message || "Failed to update material status. Please try again.");
        } finally {
            savingRef.current = false;
            setIsSaving(false);
        }
    };

    if (!req) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-6">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="purchase-request-view-title"
                className="flex max-h-[92dvh] w-full max-w-6xl min-w-0 flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
                {/* Shared modal header */}
                <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-white px-4 py-4 sm:px-6 sm:py-5">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                            <i className="fa-solid fa-file-lines text-base" aria-hidden="true" />
                        </div>

                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h2 id="purchase-request-view-title" className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                                    Purchase Request Details
                                </h2>
                                <StatusBadge status={requestStatus} />
                            </div>
                            <p className="mt-1 wrap-break-word text-xs text-slate-500">
                                Project: <span className="font-semibold text-slate-700">{displayValue(req.projectName)}</span>
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isSaving}
                        aria-label="Close purchase request details"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50"
                    >
                        <i className="fa-solid fa-xmark text-base" aria-hidden="true" />
                    </button>
                </header>

                {/* Split panel: unified scrolling on small screens; independent on desktops. */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:flex lg:overflow-hidden">
                    <aside className="shrink-0 border-b border-slate-200 bg-slate-50 px-4 py-5 sm:px-6 lg:w-[33%] lg:overflow-y-auto lg:border-b-0 lg:border-r">
                        <div className="mb-3 flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                                <i className="fa-solid fa-file-lines text-xs" aria-hidden="true" />
                            </div>
                            <h3 className="text-sm font-bold text-slate-900">Request Information</h3>
                        </div>

                        <dl>
                            <InfoRow label="PR No." value={req.pr_number} />
                            <InfoRow label="MR No." value={req.request_id == null ? "—" : `MR-${req.request_id}`} />
                            <InfoRow label="Project" value={req.projectName} />
                            <InfoRow label="Contact Person" value={req.contactPerson} />
                            <InfoRow label="Contact Info" value={req.contactInfo} />
                            <InfoRow label="Status">
                                <StatusBadge status={requestStatus} />
                            </InfoRow>
                        </dl>
                    </aside>

                    <section className="min-w-0 bg-white lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
                        {/* Materials header stays visible while reviewing a long list. */}
                        <div className="shrink-0 border-b border-slate-100 px-4 py-4 sm:px-6">
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2.5">
                                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                                        <i className="fa-solid fa-layer-group text-xs" aria-hidden="true" />
                                    </div>
                                    <h3 className="text-sm font-bold text-slate-900">Materials</h3>
                                    <span className="rounded-lg bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-700">
                                        {materials.length}
                                    </span>
                                </div>

                                {materials.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium">
                                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">{statusCounts.approved} approved</span>
                                        <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">{statusCounts.remaining} awaiting approval</span>
                                        <span className="rounded-full bg-rose-50 px-2 py-1 text-rose-700">{statusCounts.rejected} rejected</span>
                                    </div>
                                )}
                            </div>

                            {notice && (
                                <div
                                    role="status"
                                    className={`mt-3 rounded-lg border px-3 py-2 text-xs ${notice.type === "warning" ? "border-amber-200 bg-amber-50 text-amber-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}
                                >
                                    {notice.message}
                                </div>
                            )}
                        </div>

                        <div className="space-y-3 px-4 py-4 sm:px-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
                            {materials.length === 0 ? (
                                <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                                        <i className="fa-solid fa-box-open text-lg" aria-hidden="true" />
                                    </div>
                                    <h4 className="mt-3 text-sm font-bold text-slate-700">No materials found</h4>
                                    <p className="mt-1 text-xs text-slate-400">This request does not contain any materials.</p>
                                </div>
                            ) : (
                                materials.map((material, index) => (
                                    <MaterialCard
                                        key={material.material_id ?? index}
                                        material={material}
                                        index={index}
                                        canApprove={canApprove}
                                        disabled={isSaving}
                                        onAction={openMaterialAction}
                                    />
                                ))
                            )}
                        </div>
                    </section>
                </div>

                {/* Fixed footer */}
                <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
                    <p className="text-xs text-slate-500">
                        {materials.length} {materials.length === 1 ? "material" : "materials"} in this request
                    </p>
                    <Button
                        type="button"
                        lable="Close"
                        onClick={handleClose}
                        disabled={isSaving}
                        className="ml-auto rounded-xl bg-slate-100 px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    />
                </footer>
            </div>

            {/* Material-specific approval dialog. */}
            {selectedMaterial && canApprove && (
                <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/40 p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="material-action-title"
                        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                            <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                    <i className="fa-solid fa-cube text-sm" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <h3 id="material-action-title" className="text-sm font-bold text-slate-900">Material Action</h3>
                                    <p className="mt-1 wrap-break-word text-xs text-slate-500">{displayValue(selectedMaterial.material)}</p>
                                </div>
                            </div>
                            <button type="button" onClick={closeMaterialAction} disabled={isSaving} aria-label="Close material action" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50">
                                <i className="fa-solid fa-xmark" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="px-5 py-4">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-medium text-slate-500">Current status</p>
                                <StatusBadge status={selectedMaterial.materialStatus || "Pending"} />
                            </div>

                            {actionError && (
                                <div role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{actionError}</div>
                            )}

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                {ACTIONS.map((action) => (
                                    <Button
                                        key={action.status}
                                        type="button"
                                        lable={action.label}
                                        preIcon={<i className={`fa-solid ${action.icon} text-[10px]`} aria-hidden="true" />}
                                        onClick={() => handleMaterialAction(action.status)}
                                        disabled={isSaving}
                                        className={`w-full justify-center rounded-lg px-3 py-2.5 text-xs font-semibold ${action.className}`}
                                    />
                                ))}
                            </div>

                            {isSaving && <p role="status" className="mt-3 text-center text-xs font-medium text-slate-500">Updating material status...</p>}
                        </div>
                        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
                            <Button type="button" lable="Cancel" onClick={closeMaterialAction} disabled={isSaving} className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PurchaseRequestView;
