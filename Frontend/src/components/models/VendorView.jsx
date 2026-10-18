import React, { useState, useEffect } from "react";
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
        icon: "fa-building",
        grid: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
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
        icon: "fa-file-invoice",
        grid: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
        fields: [
            { name: "pan", label: "PAN Number", placeholder: "Enter PAN number" },
            { name: "gst", label: "GST Number", placeholder: "Enter GST number" },
            { name: "msme", label: "MSME Number", placeholder: "Enter MSME number" },
            { name: "status", label: "Status", placeholder: "Select status", options: STATUS_OPTIONS },
        ],
    },
    {
        title: "Banking Details",
        icon: "fa-building-columns",
        grid: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
        fields: [
            { name: "accountHolderName", label: "Account Holder Name", placeholder: "Enter account holder name" },
            { name: "accountNumber", label: "Account Number", placeholder: "Enter account number" },
            { name: "ifsc", label: "IFSC Code", placeholder: "Enter IFSC code" },
            { name: "bankName", label: "Bank Name", placeholder: "Enter bank name" },
        ],
    },
    {
        title: "Location",
        icon: "fa-location-dot",
        grid: "grid-cols-1",
        fields: [
            { name: "location", label: "Location / Address", placeholder: "Enter vendor location or address", multiline: true },
        ],
    },
];

const FIELDS = SECTIONS.flatMap((section) => section.fields);

const inputStyle =
    "block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const secondaryButton =
    "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100";
const primaryButton =
    "inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700";

const statusStyles = {
    Active: "border-emerald-200 bg-emerald-50 text-emerald-700",
    Inactive: "border-slate-200 bg-slate-100 text-slate-600",
    "Order Not Premitted": "border-amber-200 bg-amber-50 text-amber-700",
    "Black Listed": "border-rose-200 bg-rose-50 text-rose-700",
};

const StatusBadge = ({ value }) => (
    <span className={`inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusStyles[value] || "border-slate-200 bg-slate-100 text-slate-600"}`}>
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
        <div className="min-w-0">
            <label htmlFor={editing ? id : undefined} className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                {field.label}
                {editing && field.required && <span className="ml-1 text-red-500">*</span>}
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
                <div className="flex min-h-9 items-center"><StatusBadge value={value} /></div>
            ) : (
                        <div className="min-h-9 whitespace-pre-wrap wrap-break-word rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium leading-relaxed text-slate-800">
                    {value === null || value === undefined || String(value).trim() === "" ? (
                        <span className="font-normal text-slate-400">—</span>
                    ) : value}
                </div>
            )}
        </div>
    );
};

const VendorSections = ({ formData, onChange, editing, disabled, prefix }) => (
    <div className="space-y-3">
        {SECTIONS.map((section) => (
            <section key={section.title} className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm sm:px-5">
                <div className="mb-3 flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <i className={`fa-solid ${section.icon} text-[11px]`} aria-hidden="true" />
                    </span>
                    <h3 className="text-xs font-semibold text-slate-800">{section.title}</h3>
                </div>
                <div className={`grid gap-x-4 gap-y-3 ${section.grid}`}>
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
    </div>
);

const ModalHeader = ({ title, subtitle, icon, onClose, disabled, titleId, status }) => (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <i className={`fa-solid ${icon} text-lg`} aria-hidden="true" />
            </div>
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 id={titleId} className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">{title}</h2>
                    {status && <StatusBadge value={status} />}
                </div>
                <p className="mt-0.5 wrap-break-word text-xs text-slate-500">{subtitle}</p>
            </div>
        </div>
        <button
            type="button"
            aria-label="Close vendor dialog"
            title="Close"
            onClick={onClose}
            disabled={disabled}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50"
        >
            <i className="fa-solid fa-xmark text-base" aria-hidden="true" />
        </button>
    </header>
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
        e.preventDefault();
        if (!editing || isSaving) return;

        const missing = FIELDS.find((field) => field.required && !String(formData[field.name] ?? "").trim());
        if (missing) {
            setError(`Please enter ${missing.label}.`);
            return;
        }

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
            setIsSaving(false);
        }
    };

    if (!vendor) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-6">
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="vendor-view-title"
                onSubmit={handleUpdate}
                className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5"
            >
                <ModalHeader
                    title={editing ? "Edit Vendor" : "Vendor Details"}
                    subtitle={vendor.vendorName || "View vendor information"}
                    icon={editing ? "fa-pen-to-square" : "fa-building"}
                    titleId="vendor-view-title"
                    onClose={onClose}
                    disabled={isSaving}
                    status={!editing ? formData.status : undefined}
                />
                <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 px-3 py-4 sm:px-6">
                    <ErrorMessage message={error} />
                    <VendorSections formData={formData} onChange={handleChange} editing={editing} disabled={isSaving} prefix="vendor-view" />
                </div>
                <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
                    {editing && <p className="text-[11px] text-slate-500"><span className="font-bold text-red-500">*</span> Required fields</p>}
                    <div className="ml-auto flex items-center gap-2">
                        <Button
                            type="button"
                            lable={editing ? "Cancel" : "Close"}
                            onClick={editing ? cancelEditing : onClose}
                            disabled={isSaving}
                            className={secondaryButton}
                        />
                        {editing ? (
                            <Button
                                type="submit"
                                lable="Save Changes"
                                icon={<i className="fa-solid fa-check text-[11px]" aria-hidden="true" />}
                                loading={isSaving}
                                loadingText="Saving..."
                                disabled={isSaving}
                                className={primaryButton}
                            />
                        ) : canEdit ? (
                            <Button
                                type="button"
                                lable="Edit Vendor"
                                icon={<i className="fa-solid fa-pen-to-square text-[11px]" aria-hidden="true" />}
                                onClick={() => setIsEditing(true)}
                                className={primaryButton}
                            />
                        ) : null}
                    </div>
                </footer>
            </form>
        </div>
    );
};

export default VendorView;
