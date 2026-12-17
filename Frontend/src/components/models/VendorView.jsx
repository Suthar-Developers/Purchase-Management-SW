import React, { useState, useEffect, useRef } from "react";
import Button from "../common/Button";
import { updateVendor } from "../../api/vendorApi";

const STATUS_OPTIONS = [
    { value: "Active", label: "Active" },
    { value: "Inactive", label: "Inactive" },
    { value: "Order Not Premitted", label: "Order Not Permitted" },
    { value: "Black Listed", label: "Blacklisted" },
];

const SECTIONS = [
    {
        title: "Vendor Information",
        number: "01",
        subtitle: "Basic vendor and contact information",
        grid: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
        fields: [
            { name: "vendorName", label: "Vendor Name", placeholder: "Enter vendor name", required: true },
            { name: "vendorContactNumber", label: "Contact Number", placeholder: "Enter contact number", type: "tel", required: true },
            { name: "vendorEmail", label: "Email Address", placeholder: "Enter email address", type: "email" },
            { name: "vendorType", label: "Vendor Type", placeholder: "Enter vendor type" },
            { name: "vendorTag", label: "Vendor Tag", placeholder: "Enter vendor tag" },
            { name: "vendorPortal", label: "Vendor Portal", placeholder: "Enter portal or website" },
        ],
    },
    {
        title: "Statutory & Registration Details",
        number: "02",
        subtitle: "Tax registration and vendor status",
        grid: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
        fields: [
            { name: "pan", label: "PAN Number", placeholder: "Enter PAN number" },
            { name: "gst", label: "GST Number", placeholder: "Enter GST number" },
            { name: "msme", label: "MSME Number", placeholder: "Enter MSME number" },
            { name: "status", label: "Status", placeholder: "Select status", options: STATUS_OPTIONS },
        ],
    },
    {
        title: "Banking Details",
        number: "03",
        subtitle: "Vendor bank account and payment information",
        grid: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
        fields: [
            { name: "accountHolderName", label: "Account Holder Name", placeholder: "Enter account holder name" },
            { name: "accountNumber", label: "Account Number", placeholder: "Enter account number" },
            { name: "ifsc", label: "IFSC Code", placeholder: "Enter IFSC code" },
            { name: "bankName", label: "Bank Name", placeholder: "Enter bank name" },
        ],
    },
    {
        title: "Location",
        number: "04",
        subtitle: "Vendor location and address",
        grid: "grid-cols-1",
        fields: [
            { name: "location", label: "Location / Address", placeholder: "Enter vendor location or address", multiline: true },
        ],
    },
];

const FIELDS = SECTIONS.flatMap((section) => section.fields);

const inputStyle =
    "block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition-colors duration-150 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const closeButton =
    "rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50";
const secondaryButton =
    "rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200";
const primaryButton =
    "rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60";

const statusStyles = {
    Active: "border-emerald-200 bg-emerald-50 text-emerald-700",
    Inactive: "border-slate-200 bg-slate-100 text-slate-600",
    "Order Not Premitted": "border-amber-200 bg-amber-50 text-amber-700",
    "Black Listed": "border-rose-200 bg-rose-50 text-rose-700",
};

const StatusBadge = ({ value }) => (
    <span className={`inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusStyles[value] || "border-slate-200 bg-slate-100 text-slate-600"}`}>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
        {STATUS_OPTIONS.find((option) => option.value === value)?.label || value || "—"}
    </span>
);

const Field = ({ field, value, onChange, editing, disabled, prefix }) => {
    const id = `${prefix}-${field.name}`;
    const props = {
        id,
        name: field.name,
        value: value ?? "",
        onChange,
        required: Boolean(field.required),
        disabled,
        className: inputStyle,
    };

    return (
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
            <label htmlFor={editing ? id : undefined} className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {field.label}
                {editing && field.required && <span className="ml-1 text-xs font-bold text-red-500">*</span>}
            </label>
            {editing ? (
                field.options ? (
                    <select {...props}>
                        <option value="">Select status</option>
                        {value && !field.options.some((option) => option.value === value) && (
                            <option value={value}>{value}</option>
                        )}
                        {field.options.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                    </select>
                ) : field.multiline ? (
                    <textarea {...props} rows={2} placeholder={field.placeholder} className={`${inputStyle} resize-y`} />
                ) : (
                    <input {...props} type={field.type || "text"} placeholder={field.placeholder} />
                )
            ) : field.name === "status" ? (
                <div className="flex min-h-7 items-center"><StatusBadge value={value} /></div>
            ) : (
                <div className="min-h-7 whitespace-pre-wrap wrap-break-word text-sm font-semibold text-slate-800">
                    {value === null || value === undefined || String(value).trim() === "" ? (
                        <span className="font-normal text-slate-400">—</span>
                    ) : value}
                </div>
            )}
        </div>
    );
};

const SectionHeader = ({ number, title, subtitle }) => (
    <div className="mb-4 flex items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
            {number}
        </div>
        <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p>
        </div>
    </div>
);

const VendorSections = ({ formData, onChange, editing, disabled, prefix }) => (
    <>
        {SECTIONS.map((section) => (
            <section key={section.title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <SectionHeader number={section.number} title={section.title} subtitle={section.subtitle} />
                <div className={`grid gap-3 ${section.grid}`}>
                    {section.fields.map((field) => (
                        <Field
                            key={field.name}
                            field={field}
                            value={formData[field.name]}
                            onChange={onChange}
                            editing={editing}
                            disabled={disabled}
                            prefix={prefix}
                        />
                    ))}
                </div>
            </section>
        ))}
    </>
);

const ErrorMessage = ({ message }) => message ? (
    <div role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
        {message}
    </div>
) : null;

const VendorView = ({ vendor, onClose, refreshVendors, startEditing, canEdit = true }) => {
    const [isEditing, setIsEditing] = useState(Boolean(startEditing && canEdit));
    const [formData, setFormData] = useState(vendor ? { ...vendor } : {});
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");
    const fieldsRef = useRef(null);
    const savingRef = useRef(false);

    useEffect(() => {
        if (vendor) {
            setFormData({ ...vendor });
            setIsEditing(Boolean(startEditing && canEdit));
            setError("");
        }
    }, [vendor, startEditing, canEdit]);

    const editing = isEditing && canEdit;

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        setError("");
    };

    const cancelEditing = () => {
        setFormData({ ...vendor });
        setIsEditing(false);
        setError("");
    };

    const handleUpdate = async (e) => {
        e?.preventDefault?.();
        if (!editing || isSaving || savingRef.current) return;

        const missing = FIELDS.find((field) => field.required && !String(formData[field.name] ?? "").trim());
        if (missing) {
            setError(`Please enter ${missing.label}.`);
            return;
        }

        // Preserve the browser's input validation without using a form wrapper.
        const controls = fieldsRef.current?.querySelectorAll("input, select, textarea") || [];
        for (const control of controls) {
            if (!control.reportValidity()) return;
        }

        savingRef.current = true;
        setIsSaving(true);
        setError("");
        try {
            const res = await updateVendor(formData.vendor_id, formData);
            alert(res?.message || "Vendor updated successfully");
            await refreshVendors();
            setIsEditing(false);
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to update vendor. Please try again.");
        } finally {
            savingRef.current = false;
            setIsSaving(false);
        }
    };

    if (!vendor) return null;

    // Only an explicit Save Changes click can call handleUpdate.
    // No form/onSubmit or submit buttons: entering edit mode cannot submit.
    const startEdit = (e) => {
        e?.preventDefault?.();
        if (!canEdit || isSaving) return;
        setError("");
        setIsEditing(true);
    };

    const close = (e) => {
        e?.preventDefault?.();
        if (!isSaving) onClose();
    };

    const actions = (position) => (
        <div className="flex flex-wrap items-center gap-2">
            <Button
                type="button"
                lable="Close"
                onClick={close}
                disabled={isSaving}
                className={position === "header" ? closeButton : secondaryButton}
            />
            {editing ? (
                <>
                    {position === "header" && (
                        <Button
                            key="cancel-vendor-edit"
                            type="button"
                            lable="Cancel"
                            onClick={(e) => {
                                e?.preventDefault?.();
                                if (!isSaving) cancelEditing();
                            }}
                            disabled={isSaving}
                            className={secondaryButton}
                        />
                    )}
                    <Button
                        key={`save-vendor-${position}`}
                        type="button"
                        lable={isSaving ? "Saving..." : "Save Changes"}
                        onClick={handleUpdate}
                        disabled={isSaving}
                        className={primaryButton}
                    />
                </>
            ) : position === "header" && canEdit ? (
                <Button
                    key="edit-vendor"
                    type="button"
                    lable="Edit Vendor"
                    onClick={startEdit}
                    className={primaryButton}
                />
            ) : null}
        </div>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:px-4 sm:py-6">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="vendor-view-title"
                className="flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
                {/* Header — same layout as ProjectView */}
                <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-4 sm:px-6 sm:py-5">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white shadow-lg shadow-indigo-200">
                                {String(formData.vendorName || "V").trim().charAt(0).toUpperCase() || "V"}
                            </div>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 id="vendor-view-title" className="wrap-break-word text-lg font-bold text-slate-900">
                                        {formData.vendorName || "Vendor Details"}
                                    </h2>
                                    {formData.status && <StatusBadge value={formData.status} />}
                                </div>
                                <p className="mt-1 text-xs text-slate-400">
                                    Vendor ID:{" "}
                                    <span className="font-semibold text-slate-600">{formData.vendor_id ?? "—"}</span>
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={close}
                            disabled={isSaving}
                            aria-label="Close vendor details"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-60"
                        >
                            ✕
                        </button>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span className={`h-2 w-2 rounded-full ${editing ? "bg-indigo-500" : "bg-emerald-500"}`} />
                            {editing ? "Editing vendor information" : "Vendor overview"}
                        </div>
                        {actions("header")}
                    </div>
                    {error && <div className="mt-3"><ErrorMessage message={error} /></div>}
                </header>

                {/* Body */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50 px-3 py-4 sm:px-6 sm:py-6">
                    <div className="mx-auto max-w-5xl space-y-6">
                        <div ref={fieldsRef} className="space-y-6">
                            <VendorSections
                                formData={formData}
                                onChange={handleChange}
                                editing={editing}
                                disabled={isSaving}
                                prefix="vendor-view"
                            />
                        </div>

                        {/* Footer — same layout as ProjectView */}
                        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
                            <div>
                                <p className="text-xs font-semibold text-slate-700">
                                    Vendor #{formData.vendor_id ?? "—"}
                                </p>
                                <p className="mt-1 text-[10px] text-slate-400">
                                    {editing ? "Review all vendor information before saving changes." : "Vendor information"}
                                </p>
                            </div>
                            {actions("footer")}
                        </footer>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default VendorView;
