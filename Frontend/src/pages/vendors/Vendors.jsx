import React, { useEffect, useState } from 'react'
import { fetchVendors } from '../../api/vendorApi'
import Button from '../../components/common/Button'
import VendorCreate from '../../components/models/VendorCreate'
import VendorView from '../../components/models/VendorView'
import { exportPagePdf } from '../../utils/pagePdfExport'
import SearchInput from "../../components/common/SearchInput";
import useAuth from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';

const Vendors = () => {
    const { user } = useAuth()
    const canCreate = hasPermission(user, 'vendors', 'create')
    const canEdit = hasPermission(user, 'vendors', 'edit')
    const [isModelOpen, setIsModelOpen] = useState(false)
    const [vendors, setVendors] = useState([])
    const [selectedVendors, setSelectedVendors] = useState(null)
    const [isViewModelOpen, setIsViewModelOpen] = useState(false)
    const [startEditing, setStartEditing] = useState(false)
    // Stores all vendors selected by the user using checkboxes.
    // This list is used when downloading the PDF.
    const [selectedVendorsPdf, setSelectedVendorsPdf] = useState([]);
    const [searchVendor, setSearchVendor] = useState('');

    const getVendors = async () => {
        try {
            const data = await fetchVendors()
            setVendors(data)
        } catch (error) {
            console.error(error)
        }
    }

    useEffect(() => {
        getVendors()
    }, [])

    const openModel = () => {
        setIsModelOpen(true)
    }

    const closeModel = () => {
        setIsModelOpen(false)
        setIsViewModelOpen(false)
    }

    const openView = (vendor) => {
        setIsViewModelOpen(true)
        setStartEditing(false)
        setSelectedVendors(vendor)
    }

    const closeView = () => {
        setSelectedVendors(null)
        setIsViewModelOpen(false)
    }

    const handleEdit = (vendor) => {
        setSelectedVendors(vendor)
        setStartEditing(true)
        setIsViewModelOpen(true)
    }

    const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    };

    const filteredVendors = (vendors || []).filter((vendor) => {
        return (
            vendor.vendorName?.toLowerCase().includes(searchVendor.toLowerCase()) ||
            vendor.vendorType?.toLowerCase().includes(searchVendor.toLowerCase()) ||
            vendor.vendorTag?.toLowerCase().includes(searchVendor.toLowerCase())
        )
    })
    // Download selected vendors as PDF
    const downloadVendorsPdf = () => {

        // Stop if nothing is selected
        if (selectedVendorsPdf.length === 0) {
            alert("Please select at least one vendor.");
            return;
        }

        exportPagePdf({
            title: 'Vendors Data',
            fileName: 'vendors-data',

            rows: selectedVendorsPdf,

            columns: [
                { label: 'Vendor Name', key: 'vendorName' },
                { label: 'Vendor Type', key: 'vendorType' },
                { label: 'Vendor Tag', key: 'vendorTag' },
                { label: 'Location', key: 'location' },
                { label: 'Status', key: 'status' },
                {
                    label: 'Updated On',
                    render: (vendor) =>
                        vendor.updated_at
                            ? formatDate(vendor.updated_at)
                            : '-',
                },
            ],
        });

        // Reset selected vendors after download
        setSelectedVendorsPdf([]);
    };
    return (
        <div className="main-screen h-full overflow-hidden bg-slate-100">
            <div className="mx-3 my-2 flex h-[calc(100%-1.5rem)] min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">

                {/* ===================== PAGE HEADER ===================== */}
                <div className="shrink-0 border-b border-slate-200 bg-white">
                    <div className="px-6 py-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex items-center gap-4">
                                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
                                    <i className="fa-solid fa-truck text-base"></i>
                                </div>

                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                                            Vendors
                                        </h1>

                                        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-700">
                                            {filteredVendors.length} {filteredVendors.length === 1 ? "Vendor" : "Vendors"}
                                        </span>
                                    </div>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Vendor overview, type, location and management information
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                {selectedVendorsPdf.length > 0 && (
                                    <div className="hidden items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-[11px] font-semibold text-indigo-700 sm:flex">
                                        <i className="fa-solid fa-check-double"></i>
                                        {selectedVendorsPdf.length} selected
                                    </div>
                                )}

                                <Button
                                    icon={<i className="fa-solid fa-download text-xs"></i>}
                                    onClick={downloadVendorsPdf}
                                    className="flex h-9 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                                />

                                {canCreate && (
                                    <Button
                                        lable="+ Add Vendor"
                                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md"
                                        onClick={openModel}
                                    />
                                )}
                            </div>
                        </div>

                        {/* ===================== TOOLBAR ===================== */}
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                            <div className="min-w-65 flex-1">
                                <SearchInput
                                    value={searchVendor}
                                    onChange={(e) => setSearchVendor(e.target.value)}
                                    placeholder="Search by vendor name, type or tag..."
                                    className="w-full"
                                    inputClassName="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                                />
                            </div>

                            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] text-slate-500">
                                <i className="fa-solid fa-list text-slate-400"></i>
                                <span>
                                    Showing{" "}
                                    <strong className="text-slate-700">
                                        {filteredVendors.length}
                                    </strong>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ===================== TABLE ===================== */}
                <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto bg-slate-50/70 px-3">
                    <div className="w-full min-w-230 rounded-2xl border border-slate-200 bg-white shadow-sm">

                        {/* Table header */}
                        <div className="sticky top-0 z-30 grid grid-cols-[36px_36px_minmax(180px,1.8fr)_minmax(90px,1fr)_minmax(90px,1fr)_minmax(110px,1.3fr)_minmax(138px,1.15fr)_minmax(90px,0.9fr)_76px] items-center border-b border-slate-700 bg-slate-900 px-3 py-3 shadow-sm text-[9px] font-bold uppercase tracking-wider text-slate-300">
                            <div className="flex justify-center">
                                <input
                                    type="checkbox"
                                    className="h-3.5 w-3.5 cursor-pointer rounded border-slate-500 accent-indigo-500"
                                    checked={
                                        filteredVendors.length > 0 &&
                                        filteredVendors.every(vendor => selectedVendorsPdf.some(item => item.vendor_id === vendor.vendor_id))
                                    }
                                    onChange={(e) => {
                                        if (e.target.checked) {
                                            setSelectedVendorsPdf(filteredVendors);
                                        } else {
                                            setSelectedVendorsPdf([]);
                                        }
                                    }}
                                />
                            </div>

                            <div className="text-center">#</div>
                            <div className="px-2 text-center">Vendor Name</div>
                            <div className="px-2 text-center">Type</div>
                            <div className="px-2 text-center">Vendor Tag</div>
                            <div className="px-2 text-center">Location</div>
                            <div className="px-2 text-center">Status</div>
                            <div className="px-2 text-center">Last Updated</div>
                            <div className="text-center">Action</div>
                        </div>

                        {/* Table body */}
                        {filteredVendors.length === 0 ? (
                            <div className="flex min-h-90 flex-col items-center justify-center px-6 text-center">
                                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                    <i className="fa-solid fa-folder-open text-2xl"></i>
                                </div>

                                <h3 className="mt-4 text-sm font-bold text-slate-700">
                                    No vendors found
                                </h3>

                                <p className="mt-1 max-w-md text-xs text-slate-400">
                                    {searchVendor
                                        ? "No vendor matches your search. Try another vendor name, type or tag."
                                        : "There are no vendors available yet."}
                                </p>

                                {searchVendor && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchVendor("")}
                                        className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                                    >
                                        Clear Search
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="min-h-0">
                                {filteredVendors.map((vendor, index) => {
                                    const isSelected = selectedVendorsPdf.some(
                                        (item) => item.vendor_id === vendor.vendor_id
                                    );

                                    const status = vendor.status || "—";
                                    const statusStyle =
                                        status === "Active"
                                            ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                                            : status === "Black Listed"
                                                ? "bg-rose-50 text-rose-700 ring-rose-100"
                                                : ["Order Not Premitted", "Order Not Permitted"].includes(status)
                                                    ? "bg-amber-50 text-amber-700 ring-amber-100"
                                                    : "bg-slate-100 text-slate-600 ring-slate-200";

                                    return (
                                        <div
                                            key={vendor.vendor_id}
                                            className={`grid grid-cols-[36px_36px_minmax(180px,1.8fr)_minmax(90px,1fr)_minmax(90px,1fr)_minmax(110px,1.3fr)_minmax(138px,1.15fr)_minmax(90px,0.9fr)_76px] items-center border-b border-slate-100 px-3 py-4 transition last:border-b-0 ${isSelected
                                                ? "bg-indigo-50/70"
                                                : "bg-white hover:bg-gray-200"
                                                }`}
                                        >
                                            {/* Selection */}
                                            <div className="flex justify-center">
                                                <input
                                                    type="checkbox"
                                                    className="h-3.5 w-3.5 cursor-pointer rounded border-slate-300 accent-indigo-600"
                                                    checked={isSelected}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setSelectedVendorsPdf([
                                                                ...selectedVendorsPdf,
                                                                vendor,
                                                            ]);
                                                        } else {
                                                            setSelectedVendorsPdf(
                                                                selectedVendorsPdf.filter(
                                                                    (item) => item.vendor_id !== vendor.vendor_id
                                                                )
                                                            );
                                                        }
                                                    }}
                                                />
                                            </div>

                                            {/* Number */}
                                            <div className="text-center text-[10px] font-bold text-slate-400">
                                                {String(index + 1).padStart(2, "0")}
                                            </div>

                                            {/* Vendor */}
                                            <div className="min-w-0 px-2">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xs font-bold text-indigo-600">
                                                        {vendor.vendorName
                                                            ?.charAt(0)
                                                            ?.toUpperCase() || "V"}
                                                    </div>

                                                    <div className="min-w-0">
                                                        <p className="truncate text-xs font-bold text-slate-800" title={vendor.vendorName || ""}>
                                                            {vendor.vendorName || "Unnamed Vendor"}
                                                        </p>

                                                        <p className="mt-1 line-clamp-1 text-[10px] text-slate-400">
                                                            Vendor ID #{vendor.vendor_id}

                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Type */}
                                            <div className="min-w-0 px-2 text-center">
                                                <span className="inline-block max-w-full truncate align-middle rounded-lg bg-slate-100 px-2.5 py-1.5 text-[10px] font-bold text-slate-600">
                                                    {vendor.vendorType || "—"}
                                                </span>
                                            </div>

                                            {/* Vendor Tag */}
                                            <div className="min-w-0 px-2 text-center">
                                                <p className="truncate text-xs font-semibold text-slate-700" title={vendor.vendorTag || ""}>
                                                    {vendor.vendorTag || "—"}
                                                </p>
                                            </div>

                                            {/* Location */}
                                            <div className="min-w-0 px-2">
                                                <p className="line-clamp-2 text-xs font-semibold text-slate-700" title={vendor.location || ""}>
                                                    {vendor.location || "—"}
                                                </p>
                                            </div>

                                            {/* Status */}
                                            <div className="flex min-w-0 items-center justify-center px-2 text-center">
                                                <span
                                                    className={`inline-flex max-w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-center text-[9px] font-bold ring-1 ${statusStyle}`}
                                                >
                                                    <span className="shrink-0 text-[7px]">●</span>
                                                    {status}
                                                </span>

                                            </div>

                                            {/* Updated */}
                                            <div className="min-w-0 px-2 text-center">
                                                <p className="text-[10px] font-semibold text-slate-600">
                                                    {vendor.updated_at
                                                        ? formatDate(vendor.updated_at)
                                                        : "—"}
                                                </p>

                                            </div>

                                            {/* Actions */}
                                            <div className="flex items-center justify-center gap-1">
                                                <Button
                                                    type="button"
                                                    title="View Vendor"
                                                    onClick={() => openView(vendor)}
                                                    className="h-8 w-8 justify-center rounded-lg p-0 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
                                                    icon={<i className="fa-solid fa-eye text-[11px]"></i>}
                                                />

                                                {canEdit && (
                                                    <Button
                                                        type="button"
                                                        title="Edit Vendor"
                                                        onClick={() => handleEdit(vendor)}
                                                        className="h-8 w-8 justify-center rounded-lg p-0 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
                                                        icon={<i className="fa-solid fa-pen-to-square text-[11px]"></i>}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* ===================== FOOTER ===================== */}
                <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-white px-6 py-3">
                    <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                        Vendor Management Workspace
                    </div>

                    <div className="text-[10px] text-slate-400">
                        {selectedVendorsPdf.length > 0
                            ? `${selectedVendorsPdf.length} vendor${selectedVendorsPdf.length > 1 ? "s" : ""} selected for export`
                            : "Select vendors to export"}
                    </div>
                </div>

                {/* ===================== MODALS ===================== */}
                <VendorCreate
                    isOpen={isModelOpen}
                    onClose={closeModel}
                    refreshVendors={getVendors}
                />

                {isViewModelOpen && (
                    <VendorView
                        vendor={selectedVendors}
                        onClose={closeView}
                        refreshVendors={getVendors}
                        startEditing={startEditing}
                    />
                )}
            </div>
        </div>
    )
}

export default Vendors;