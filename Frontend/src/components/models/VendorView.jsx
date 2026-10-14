import React, { useState, useEffect } from "react"
import Button from "../common/Button"
import { updateVendor } from "../../api/vendorApi"

/* Reusable Field Component */
const Field = ({ label, name, value, isEditing, handleChange, options, required = false }) => {
    const boxStyle = "bg-gray-100 p-2 rounded-lg"
    const inputStyle = "w-full border border-gray-300 text-xs rounded-lg px-2 py-1"

    return (
        <div className={boxStyle}>
            <p className="text-gray-500 text-sm">
                {label}
                {required && isEditing && (
                    <span className="ml-1 text-red-500 font-bold">*</span>
                )}
            </p>

            {isEditing ? (
                options ? (
                    <select
                        name={name}
                        value={value || ""}
                        onChange={handleChange}
                        className={inputStyle}
                    >
                        {options.map((opt) => (
                            <option key={opt} value={opt}>
                                {opt}
                            </option>
                        ))}
                    </select>
                ) : (
                    <input
                        name={name}
                        value={value || ""}
                        onChange={handleChange}
                        className={inputStyle}
                    />
                )
            ) : (
                <p className="font-semibold text-gray-800">{value}</p>
            )}
        </div>
    )
}

const VendorView = ({ vendor, onClose, refreshVendors, startEditing }) => {

    const [isEditing, setIsEditing] = useState(false)
    const [formData, setFormData] = useState({})

    useEffect(() => {
        if (vendor) {
            setFormData(vendor)
            setIsEditing(startEditing)
        }
    }, [vendor, startEditing])

    if (!vendor) return null

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        })
    }

    const handleUpdate = async () => {
        const missingField = fields.find(
            (field) =>
                field.required &&
                !String(formData[field.name] ?? "").trim()
        );

        if (missingField) {
            alert(`Please enter ${missingField.label}.`);
            return;
        }

        try {
            const res = await updateVendor(formData.vendor_id, formData)

            alert(res?.message || "Project updated successfully")
            await refreshVendors()
            setIsEditing(false)
            onClose()
        } catch (error) {
            alert(
                error.response?.data?.message || "Failed to update project"
            )
        }
    }

    /* Field Configuration */
    const fields = [
        { label: "Vendor Name", name: "vendorName", required: true },
        { label: "Vendor Contact Number", name: "vendorContactNumber", required: true },
        { label: "Vendor Email", name: "vendorEmail" },
        { label: "Vendor Type", name: "vendorType" },
        { label: "Vendor Tag", name: "vendorTag" },
        { label: "PAN", name: "pan" },
        { label: "GST", name: "gst" },
        { label: "MSME", name: "msme" },
        { label: "Status", name: "status", options: ["Active", "Inactive", "Order Not Premitted", "Black Listed"] },
        { label: "Account Holder Name", name: "accountHolderName" },
        { label: "Account Number", name: "accountNumber" },
        { label: "IFSC", name: "ifsc" },
        { label: "Bank Name", name: "bankName" },
        { label: "Location", name: "location" }
    ]

    return (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50">
            <div className="bg-white w-[70%] h-fit rounded-2xl shadow-2xl p-4 relative">
                <Button lable="✕" onClick={onClose} className="absolute top-4 right-4 px-2 py-1 mb-3 rounded-lg font-bold text-lg hover:cursor-pointer hover:text-red-700 hover:bg-gray-100 " />

                <h2 className="text-lg font-bold mb-1 text-gray-800 border-b pb-3">Vendor Details</h2>

                <div className="grid grid-cols-3 gap-3 text-xs">
                    {fields.map((field) => (
                        <Field
                            key={field.name}
                            label={field.label}
                            name={field.name}
                            value={formData[field.name]}
                            isEditing={isEditing}
                            handleChange={handleChange}
                            options={field.options}
                            required={field.required}
                        />
                    ))}
                </div>

                <div className="flex justify-end mt-8 gap-4">
                    <Button lable="Close" onClick={onClose} className="px-6 py-2 bg-gray-200 text-sm rounded-lg hover:bg-gray-300 hover:cursor-pointer" />

                    {isEditing ? (
                        <Button lable="Save" onClick={handleUpdate} className="px-6 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 hover:cursor-pointer" />

                    ) : (
                            <Button lable='Edit Vendor' onClick={() => setIsEditing(true)} className="px-6 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 hover:cursor-pointer" />
                    )}
                </div>
            </div>
        </div>
    )
}

export default VendorView