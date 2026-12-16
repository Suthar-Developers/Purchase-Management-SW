import React, { useState, useEffect, useRef } from "react"
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { fetchNextPONumber, newPurchaseOrder, updatePOStatus, fetchPurchaseOrderById } from "../../api/purchaseOrderApi"
import { updatePRStatus } from "../../api/purchaseRequestApi"
import { fetchVendors } from "../../api/vendorApi"
import { fetchProjects } from "../../api/projectApi"
import { fetchCompanyGST } from "../../api/companyGstApi";
import { fetchMaterialsList, AddNewMaterial, fetchUnitList, AddNewUnit } from "../../api/materialListApi";
import Button from "../common/Button";
import useAuth from "../../hooks/useAuth";
import { hasPermission } from "../../utils/permissions";

const PDF_LAYOUT = {
    previewWidth: 1000,
    previewHeight: 1414,
    rowHeight: 34,
    maxRowsWithoutBottom: 28,
    maxRowsWithBottom: 8,
    maxRowsWithBottomOnMultiPage: 9,
    finalPageTableRows: 13,
    captureScale: 2,
    jpegQuality: 0.9,
};

const PurchaseOrderForm = ({ mode = "create", selectedRequest, poData, onClose, onStatusUpdate }) => {
    const { user } = useAuth()
    const canEditPurchaseOrders = hasPermission(user, "purchase_orders", "edit")
    const canApprovePurchaseOrders = hasPermission(user, "purchase_orders", "approve")

    const pdfRef = useRef()

    const [isEditing, setIsEditing] = useState(false);

    const [vendorList, setVendorList] = useState([]);
    const [vendorSearch, setVendorSearch] = useState("");
    const [isVendorDropdownOpen, setIsVendorDropdownOpen] = useState(false);

    const [projectList, setProjectList] = useState([]);
    const [projectSearch, setProjectSearch] = useState("");
    const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);

    const vendorDropdownRef = useRef(null);
    const projectDropdownRef = useRef(null);

    const [companyGSTList, setCompanyGSTList] = useState([]);
    const [isGSTDropdownOpen, setIsGSTDropdownOpen] = useState(false);

    const [materials, setMaterials] = useState([]);
    const [materialMasterList, setMaterialMasterList] = useState([]);
    const [materialSearch, setMaterialSearch] = useState("");
    const [activeMaterialRow, setActiveMaterialRow] = useState(null);
    const [creatingMaterialRow, setCreatingMaterialRow] = useState(null);

    const [unitMasterList, setUnitMasterList] = useState([]);
    const [unitSearch, setUnitSearch] = useState("");
    const [activeUnitRow, setActiveUnitRow] = useState(null);
    const [creatingUnitRow, setCreatingUnitRow] = useState(null);

    const materialDropdownRef = useRef(null);
    const unitDropdownRef = useRef(null);

    const materialInputRefs = useRef({});
    const pendingMaterialFocusRef = useRef(null);

    const focusMaterialField = (index, field) => {
        setTimeout(() => {
            materialInputRefs.current[`${index}-${field}`]?.focus();
        }, 50);
    };

    const [extraChargeList, setExtraChargeList] = useState([]);
    const [openExtraChargeModel, setOpenExtraChargeModel] = useState(false);
    const [extraCharges, setExtraCharges] = useState({
        extraChargeCategory: "",
        extraChargeAmount: "",
        extraChargeGst: ""
    });

    const [loading, setLoading] = useState(false);
    const [isPdfRendering, setIsPdfRendering] = useState(false);

    const [form, setForm] = useState({
        po_number: "Loading...",
        vendor_id: "",
        project_id: "",
        order_date: new Date().toISOString().split('T')[0],
        order_placed_by: "",
        billing_address: "",
        delivery_address: "",
        billing_gst: "",
        billing_contact_number: "",
        billing_contact_email: "",
        initiator: "",
        initiator_number: "",
        prepared_by: user?.full_name,
        po_status: "Draft"
    });

    // Helper to determine if a field should be read-only or editable
    const isReadOnly = mode === "view" && !isEditing;
    const editable = mode === "create" || isEditing;

    useEffect(() => {
        if (!pendingMaterialFocusRef.current) return;

        const { index, field } = pendingMaterialFocusRef.current;

        requestAnimationFrame(() => {
            materialInputRefs.current[`${index}-${field}`]?.focus();
            pendingMaterialFocusRef.current = null;
        });
    }, [materials]);

    // JRC logo
    const isJrcPvtLtd = form.billing_gst?.trim().toUpperCase() === "27AAHCJ1955B1ZQ";
    const poLogo = isJrcPvtLtd ? "/JRC_Interiors_Pvt_Ltd_Logo.png" : "/JRC_Interiors_Logo.png";

    // Handle PO Number Generation (Only for Create Mode)
    useEffect(() => {
        if (mode === "create") {
            fetchNextPONumber().then(res => {
                setForm(prev => ({ ...prev, po_number: res.po_number }));
            });
        }
    }, [mode]);

    useEffect(() => {
        const loadMasterData = async () => {
            try {
                const [vendors, projects, gstData, materialData, unitData] = await Promise.all([
                    fetchVendors(),
                    fetchProjects(),
                    fetchCompanyGST(),
                    fetchMaterialsList(),
                    fetchUnitList()
                ]);

                setVendorList(vendors?.data || vendors || []);
                setProjectList(projects?.data || projects || []);

                setCompanyGSTList(
                    Array.isArray(gstData) ? gstData : gstData?.data || []
                );

                setMaterialMasterList(
                    Array.isArray(materialData) ? materialData : []
                );

                setUnitMasterList(
                    Array.isArray(unitData) ? unitData : []
                );
            } catch (error) {
                console.error("Failed to load PO master data:", error);

                setVendorList([]);
                setProjectList([]);
                setMaterialMasterList([]);
                setUnitMasterList([]);
            }
        };

        loadMasterData();
    }, []);

    // GST change handler
    const handleBillingGSTChange = (gstId) => {
        const selectedGST = companyGSTList.find(
            item => Number(item.gst_id) === Number(gstId)
        );

        if (!selectedGST) return;

        setForm(prev => ({
            ...prev,
            billing_gst: selectedGST.gstin,
            billing_address: selectedGST.billing_address,
            billing_contact_number: selectedGST.phone || "",
            billing_contact_email: selectedGST.email || ""
        }));

        setIsGSTDropdownOpen(false);
    };

    // Search vendors
    const filteredVendorList = vendorList.filter((vendor) => {
        const search = vendorSearch.toLowerCase().trim();

        if (!search) return true;

        return (
            vendor.vendorName?.toLowerCase().includes(search) ||
            vendor.vendorCode?.toLowerCase().includes(search) ||
            vendor.location?.toLowerCase().includes(search)
        );
    });

    const handleVendorSelect = (vendor) => {
        setForm(prev => ({
            ...prev,
            vendor_id: vendor.vendor_id
        }));

        setVendorSearch("");
        setIsVendorDropdownOpen(false);
    };

    // Search projects
    const filteredProjectList = projectList.filter((project) => {
        const search = projectSearch.toLowerCase().trim();

        if (!search) return true;

        return (
            project.projectName?.toLowerCase().includes(search) ||
            project.projectCode?.toLowerCase().includes(search) ||
            project.clientName?.toLowerCase().includes(search) ||
            project.city?.toLowerCase().includes(search) ||
            project.state?.toLowerCase().includes(search)
        );
    });

    const handleProjectSelect = (project) => {
        setForm(prev => ({
            ...prev,
            project_id: project.project_id,
            order_placed_by: Number(prev.project_id) === Number(project.project_id) ? prev.order_placed_by : ""
        }));

        setProjectSearch("");
        setIsProjectDropdownOpen(false);
    };

    // Search materials from material list 
    const filteredMaterialMasterList = materialMasterList.filter((item) => {
        const search = materialSearch.toLowerCase().trim();

        if (!search) return true;

        return (
            item.material_name?.toLowerCase().includes(search) ||
            item.material_code?.toLowerCase().includes(search) ||
            item.material_category?.toLowerCase().includes(search)
        );
    });

    // Search unit from unit list
    const filteredUnitMasterList = unitMasterList.filter((item) => {
        const search = unitSearch.toLowerCase().trim();

        if (!search) return true;

        const unitName = item.material_unit || "";

        return unitName.toLowerCase().includes(search);
    });

    // Material selection handler
    const handleMaterialSelect = (rowIndex, materialItem) => {
        handleMaterialChange(
            rowIndex,
            "material",
            materialItem.material_name
        );

        // Clear search/dropdown
        setMaterialSearch("");
        setActiveMaterialRow(null);

        focusMaterialField(rowIndex, "unit");
    };

    // Create directly new material from PO form
    const handleCreateMaterialDirectly = async (rowIndex) => {
        const materialName = materialSearch.trim();

        if (!materialName) return;

        // Prevent double submission
        if (creatingMaterialRow !== null) {
            return;
        }

        try {
            setCreatingMaterialRow(rowIndex);

            const response = await AddNewMaterial({
                material_name: materialName
            });

            const createdMaterial =
                response?.material ||
                response?.data?.material ||
                response;

            if (!createdMaterial?.material_name) {
                throw new Error("Material was created but no material data was returned.");
            }

            // Add newly created material to local master list
            setMaterialMasterList(prev => {
                const exists = prev.some(
                    item =>
                        Number(item.material_id) ===
                        Number(createdMaterial.material_id)
                );

                return exists ? prev : [...prev, createdMaterial];
            });

            // Put newly created material directly into PO row
            handleMaterialChange(
                rowIndex,
                "material",
                createdMaterial.material_name
            );

            // Clear material search
            setMaterialSearch("");

            // Close dropdown
            setActiveMaterialRow(null);

        } catch (error) {
            console.error("Failed to create material:", error);

            if (error?.response?.status === 409) {
                const existingMaterial = error?.response?.data?.material;

                if (existingMaterial?.material_name) {
                    handleMaterialChange(
                        rowIndex,
                        "material",
                        existingMaterial.material_name
                    );

                    setMaterialSearch("");
                    setActiveMaterialRow(null);

                    focusMaterialField(rowIndex, "unit");
                    return;
                }
            }

            alert(
                error?.response?.data?.message ||
                error.message ||
                "Failed to create material."
            );
        } finally {
            setCreatingMaterialRow(null);
        }
    };

    // Unit selection handler
    const handleUnitSelect = (rowIndex, unitItem) => {
        const unitValue = unitItem.material_unit || "";

        handleMaterialChange(
            rowIndex,
            "unit",
            unitValue
        );

        setUnitSearch("");
        setActiveUnitRow(null);

        focusMaterialField(rowIndex, "qty");
    };

    // Create directly new unit from PO form
    const handleCreateUnitDirectly = async (rowIndex) => {
        const unitName = unitSearch.trim();

        if (!unitName) return;

        try {
            setCreatingUnitRow(rowIndex);

            const response = await AddNewUnit({
                material_unit: unitName
            });

            const createdUnit =
                response?.unit ||
                response?.data?.unit ||
                response;

            if (!createdUnit?.material_unit) {
                throw new Error("Unit was created but no unit data was returned.");
            }

            // Add newly created unit to local master list
            setUnitMasterList(prev => {
                const exists = prev.some(
                    item =>
                        Number(item.material_unit_id) ===
                        Number(createdUnit.material_unit_id)
                );

                return exists
                    ? prev
                    : [...prev, createdUnit];
            });

            // Immediately select the new unit
            handleMaterialChange(
                rowIndex,
                "unit",
                createdUnit.material_unit
            );

            // Close dropdown
            setUnitSearch("");
            setActiveUnitRow(null);
        } catch (error) {
            console.error("Failed to create unit:", error);

            // If unit already exists, select it
            if (error?.response?.status === 409) {
                const existingUnit =
                    error?.response?.data?.unit;

                if (existingUnit?.material_unit) {
                    handleMaterialChange(
                        rowIndex,
                        "unit",
                        existingUnit.material_unit
                    );

                    setUnitSearch("");
                    setActiveUnitRow(null);

                    focusMaterialField(rowIndex, "qty");
                    return;
                }

                focusMaterialField(rowIndex, "unit");
                focusMaterialField(rowIndex, "qty");
            }

            alert(
                error?.response?.data?.message ||
                error?.message ||
                "Failed to create unit."
            );
        } finally {
            setCreatingUnitRow(null);
        }
    };

    // Outside click handler
    useEffect(() => {
        const handleClickOutside = (event) => {

            // Close Vendor dropdown
            if (
                vendorDropdownRef.current && !vendorDropdownRef.current.contains(event.target)
            ) {
                setIsVendorDropdownOpen(false);
                setVendorSearch("");
            }

            // Close Project dropdown
            if (
                projectDropdownRef.current && !projectDropdownRef.current.contains(event.target)
            ) {
                setIsProjectDropdownOpen(false);
                setProjectSearch("");
            }

            // Close Material dropdown
            if (
                materialDropdownRef.current && !materialDropdownRef.current.contains(event.target)
            ) {
                setActiveMaterialRow(null);
                setMaterialSearch("");
            }

            // Close Unit dropdown
            if (
                unitDropdownRef.current && !unitDropdownRef.current.contains(event.target)
            ) {
                setActiveUnitRow(null);
                setUnitSearch("");
            }
        };

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // --- Loading existing PO data when in view mode ---
    useEffect(() => {
        if (mode === "view" && poData) {
            if (poData.materials && poData.vendor_id) {
                populateFormWithPOData(poData);
            } else if (poData.po_id || poData.id) {
                setLoading(true);
                const poId = poData.po_id || poData.id;
                fetchPurchaseOrderById(poId).then(fullPO => {
                    populateFormWithPOData(fullPO);
                }).catch(err => console.error("Failed to fetch PO", err)).finally(() => setLoading(false));
            }
        }
    }, [mode, poData]);

    const populateFormWithPOData = (po) => {
        setForm({
            po_number: po.po_number,
            vendor_id: po.vendor_id,
            project_id: po.project_id,
            order_date: po.order_date,
            order_placed_by: po.order_placed_by,
            billing_address: po.billing_address,
            delivery_address: po.delivery_address,
            billing_gst: po.billing_gst,
            billing_contact_number: po.billing_contact_number || "",
            billing_contact_email: po.billing_contact_email || "",
            initiator: po.initiator,
            initiator_number: po.initiator_number,
            prepared_by: user?.full_name,
            po_status: po.po_status
        });

        // Converting material fields to numbers
        const materialsWithNumbers = (po.materials || []).map(m => ({
            ...m,
            qty: Number(m.qty) || 0,
            rate: Number(m.rate) || 0,
            discount: Number(m.discount) || 0,
            gst: Number(m.gst) || 0,
            total: Number(m.total) || 0,
            amount: Number(m.amount) || 0
        }));

        setMaterials(materialsWithNumbers || []);

        // Support both the legacy single "extraCharge" object and the new
        // "extraCharges" array, normalizing everything into a list.
        let loadedCharges = [];
        if (Array.isArray(po.extraCharges)) {
            loadedCharges = po.extraCharges;
        } else if (po.extraCharge) {
            loadedCharges = [po.extraCharge];
        }

        setExtraChargeList(loadedCharges.map(c => ({
            category: c.category,
            amount: Number(c.amount) || 0,
            gst: Number(c.gst) || 0
        })));
    };

    useEffect(() => {
        if (mode === "create" && selectedRequest?.materials) {
            const approved = selectedRequest.materials
                .filter(m => m.materialStatus === "Approved")
                .map(m => ({
                    material: m.material,
                    unit: m.unit || "",
                    qty: m.qty || 0,
                    rate: "",
                    gst: "",
                    discount: "",
                    total: 0
                }));
            setMaterials(approved);
        } else {
            setMaterials([{ material: "", unit: "", qty: "", rate: "", gst: "", discount: "", total: 0 }]);
        }
    }, [selectedRequest, mode]);

    useEffect(() => {
        if (mode === "create" && selectedRequest && projectList.length > 0 && vendorList.length > 0) {
            const project = projectList.find(
                (p) => p.projectName === selectedRequest.projectName
            );

            const vendor = vendorList.find(
                (v) => v.vendorName === selectedRequest.vendorName
            );

            setForm(prev => ({
                ...prev,
                project_id: project?.project_id || "",
                vendor_id: vendor?.vendor_id || ""
            }));
        }
    }, [selectedRequest, projectList, vendorList, mode]);

    // Helper to execute calculation in qty feild
    const evaluateExpression = (value) => {
        if (value === null || value === undefined) return 0;

        let expression = String(value).trim().replace(/^=/, "").replace(/\s+/g, "");

        if (!expression) return 0;

        // Allow numbers, operators, %, decimal and parentheses only
        if (!/^[0-9+\-*/().%]+$/.test(expression)) {
            return null;
        }

        try {
            // Convert:
            // 20%      -> (20/100)
            // 5400*20% -> 5400*(20/100)
            expression = expression.replace(
                /(\d+(?:\.\d+)?)%/g,
                "($1/100)"
            );

            const tokens = expression.match(
                /(\d+(?:\.\d+)?|\+|\-|\*|\/|\(|\))/g
            );

            if (!tokens || tokens.join("") !== expression) {
                return null;
            }

            let position = 0;

            const parseExpression = () => {
                let result = parseTerm();

                while (tokens[position] === "+" || tokens[position] === "-") {
                    const operator = tokens[position++];
                    const right = parseTerm();

                    result = operator === "+" ? result + right : result - right;
                }

                return result;
            };

            const parseTerm = () => {
                let result = parseFactor();

                while (tokens[position] === "*" || tokens[position] === "/") {
                    const operator = tokens[position++];
                    const right = parseFactor();

                    if (operator === "*") {
                        result *= right;
                    } else {
                        if (right === 0) {
                            throw new Error("Division by zero");
                        }

                        result /= right;
                    }
                }

                return result;
            };

            const parseFactor = () => {
                const token = tokens[position];

                if (token === "+") {
                    position++;
                    return parseFactor();
                }

                if (token === "-") {
                    position++;
                    return -parseFactor();
                }

                if (token === "(") {
                    position++;

                    const result = parseExpression();

                    if (tokens[position] !== ")") {
                        throw new Error("Missing closing parenthesis");
                    }

                    position++;

                    return result;
                }

                if (/^\d+(?:\.\d+)?$/.test(token)) {
                    position++;
                    return Number(token);
                }

                throw new Error("Invalid expression");
            };

            const result = parseExpression();

            if (position !== tokens.length) {
                return null;
            }

            return Number.isFinite(result) ? result : null;

        } catch {
            return null;
        }
    };

    const handleMaterialChange = (index, field, value) => {
        const updated = [...materials];
        updated[index][field] = value;

        const qty =
            field === "qty"
                ? evaluateExpression(value) ?? 0
                : evaluateExpression(updated[index].qty) ?? 0;

        const rate =
            field === "rate"
                ? evaluateExpression(value) ?? 0
                : evaluateExpression(updated[index].rate) ?? 0;

        const discPercent = Number(updated[index].discount || 0)

        const base = qty * rate
        const discountAmt = (base * discPercent) / 100

        updated[index].total = base - discountAmt
        updated[index].amount = base;

        setMaterials(updated)
    }

    const commitQtyExpression = (index) => {
        const currentValue = materials[index]?.qty;

        if (
            currentValue === null || currentValue === undefined || currentValue === ""
        ) {
            return;
        }

        const result = evaluateExpression(currentValue);

        // Invalid expression → don't modify the input
        if (result === null) {
            return;
        }

        const updated = [...materials];

        // Convert formula into calculated number
        updated[index].qty = result;

        // Recalculate row
        const rate = Number(updated[index].rate || 0);
        const discPercent = Number(updated[index].discount || 0);

        const base = result * rate;
        const discountAmt = (base * discPercent) / 100;

        updated[index].total = base - discountAmt;
        updated[index].amount = base;

        setMaterials(updated);
    };

    const commitRateExpression = (index) => {
        const currentValue = materials[index]?.rate;

        if (
            currentValue === null || currentValue === undefined || currentValue === ""
        ) {
            return;
        }

        const result = evaluateExpression(currentValue);

        // Invalid expression → keep original input
        if (result === null || !Number.isFinite(result)) {
            return;
        }

        const updated = [...materials];

        // Convert formula into calculated number
        updated[index].rate = result;

        // Recalculate row
        const qty = evaluateExpression(updated[index].qty) ?? 0;
        const discPercent = Number(updated[index].discount || 0);

        const base = qty * result;
        const discountAmt = (base * discPercent) / 100;

        updated[index].total = base - discountAmt;
        updated[index].amount = base;

        setMaterials(updated);
    };

    // Calculate Totals
    const totals = materials.reduce((acc, m) => {
        const qty = evaluateExpression(m.qty) ?? 0;
        const rate = evaluateExpression(m.rate || 0);
        const discPercent = Number(m.discount || 0);
        const gstPercent = Number(m.gst || 0);

        const rowAmount = qty * rate;
        const rowDiscount = (rowAmount * discPercent) / 100;
        const rowTaxable = rowAmount - rowDiscount;
        const rowGstAmt = (rowTaxable * gstPercent) / 100;

        acc.taxable += rowTaxable;
        acc.amount += rowAmount;
        acc.discount += rowDiscount;
        acc.totalGst += rowGstAmt;

        // GST Grouping logic stays the same
        if (gstPercent > 0) {
            if (!acc.gstGroups[gstPercent]) {
                acc.gstGroups[gstPercent] = { taxable: 0, gstAmount: 0 };
            }
            acc.gstGroups[gstPercent].taxable += rowTaxable;
            acc.gstGroups[gstPercent].gstAmount += rowGstAmt;
        }

        return acc;
    }, { amount: 0, discount: 0, subtotal: 0, totalGst: 0, gstGroups: {} });

    // Add Extra Charges to Totals (now supports multiple charges)
    const eAmount = extraChargeList.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    const eGstAmt = extraChargeList.reduce((sum, c) => {
        const amt = Number(c.amount) || 0;
        const gstPercent = Number(c.gst) || 0;
        return sum + (amt * gstPercent) / 100;
    }, 0);

    extraChargeList.forEach(c => {
        const amt = Number(c.amount) || 0;
        const gstPercent = Number(c.gst) || 0;
        const gstAmt = (amt * gstPercent) / 100;

        if (amt > 0 && gstPercent > 0) {
            if (!totals.gstGroups[gstPercent]) {
                totals.gstGroups[gstPercent] = { taxable: 0, gstAmount: 0 };
            }
            totals.gstGroups[gstPercent].taxable += amt;
            totals.gstGroups[gstPercent].gstAmount += gstAmt;
        }
    });

    const subtotal = totals.amount - totals.discount;
    const taxableAmount = subtotal + eAmount;
    const totalGst = totals.totalGst + eGstAmt;
    const grandTotal = taxableAmount + totalGst;

    // --- Status update handler for Purchase Orders ---
    const handlePOStatusUpdate = async (newStatus) => {
        if (!window.confirm(`Are you sure you want to ${newStatus} this PO?`)) return;
        setLoading(true);
        try {
            const poId = poData.po_id || poData.id;
            await updatePOStatus(poId, { po_status: newStatus });
            alert(`PO ${newStatus} successfully`);
            if (onStatusUpdate) onStatusUpdate();
            onClose();
        } catch (error) {
            console.error(error);
            alert(`Failed to update status: ${error.response?.data?.message || error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleReviseClick = () => {
        setIsEditing(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        console.log(form.po_number, form.order_date, form.order_placed_by)
        if (mode !== "create" && !isEditing) return;

        if (!form.project_id) return alert("Please select a project");
        if (!form.vendor_id) return alert("Please select a vendor");
        if (!form.billing_gst) {
            alert("Please select Billing GST Number");
            setIsGSTDropdownOpen(true);
            return;
        }

        if (!form.po_number || !form.order_date || !form.order_placed_by?.trim())
            return alert("Please fill all required PO details");

        if (materials.length === 0) {
            return alert("Please add at least one material");
        }

        const isValid = materials.every(
            (m) => m.material?.trim() && Number(m.qty) > 0 && Number(m.rate) > 0
        );

        if (!isValid) return alert("Fill all material fields");

        const selectedProject = projectList.find(p => p.project_id === Number(form.project_id));
        const payload = {
            ...form,
            delivery_address: selectedProject?.address || "",
            order_placed_by: form.order_placed_by.trim(),
            initiator: selectedProject?.contactPersonName || "",
            initiator_number: selectedProject?.contactPersonNumber || "",
            materials,
            extraCharges: extraChargeList,
            total_amount: totals.amount,
            total_discount: totals.discount,
            subtotal: subtotal,
            taxable_amount: taxableAmount,
            total_gst: totalGst,
            grand_total: grandTotal,
            amount_in_words: `${grandTotal.toFixed(2)} Rupees Only`,
            po_status: isEditing ? "Revised" : form.po_status
        };

        try {
            if (isEditing || mode === "edit") {
                // Call your Update API (ensure have this in purchaseOrderApi.js)
                const poId = poData.po_id || poData.id;
                await updatePOStatus(poId, payload);
                alert("PO Revised Successfully!");
            } else {
                const res = await newPurchaseOrder(payload);

                setForm({
                    po_number: "",
                    vendor_id: "",
                    project_id: "",
                    order_date: "",
                    order_placed_by: "",
                    billing_address: "",
                    delivery_address: "",
                    billing_gst: "",
                    billing_contact_number: "",
                    billing_contact_email: "",
                    initiator: "",
                    initiator_number: "",
                    po_status: "Draft",
                });
                setMaterials([]);
                setExtraChargeList([]);
                setExtraCharges({
                    extraChargeCategory: "",
                    extraChargeAmount: "",
                    extraChargeGst: ""
                });

                const prId = selectedRequest?.request_id;

                if (prId) {
                    await updatePRStatus(prId, { requestStatus: "PO Drafted" });
                }

                const matchedAlerts = res?.data?.thresholdAlerts || res?.thresholdAlerts || [];
                if (matchedAlerts.length) {
                    alert(`${res?.data?.message || res?.message || "PO Created successfully"}\n\nThreshold Alerts:\n${matchedAlerts.map(alertItem => `- ${alertItem.name}: ${alertItem.metric} ${alertItem.operator} ${alertItem.thresholdValue}`).join('\n')}`);
                } else {
                    alert(res?.data?.message || res?.message || "PO Created successfully");
                }

                alert(res?.data?.message || res?.message || "PO Created successfully");

                if (onStatusUpdate) onStatusUpdate();
                onClose()
            }
        } catch (error) {
            console.error("Submission Error:", error.response?.data);
            alert(error?.response?.data?.message || "Error while creating purchase order");
        } finally {
            setLoading(false);
        }
    };

    const projectData = projectList.find(
        (p) => Number(p.project_id) === Number(form.project_id)
    );

    // Helper to create list of project contacts
    const projectContacts = projectData?.contacts || {};

    const projectContactsList = [
        // Project Manager
        projectContacts.projectManager
            ? {
                ...projectContacts.projectManager,
                type: "PROJECT_MANAGER",
            }
            : projectData?.projectManagerName
                ? {
                    name: projectData.projectManagerName,
                    phone: projectData.projectManagerNumber || "",
                    email: projectData.projectManagerEmail || "",
                    type: "PROJECT_MANAGER",
                }
                : null,

        // Primary Supervisor
        projectContacts.primarySupervisor
            ? {
                ...projectContacts.primarySupervisor,
                type: "SUPERVISOR",
            }
            : projectData?.supervisorName
                ? {
                    name: projectData.supervisorName,
                    phone: projectData.supervisorNumber || "",
                    email: projectData.supervisorEmail || "",
                    type: "SUPERVISOR",
                }
                : null,

        // Secondary Supervisors
        ...(projectContacts.secondarySupervisors || []).map(person => ({
            ...person,
            type: "SUPERVISOR",
        })),

        // Primary Contact Person
        projectContacts.primaryContactPerson
            ? {
                ...projectContacts.primaryContactPerson,
                type: "PRIMARY_CONTACT_PERSON",
            }
            : projectData?.contactPersonName
                ? {
                    name: projectData.contactPersonName,
                    phone: projectData.contactPersonNumber || "",
                    email: projectData.contactPersonEmail || "",
                    type: "PRIMARY_CONTACT_PERSON",
                }
                : null,

        // Secondary Contact Person
        projectContacts.secondaryContactPerson
            ? {
                ...projectContacts.secondaryContactPerson,
                type: "SECONDARY_CONTACT_PERSON",
            }
            : projectData?.secondaryContactPerson?.name
                ? {
                    name: projectData.secondaryContactPerson.name,
                    phone: projectData.secondaryContactPerson.number || "",
                    email: projectData.secondaryContactPerson.email || "",
                    type: "SECONDARY_CONTACT_PERSON",
                }
                : null,
    ]
        .filter(person => person?.name)
        .map(person => ({
            ...person,
            name: person.name.trim(),
            phone: person.phone || person.number || "",
            email: person.email || "",
        }))
        .filter(
            (person, index, arr) =>
                arr.findIndex(
                    p =>
                        p.name.toLowerCase() === person.name.toLowerCase()
                ) === index
        );

    // ✅ EXTRA CHARGE (MODAL CALCULATION)
    const modalBase = Number(extraCharges.extraChargeAmount || 0)
    const modalGst = Number(extraCharges.extraChargeGst || 0)

    const extraChargeTotalGst = (modalBase * modalGst) / 100
    const extraChargeTotalAmount = modalBase + extraChargeTotalGst

    const submitExtChargeModel = () => {
        if (!extraCharges.extraChargeCategory) return alert("Please select a charge category");
        if (!modalBase || modalBase <= 0) return alert("Please enter a valid charge amount");

        setExtraChargeList(prev => [
            ...prev,
            {
                category: extraCharges.extraChargeCategory,
                amount: modalBase,
                gst: modalGst
            }
        ])

        // Reset the draft form so the next charge starts blank
        setExtraCharges({
            extraChargeCategory: "",
            extraChargeAmount: "",
            extraChargeGst: ""
        })

        setOpenExtraChargeModel(false)
    }

    const handleDeleteExtraCharge = (index) => {
        setExtraChargeList(prev => prev.filter((_, i) => i !== index))
    }

    const handleAddRow = () => {
        const newIndex = materials.length;

        pendingMaterialFocusRef.current = {
            index: newIndex,
            field: "material"
        };

        setMaterials(prev => [
            ...prev,
            {
                material: "",
                unit: "",
                qty: "",
                rate: "",
                gst: "",
                discount: "",
                total: 0,
                amount: 0
            }
        ]);
    };

    const handleDeleteRow = (index) => {
        setMaterials(prev => prev.filter((_, i) => i !== index))
    }

    const numberToWords = (num) => {
        const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
        const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

        const makeWords = (n) => {
            if (n < 20) return a[n];
            let digit = n % 10;
            if (n < 100) return b[Math.floor(n / 10)] + (digit !== 0 ? " " + a[digit] : "");
            if (n < 1000) return a[Math.floor(n / 100)] + "Hundred " + (n % 100 !== 0 ? "and " + makeWords(n % 100) : "");
            return "";
        };

        let n = Math.floor(num);
        if (n === 0) return "Zero";
        let str = "";
        // Crores
        if (Math.floor(n / 10000000) > 0) {
            str += makeWords(Math.floor(n / 10000000)) + "Crore ";
            n %= 10000000;
        }
        // Lakhs
        if (Math.floor(n / 100000) > 0) {
            str += makeWords(Math.floor(n / 100000)) + "Lakh ";
            n %= 100000;
        }
        // Thousands
        if (Math.floor(n / 1000) > 0) {
            str += makeWords(Math.floor(n / 1000)) + "Thousand ";
            n %= 1000;
        }
        // Remaining
        str += makeWords(n);

        return str.trim() + " Rupees Only";
    };

    // Builds predictable A4 pages and uses empty table rows instead of blank gaps.
    const buildPoPages = (sourceMaterials) => {
        const rows = sourceMaterials.map((material, index) => ({ material, originalIndex: index }));
        const gstBreakdownRows = Object.keys(totals.gstGroups).length;
        const singlePageCapacity = Math.max(5, PDF_LAYOUT.maxRowsWithBottom - Math.max(0, gstBreakdownRows - 2));
        const multiPageFinalCapacity = Math.max(4, PDF_LAYOUT.maxRowsWithBottomOnMultiPage - Math.max(0, gstBreakdownRows - 2));
        const getFinalEmptyRows = (actualRows, capacity) => {
            const targetRows = Math.max(capacity, PDF_LAYOUT.finalPageTableRows - Math.max(0, gstBreakdownRows - 2));
            return Math.max(0, targetRows - actualRows);
        };

        if (rows.length <= singlePageCapacity) {
            return [{
                rows,
                emptyRows: getFinalEmptyRows(rows.length, singlePageCapacity),
                showBottomSections: true,
                startIndex: 0
            }];
        }

        const pages = [];
        let cursor = 0;

        while (rows.length - cursor > PDF_LAYOUT.maxRowsWithoutBottom) {
            const pageRows = rows.slice(cursor, cursor + PDF_LAYOUT.maxRowsWithoutBottom);

            pages.push({
                rows: pageRows,
                emptyRows: Math.max(0, PDF_LAYOUT.maxRowsWithoutBottom - pageRows.length),
                showBottomSections: false,
                startIndex: cursor
            });
            cursor += pageRows.length;
        }

        if (rows.length - cursor > multiPageFinalCapacity) {
            const pageRows = rows.slice(cursor);
            pages.push({
                rows: pageRows,
                emptyRows: Math.max(0, PDF_LAYOUT.maxRowsWithoutBottom - pageRows.length),
                showBottomSections: false,
                startIndex: cursor
            });
            cursor += pageRows.length;
        }

        const finalRows = rows.slice(cursor);
        pages.push({
            rows: finalRows,
            emptyRows: getFinalEmptyRows(finalRows.length, multiPageFinalCapacity),
            showBottomSections: true,
            startIndex: cursor
        });

        return pages;
    };

    const poPages = buildPoPages(materials);

    // ... Download PO PDF ...
    const handleDownloadPDF = async () => {
        const element = pdfRef.current;
        if (!element) return;

        setLoading(true);
        setIsPdfRendering(true);

        try {
            await new Promise(resolve => requestAnimationFrame(resolve));

            // Initialize A4 PDF
            const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();

            // Capture only fixed A4 page nodes so controls/actions never affect the PDF.
            const pages = element.querySelectorAll('.po-pdf-page');

            for (let i = 0; i < pages.length; i++) {
                const page = pages[i];

                // Hide UI elements in the clone/render
                const hidden = page.querySelectorAll('.no-print, button, i, select');
                hidden.forEach(el => el.style.display = 'none');

                try {
                    // 1. Capture current page at a controlled scale for sharp output without huge files.
                    const canvas = await html2canvas(page, {
                        scale: PDF_LAYOUT.captureScale,
                        useCORS: true,
                        backgroundColor: '#ffffff',
                        logging: false,
                        width: PDF_LAYOUT.previewWidth,
                        height: PDF_LAYOUT.previewHeight,
                        windowWidth: PDF_LAYOUT.previewWidth,
                    });

                    // 2. JPEG keeps the PO readable while keeping the file size reasonable.
                    const imgData = canvas.toDataURL('image/jpeg', PDF_LAYOUT.jpegQuality);

                    // 3. Add to PDF
                    if (i > 0) pdf.addPage();

                    // Fill the full A4 page
                    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
                } finally {
                    hidden.forEach(el => el.style.display = '');
                }
            }

            // 4. Save
            pdf.save(`PO_${form.po_number.replace(/\//g, '-')}.pdf`);

        } catch (error) {
            console.error('PDF generation failed:', error);
            alert('Error: Data overflow. Try reducing the number of rows per page.');
        } finally {
            setIsPdfRendering(false);
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50">
            <div className="bg-white w-[75%] p-6 rounded-xl shadow-xl overflow-auto max-h-[95vh]">

                <div className="flex justify-between mb-4">
                    <h2 className="text-lg font-bold">{mode === "create" ? "Purchase Order" : "Purchase Order Details"}</h2>
                    <Button lable="✕" onClick={onClose} className="py-1 px-2 rounded-xl text-lg font-bold hover:bg-gray-100 hover:text-red-700 hover:cursor-pointer" />
                </div>

                <form onSubmit={handleSubmit}>

                    {/* PDF AREA */}
                    <div ref={pdfRef} id="po-print-area" className="py-2 bg-white text-sm">
                        {poPages.map((poPage, pageIndex) => (
                            <div
                                key={pageIndex}
                                className="po-pdf-page bg-white mb-10 shadow-lg p-3 mx-auto border border-black overflow-hidden"
                                style={{ width: `${PDF_LAYOUT.previewWidth}px`, height: `${PDF_LAYOUT.previewHeight}px`, position: 'relative', boxSizing: 'border-box' }}>

                                {/* HEADER */}
                                <div className="pb-1">
                                    <div>
                                        <img
                                            className="w-[90%] h-20 m-auto object-contain"
                                            src={poLogo}
                                            alt="JRC Interiors"
                                            crossOrigin="anonymous"
                                        />
                                    </div>

                                    <h2 className="text-center font-bold text-sm">
                                        {form.po_status === "Revised" ? "PURCHASE ORDER (REVISED)" : "PURCHASE ORDER"}
                                    </h2>
                                </div>

                                <div className="border mx-5 relative" style={{ height: 'calc(100% - 126px)' }}>

                                    {/* --Top Information-- */}
                                    <div className="grid grid-cols-8 grid-rows-4 mb-1 text-xs">
                                        <div className="col-span-4 border-r border-b pl-1">
                                            <div>
                                                <label className="text-xs text-gray-500">To</label>
                                                {editable && !isPdfRendering ? (
                                                    <div ref={vendorDropdownRef} className="relative">
                                                        <input
                                                            type="text"
                                                            placeholder="Search Vendor"
                                                            value={
                                                                isVendorDropdownOpen
                                                                    ? vendorSearch
                                                                    : vendorList.find(
                                                                        v =>
                                                                            Number(v.vendor_id) ===
                                                                            Number(form.vendor_id)
                                                                    )?.vendorName || ""
                                                            }
                                                            className="input-line text-red-500 font-bold w-full"
                                                            onFocus={() => {
                                                                setIsVendorDropdownOpen(true);
                                                                setVendorSearch("");
                                                            }}
                                                            onChange={(e) => {
                                                                setVendorSearch(e.target.value);
                                                                setIsVendorDropdownOpen(true);
                                                            }}
                                                        />

                                                        {isVendorDropdownOpen && (
                                                            <div className="absolute z-200 top-full left-0 w-full mt-1 max-h-60 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-xl">
                                                                {filteredVendorList.length > 0 ? (
                                                                    filteredVendorList.map((vendor) => (
                                                                        <button
                                                                            key={vendor.vendor_id}
                                                                            type="button"
                                                                            onClick={() => handleVendorSelect(vendor)}
                                                                            className="block w-full px-3 py-2 text-left border-b border-gray-100 hover:bg-blue-50"
                                                                        >
                                                                            <div className="font-semibold text-gray-800 truncate">
                                                                                {vendor.vendorName}
                                                                            </div>

                                                                            {vendor.location && (
                                                                                <div className="text-xs text-gray-500 truncate">
                                                                                    {vendor.location}
                                                                                </div>
                                                                            )}
                                                                        </button>
                                                                    ))
                                                                ) : (
                                                                    <div className="px-3 py-4 text-center text-sm text-gray-500">
                                                                        No vendors found
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <p className="font-bold text-gray-800 px-2">
                                                        {vendorList.find(
                                                            v =>
                                                                Number(v.vendor_id) ===
                                                                Number(form.vendor_id)
                                                        )?.vendorName || "N/A"}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="col-span-2 col-start-5 border-b flex flex-col justify-evenly">
                                            <p className="pl-1 font-bold border-b border-b-gray-400">Purchase Order Number :</p>
                                            <p className="pl-1">{form.po_number}</p>
                                        </div>

                                        <div className="col-start-7 border-b border-x flex flex-col justify-evenly">
                                            <p className="pl-1 font-bold border-b border-b-gray-400">Dated :</p>
                                            <p className="pl-1 font-bold">Order Placed By :</p>
                                        </div>

                                        <div className="col-start-8 border-b flex flex-col justify-evenly">
                                            <p className="pl-1 border-b border-b-gray-400">{new Date().toLocaleDateString()}</p>
                                            {editable && !isPdfRendering ? (
                                                <select
                                                    name="order_placed_by"
                                                    value={form.order_placed_by || ""}
                                                    className="outline-none text-red-500 font-medium"
                                                    onChange={(e) =>
                                                        setForm(prev => ({
                                                            ...prev,
                                                            order_placed_by: e.target.value
                                                        }))
                                                    }
                                                >
                                                    <option value="">Select Person</option>

                                                    {projectContactsList.map((person) => (
                                                        <option
                                                            key={person.contact_id || `${person.type}-${person.name}`}
                                                            value={person.name}
                                                        >
                                                            {person.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <p className="pl-1">
                                                    {form.order_placed_by || "N/A"}
                                                </p>
                                            )}
                                        </div>

                                        <div className="col-span-4 row-start-2 border-r">
                                            <div className="m-1">
                                                <p>
                                                    {vendorList.find(
                                                        (v) => v.vendor_id === Number(form.vendor_id || "")
                                                    )?.location || "N/A"
                                                    }
                                                </p>
                                            </div>
                                        </div>

                                        <div className="col-span-2 col-start-5 row-start-2 flex flex-col justify-evenly">
                                            <p className="pl-1 text-xs font-bold border-b border-b-gray-400">Contact Person</p>
                                            <p className="pl-1 text-xs font-bold">Contact Person Number</p>
                                        </div>

                                        <div className="col-span-1 col-start-7 row-start-2 border-l flex flex-col justify-evenly">
                                            <p className="pl-1 border-b border-b-gray-400">
                                                {projectData?.contacts?.primaryContactPerson?.name || "N/A"}
                                            </p>

                                            <p className="pl-1">
                                                {projectData?.contacts?.primaryContactPerson?.phone || "N/A"}
                                            </p>
                                        </div>

                                        <div className="col-span-1 col-start-8 row-start-2 border-l flex flex-col justify-evenly">
                                            <p className="pl-1 border-b border-b-gray-400">
                                                {projectData?.contacts?.secondaryContactPerson?.name || "N/A"}
                                            </p>

                                            <p className="pl-1">
                                                {projectData?.contacts?.secondaryContactPerson?.phone || "N/A"}
                                            </p>
                                        </div>

                                        <div className="col-span-4 row-start-3 border-y border-r">
                                            <div className="pl-1">
                                                <p className="font-bold">Billing Address :</p>
                                                <p>{form.billing_address || "N/A"}</p>
                                            </div>
                                        </div>

                                        <div className="col-span-4 col-start-5 row-start-3 border-y">
                                            <div className="pl-1">
                                                <p className="font-bold">Delivery Address :</p>
                                                <p>{projectData?.address || "N/A"}</p>
                                            </div>
                                        </div>

                                        <div className="row-start-4 border-r">
                                            <p className="pl-1 border-b font-bold">PH :</p>
                                            <p className="pl-1 border-b font-bold">GSTIN/UIN :</p>
                                            <p className="pl-1 border-b font-bold">Email :</p>
                                        </div>

                                        <div className="col-span-3 row-start-4 border-r">
                                            <p className="pl-2 border-b">-</p>

                                            <div className="relative w-full">
                                                {editable && !isPdfRendering ? (
                                                    <>
                                                        {/* Selected GST - ONLY GST NUMBER */}
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsGSTDropdownOpen(prev => !prev)}
                                                            className={`w-full flex items-center justify-between pl-2 pr-2 outline-none text-left font-bold ${!form.billing_gst
                                                                ? "text-red-500"
                                                                : "text-red-600"
                                                                }`}
                                                        >
                                                            <span className={!form.billing_gst ? "text-red-500" : ""}>
                                                                {form.billing_gst || "Select GST *"}
                                                            </span>

                                                            <i className={`fa-solid ${isGSTDropdownOpen ? "fa-chevron-up" : "fa-chevron-down"} text-xs`}></i>
                                                        </button>

                                                        {/* Dropdown List */}
                                                        {isGSTDropdownOpen && (
                                                            <div className="no-print absolute z-100 top-full left-0 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
                                                                {companyGSTList.map((gst) => (
                                                                    <button
                                                                        key={gst.gst_id}
                                                                        type="button"
                                                                        onClick={() => handleBillingGSTChange(gst.gst_id)}
                                                                        className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-gray-100"
                                                                    >
                                                                        <div className="font-semibold text-gray-800">{gst.state}</div>
                                                                        <div className="text-xs text-gray-500">{gst.gstin}</div>
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    /* View/PDF → ONLY GST NUMBER */
                                                    <p className="pl-2">{form.billing_gst || "-"}</p>
                                                )}
                                            </div>

                                            <p className="pl-2 border-y">-</p>
                                        </div>

                                        <div className="col-span-4 col-start-5 row-start-4 border-b flex items-center">
                                            <div className="flex items-center gap-1 pl-1">
                                                <p className="text-xs font-bold">Project :</p>
                                                <div>
                                                    {(isReadOnly || selectedRequest || isPdfRendering) ? (
                                                        <p className="font-bold text-gray-800">
                                                            {projectData?.projectName || "N/A"}
                                                        </p>
                                                    ) : (
                                                        <div ref={projectDropdownRef} className="relative w-full">
                                                            <input
                                                                type="text"
                                                                placeholder="Search Project"
                                                                value={
                                                                    isProjectDropdownOpen
                                                                        ? projectSearch
                                                                        : projectList.find(
                                                                            p =>
                                                                                Number(p.project_id) ===
                                                                                Number(form.project_id)
                                                                        )?.projectName || ""
                                                                }
                                                                className="w-full outline-none text-red-500 font-bold"
                                                                onFocus={() => {
                                                                    setIsProjectDropdownOpen(true);
                                                                    setProjectSearch("");
                                                                }}
                                                                onChange={(e) => {
                                                                    setProjectSearch(e.target.value);
                                                                    setIsProjectDropdownOpen(true);
                                                                }}
                                                            />

                                                            {isProjectDropdownOpen && (
                                                                <div className="absolute z-200 top-full left-0 w-90 max-w-[50vw] mt-1 max-h-[40vh] overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-xl">
                                                                    {filteredProjectList.length > 0 ? (
                                                                        filteredProjectList.map((project) => (
                                                                            <button
                                                                                key={project.project_id}
                                                                                type="button"
                                                                                onClick={() => handleProjectSelect(project)}
                                                                                className="block w-full px-3 py-2 text-left border-b border-gray-100 hover:bg-blue-50"
                                                                            >
                                                                                <div className="font-semibold text-gray-800 truncate">
                                                                                    {project.projectName}
                                                                                </div>

                                                                                <div className="flex gap-2 text-xs text-gray-500">
                                                                                    {project.projectCode && (
                                                                                        <span>{project.projectCode}</span>
                                                                                    )}

                                                                                    {project.clientName && (
                                                                                        <span className="truncate">
                                                                                            • {project.clientName}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </button>
                                                                        ))
                                                                    ) : (
                                                                        <div className="px-3 py-4 text-center text-sm text-gray-500">
                                                                            No projects found
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Material Table */}
                                    <table className="w-full text-xs">
                                        <thead>
                                            <tr className="bg-gray-200">
                                                <th className="border p-2">S.No</th>
                                                <th className="border p-2">Description</th>
                                                <th className="border p-2">Unit</th>
                                                <th className="border p-2">Qty</th>
                                                <th className="border p-2">Rate</th>
                                                <th className="border p-2">Disc %</th>
                                                <th className="border p-2">GST %</th>
                                                <th className="border p-2">Amount</th>

                                                {!selectedRequest && !isReadOnly && !isPdfRendering && (
                                                    <th className="no-print flex justify-center p-5 items-center">
                                                        <i className="fa-solid fa-ellipsis"></i>
                                                    </th>
                                                )}

                                            </tr>
                                        </thead>

                                        <tbody>
                                            {poPage.rows.map(({ material: m, originalIndex }) => (
                                                <tr key={originalIndex} className="border border-b-gray-300 border-r-gray-100" style={{ height: `${PDF_LAYOUT.rowHeight}px`, breakInside: 'avoid' }}>
                                                    <td className="w-[5%] text-center">{originalIndex + 1}</td>

                                                    <td className="w-[46.3%] text-center">
                                                        {editable && !isPdfRendering ? (
                                                            <div
                                                                ref={materialDropdownRef}
                                                                className="relative w-full flex justify-center"
                                                            >
                                                                {/* Material Search Input */}
                                                                <input
                                                                    type="text"
                                                                    placeholder="Search Material"
                                                                    value={activeMaterialRow === originalIndex ? materialSearch : m.material || ""}
                                                                    className="w-3/4 border-b border-gray-400 p-1 outline-none hover:border-gray-600 focus:border-blue-500 text-red-500 font-bold text-center"
                                                                    ref={(el) => {
                                                                        materialInputRefs.current[`${originalIndex}-material`] = el;
                                                                    }}
                                                                    onFocus={() => {
                                                                        setActiveMaterialRow(originalIndex);
                                                                        setMaterialSearch("");
                                                                    }}
                                                                    onChange={(e) => {
                                                                        setActiveMaterialRow(originalIndex);
                                                                        setMaterialSearch(e.target.value);
                                                                    }}

                                                                    onKeyDown={async (e) => {
                                                                        if (e.key !== "Enter") {
                                                                            return;
                                                                        }

                                                                        e.preventDefault();
                                                                        e.stopPropagation();

                                                                        const searchValue = materialSearch.trim();

                                                                        if (!searchValue) {
                                                                            return;
                                                                        }

                                                                        // Check exact existing material
                                                                        const existingMaterial =
                                                                            materialMasterList.find(
                                                                                item =>
                                                                                    item.material_name
                                                                                        ?.trim()
                                                                                        .toLowerCase() ===
                                                                                    searchValue.toLowerCase()
                                                                            );

                                                                        if (existingMaterial) {
                                                                            handleMaterialSelect(
                                                                                originalIndex,
                                                                                existingMaterial
                                                                            );
                                                                            return;
                                                                        }

                                                                        // Material doesn't exist → create it
                                                                        await handleCreateMaterialDirectly(
                                                                            originalIndex
                                                                        );
                                                                    }}
                                                                />

                                                                {/* Material Dropdown */}
                                                                {activeMaterialRow === originalIndex && (
                                                                    <div
                                                                        className="absolute z-100 top-full left-1/2 -translate-x-1/2 mt-1 w-[90%] max-h-64 overflow-y-auto overflow-x-hidden rounded-lg border border-gray-200 bg-white shadow-xl text-left"
                                                                    >
                                                                        {filteredMaterialMasterList.length > 0 ? (
                                                                            filteredMaterialMasterList.map((item) => (
                                                                                <button
                                                                                    key={item.material_id}
                                                                                    type="button"
                                                                                    onClick={() => handleMaterialSelect(originalIndex, item)}
                                                                                    className="block w-full min-w-0 overflow-hidden border-b border-gray-100 px-3 py-2 text-left hover:bg-blue-50"
                                                                                >
                                                                                    <div className="truncate font-semibold text-gray-800">
                                                                                        {item.material_name}
                                                                                    </div>

                                                                                    <div className="mt-0.5 text-[10px] text-gray-500">
                                                                                        {item.material_category || "No category"}
                                                                                    </div>
                                                                                </button>
                                                                            ))
                                                                        ) : (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleCreateMaterialDirectly(originalIndex)}
                                                                                disabled={creatingMaterialRow === originalIndex}
                                                                                className="block w-full px-3 py-3 text-left hover:bg-blue-50 disabled:opacity-60"
                                                                            >
                                                                                <div className="font-semibold text-blue-600">
                                                                                    {creatingMaterialRow === originalIndex
                                                                                        ? "Creating material..."
                                                                                        : `+ Create "${materialSearch.trim()}"`}
                                                                                </div>

                                                                                {creatingMaterialRow !== originalIndex && (
                                                                                    <div className="mt-1 text-[10px] text-gray-500">
                                                                                        Press Enter to create • Category: None
                                                                                    </div>
                                                                                )}
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span>{m.material}</span>
                                                        )}
                                                    </td>

                                                    <td className="w-[8.33%] text-center">
                                                        {editable && !isPdfRendering ? (
                                                            <div
                                                                ref={unitDropdownRef}
                                                                className="relative w-full flex justify-center"
                                                            >

                                                                {/* Unit Search Input */}
                                                                <input
                                                                    type="text"
                                                                    placeholder="Search Unit"
                                                                    value={activeUnitRow === originalIndex ? unitSearch : m.unit || ""}
                                                                    className="w-full border-b border-gray-400 p-1 outline-none hover:border-gray-600 focus:border-blue-500 text-red-500 font-bold text-center"
                                                                    ref={(el) => {
                                                                        materialInputRefs.current[`${originalIndex}-unit`] = el;
                                                                    }}
                                                                    onFocus={() => {
                                                                        setActiveUnitRow(originalIndex);

                                                                        // Empty search = show complete unit list
                                                                        setUnitSearch("");
                                                                    }}
                                                                    onChange={(e) => {
                                                                        setActiveUnitRow(originalIndex);
                                                                        setUnitSearch(e.target.value);
                                                                    }}

                                                                    onKeyDown={async (e) => {
                                                                        if (e.key !== "Enter") return;

                                                                        e.preventDefault();

                                                                        const typedUnit = unitSearch.trim();

                                                                        if (!typedUnit) return;

                                                                        // Check if exact unit already exists
                                                                        const existingUnit = unitMasterList.find(
                                                                            item =>
                                                                                String(item.material_unit || "")
                                                                                    .trim()
                                                                                    .toLowerCase() === typedUnit.toLowerCase()
                                                                        );

                                                                        if (existingUnit) {
                                                                            handleUnitSelect(originalIndex, existingUnit);

                                                                            return;
                                                                        }

                                                                        // Unit doesn't exist → create it
                                                                        await handleCreateUnitDirectly(originalIndex);
                                                                    }}
                                                                />

                                                                {/* Unit Dropdown */}
                                                                {activeUnitRow === originalIndex && (
                                                                    <div className="absolute z-100 top-full left-1/2 -translate-x-1/2 mt-1 min-w-55 max-h-64 overflow-y-auto overflow-x-hidden rounded-lg border border-gray-200 bg-white shadow-xl text-left">
                                                                        {filteredUnitMasterList.length > 0 ? (
                                                                            filteredUnitMasterList.map((item) => (
                                                                                <button
                                                                                    key={item.material_unit_id}
                                                                                    type="button"
                                                                                    onClick={() => handleUnitSelect(originalIndex, item)}
                                                                                    className="block w-full min-w-0 overflow-hidden border-b border-gray-100 px-3 py-2 text-left hover:bg-blue-50"
                                                                                >
                                                                                    <div className="truncate font-semibold text-gray-800">
                                                                                        {item.material_unit}
                                                                                    </div>
                                                                                </button>
                                                                            ))
                                                                        ) : (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleCreateUnitDirectly(originalIndex)}
                                                                                disabled={creatingUnitRow === originalIndex}
                                                                                className="block w-full px-3 py-3 text-left hover:bg-blue-50 disabled:opacity-60"
                                                                            >
                                                                                <div className="font-semibold text-blue-600">
                                                                                    {creatingUnitRow === originalIndex
                                                                                        ? "Creating unit..."
                                                                                        : `+ Create "${unitSearch.trim()}"`}
                                                                                </div>

                                                                                {creatingUnitRow !== originalIndex && (
                                                                                    <div className="mt-1 text-[10px] text-gray-500">
                                                                                        Press Enter to create unit
                                                                                    </div>
                                                                                )}
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span>{m.unit}</span>
                                                        )}
                                                    </td>

                                                    <td className="w-[8.33%] text-center">
                                                        {editable && !isPdfRendering ? (
                                                            <input
                                                                ref={(el) => {
                                                                    materialInputRefs.current[`${originalIndex}-qty`] = el;
                                                                }}
                                                                type="text"
                                                                placeholder="Enter Quantity"
                                                                className="w-full border-b border-gray-400 p-1 outline-none hover:border-gray-600 text-red-500 font-bold text-center"
                                                                value={m.qty}
                                                                onChange={(e) => handleMaterialChange(originalIndex, "qty", e.target.value)}
                                                                onBlur={() => { commitQtyExpression(originalIndex); }}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") {
                                                                        e.preventDefault();
                                                                        commitQtyExpression(originalIndex);
                                                                        focusMaterialField(originalIndex, "rate");
                                                                    }
                                                                }}
                                                            />
                                                        ) : (
                                                            <span>{m.qty}</span>
                                                        )}
                                                    </td>

                                                    <td className="w-[8.33%] text-center">
                                                        {editable && !isPdfRendering ? (
                                                            <input
                                                                ref={(el) => {
                                                                    materialInputRefs.current[`${originalIndex}-rate`] = el;
                                                                }}
                                                                type="text"
                                                                placeholder="Enter Rate"
                                                                className="w-full border-b border-gray-400 p-1 outline-none hover:border-gray-600 text-red-500 font-bold text-center"
                                                                value={m.rate}
                                                                onChange={(e) => handleMaterialChange(originalIndex, "rate", e.target.value)}
                                                                onBlur={() => { commitRateExpression(originalIndex); }}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") {
                                                                        e.preventDefault();
                                                                        commitRateExpression(originalIndex);
                                                                        focusMaterialField(originalIndex, "discount");
                                                                    }
                                                                }}
                                                                disabled={isReadOnly}
                                                            />
                                                        ) : (
                                                            <span>{m.rate}</span>
                                                        )}
                                                    </td>

                                                    <td className="w-[8.33%] text-center">
                                                        {editable && !isPdfRendering ? (
                                                            <input
                                                                ref={(el) => {
                                                                    materialInputRefs.current[`${originalIndex}-discount`] = el;
                                                                }}
                                                                type="text"
                                                                placeholder="Enter Discount"
                                                                className="w-full border-b border-gray-400 p-1 outline-none hover:border-gray-600 text-red-500 font-bold text-center"
                                                                onChange={(e) => handleMaterialChange(originalIndex, "discount", e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") {
                                                                        e.preventDefault();
                                                                        focusMaterialField(originalIndex, "gst");
                                                                    }
                                                                }}
                                                                disabled={isReadOnly}
                                                                value={m.discount}
                                                            />
                                                        ) : (
                                                            <span>{m.discount}</span>
                                                        )}
                                                    </td>

                                                    <td className="w-[8.33%] text-center">
                                                        {editable && !isPdfRendering ? (
                                                            <input
                                                                ref={(el) => {
                                                                    materialInputRefs.current[`${originalIndex}-gst`] = el;
                                                                }}
                                                                type="text"
                                                                placeholder="Enter GST"
                                                                className="w-full border-b border-gray-400 p-1 outline-none hover:border-gray-600 text-red-500 font-bold text-center"
                                                                onChange={(e) => handleMaterialChange(originalIndex, "gst", e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") {
                                                                        e.preventDefault();
                                                                        handleAddRow();
                                                                    }
                                                                }}
                                                                disabled={isReadOnly}
                                                                value={m.gst}
                                                            />
                                                        ) : (
                                                            <span>{m.gst}</span>
                                                        )}
                                                    </td>

                                                    <td className="w-[8.33%] text-center">
                                                        ₹ {(
                                                            (evaluateExpression(m.qty) ?? 0) *
                                                            (evaluateExpression(m.rate) || 0)
                                                        ).toFixed(2)}
                                                    </td>

                                                    {!selectedRequest && !isReadOnly && !isPdfRendering && (
                                                        <td className="no-print border-none">
                                                            <Button onClick={() => handleDeleteRow(originalIndex)} className="text-red-600 rounded-lg hover:cursor-pointer" icon={<i className="fa-solid fa-xmark fa-2xl"></i>} />
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                            {poPage.showBottomSections && !selectedRequest && !isReadOnly && !isPdfRendering && (
                                                <tr className="no-print">
                                                    <td colSpan={9} className="py-2 text-center">
                                                        <Button lable="+ Add New Row" type="button" onClick={handleAddRow} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 hover:cursor-pointer" />
                                                    </td>
                                                </tr>
                                            )}
                                            {Array.from({ length: poPage.emptyRows }).map((_, i) => (
                                                <tr key={`empty-${pageIndex}-${i}`} className="border border-b-gray-300 border-r-gray-100" style={{ height: `${PDF_LAYOUT.rowHeight}px`, breakInside: 'avoid' }}>
                                                    <td className="w-[5%]">&nbsp;</td>
                                                    <td className="w-[46.3%]">&nbsp;</td>
                                                    <td className="w-[8.33%]">&nbsp;</td>
                                                    <td className="w-[8.33%]">&nbsp;</td>
                                                    <td className="w-[8.33%]">&nbsp;</td>
                                                    <td className="w-[8.33%]">&nbsp;</td>
                                                    <td className="w-[8.33%]">&nbsp;</td>
                                                    <td className="w-[8.33%]">&nbsp;</td>
                                                    {!selectedRequest && !isReadOnly && !isPdfRendering && <td className="no-print border-none">&nbsp;</td>}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    {/* Calculation Part */}
                                    {poPage.showBottomSections && (
                                        <div>
                                            <div className="flex flex-col justify-between mt-4 text-xs">
                                                <div className="flex justify-end pr-5">
                                                    <div className="w-72 space-y-1 p-2 text-xs">
                                                        {!isReadOnly && !isPdfRendering && (
                                                            <Button lable="+ Add Other Charge" type="button" onClick={() => setOpenExtraChargeModel(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg w-full hover:bg-blue-700 hover:cursor-pointer" />
                                                        )}

                                                        <div className="flex justify-between">
                                                            <span>Total Amount</span>
                                                            <span>₹ {subtotal.toFixed(2)}</span>
                                                        </div>

                                                        {extraChargeList.map((charge, idx) => (
                                                            <div key={idx} className="flex justify-between items-center">
                                                                <span>{charge.category}</span>
                                                                <span className="flex items-center gap-2">
                                                                    ₹ {Number(charge.amount).toFixed(2)}
                                                                    {!isReadOnly && !isPdfRendering && (
                                                                        <i
                                                                            className="fa-solid fa-xmark text-red-600 hover:cursor-pointer no-print"
                                                                            onClick={() => handleDeleteExtraCharge(idx)}
                                                                        ></i>
                                                                    )}
                                                                </span>
                                                            </div>
                                                        ))}

                                                        <div className="flex justify-between">
                                                            <span>Taxable Amount</span>
                                                            <span>₹ {taxableAmount.toFixed(2)}</span>
                                                        </div>

                                                        <div className="flex justify-between">
                                                            <span>CGST</span>
                                                            <span>₹ {(totalGst / 2).toFixed(2)}</span>
                                                        </div>

                                                        <div className="flex justify-between">
                                                            <span>SGST</span>
                                                            <span>₹ {(totalGst / 2).toFixed(2)}</span>
                                                        </div>

                                                        <div className="flex justify-between font-bold border-t pt-2 text-xs">
                                                            <span>Total</span>
                                                            <span>₹ {(grandTotal).toFixed(2)}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* AMOUNT IN WORDS */}
                                                <div className="mt-4 text-xs px-3">
                                                    <p>Chargeable Amount in Words :</p>
                                                    <p><b>{numberToWords(grandTotal)}</b></p>
                                                </div>

                                                {/* Taxable Value Breakdown */}
                                                <div className="mt-4 text-xs border-t pt-3">
                                                    {Object.keys(totals.gstGroups).length > 0 ? (
                                                        <>
                                                            <p className="font-bold mb-2 px-3">Taxable Value Breakdown:</p>

                                                            <table className="w-full text-center text-xs">
                                                                <thead>
                                                                    <tr className="bg-gray-200">
                                                                        <th className="border-y p-1">Taxable Value</th>
                                                                        <th className="border p-1">CGST %</th>
                                                                        <th className="border p-1">CGST Amt</th>
                                                                        <th className="border p-1">SGST %</th>
                                                                        <th className="border p-1">SGST Amt</th>
                                                                        <th className="border-y p-1">Total GST</th>
                                                                    </tr>
                                                                </thead>

                                                                <tbody>
                                                                    {Object.entries(totals.gstGroups).map(([gst, val], i) => {
                                                                        const cgstRate = Number(gst) / 2
                                                                        const sgstRate = Number(gst) / 2

                                                                        const cgstAmt = val.gstAmount / 2
                                                                        const sgstAmt = val.gstAmount / 2

                                                                        return (
                                                                            <tr key={i}>
                                                                                <td className="border-y p-1">
                                                                                    ₹ {val.taxable.toFixed(2)}
                                                                                </td>

                                                                                <td className="border p-1">
                                                                                    {cgstRate}%
                                                                                </td>

                                                                                <td className="border p-1">
                                                                                    ₹ {cgstAmt.toFixed(2)}
                                                                                </td>

                                                                                <td className="border p-1">
                                                                                    {sgstRate}%
                                                                                </td>

                                                                                <td className="border p-1">
                                                                                    ₹ {sgstAmt.toFixed(2)}
                                                                                </td>

                                                                                <td className="border-y p-1">
                                                                                    ₹ {val.gstAmount.toFixed(2)}
                                                                                </td>
                                                                            </tr>
                                                                        )
                                                                    })}
                                                                </tbody>

                                                                <tfoot>
                                                                    <tr className="font-bold bg-gray-100">
                                                                        <td className="border-y p-1">
                                                                            ₹ {taxableAmount.toFixed(2)}
                                                                        </td>
                                                                        <td className="border p-1">—</td>
                                                                        <td className="border p-1">
                                                                            ₹ {(totalGst / 2).toFixed(2)}
                                                                        </td>
                                                                        <td className="border p-1">—</td>
                                                                        <td className="border p-1">
                                                                            ₹ {(totalGst / 2).toFixed(2)}
                                                                        </td>
                                                                        <td className="border-y p-1">
                                                                            ₹ {(totalGst).toFixed(2)}
                                                                        </td>
                                                                    </tr>
                                                                </tfoot>
                                                            </table>
                                                        </>
                                                    ) : (
                                                        <p className="italic px-3 text-gray-500">No GST applicable for this order.</p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Terms & Conditions */}
                                            <div className="absolute bottom-3 left-3 right-3">
                                                <div className="mb-1 font-bold text-blue-900 text-xs px-3 italic">
                                                    NOTE : REQUIRED MTC REPORT
                                                </div>

                                                <div className="px-3 text-xs">
                                                    <p className="font-bold">Terms of Delivery:</p>
                                                    <ul className="list-decimal ml-5">
                                                        <li>Please attached PO Copy & Site Sign challan copy along with the invoice & kindly mentioned our GST in your invoice.</li>
                                                        <li>Please deliver above material at above given site address asap.</li>
                                                        <li>Kindly mention proper site name and address in your challan.</li>
                                                        <li>E-way Bill Applicable.</li>
                                                    </ul>
                                                </div>

                                                {/* SIGNATURE */}
                                                <div className="grid grid-cols-4 text-xs text-center border-t pt-2">
                                                    <div>
                                                        <p className="mt-6">____________________</p>
                                                        <p>Prepared By</p>
                                                        <p>{form.prepared_by}</p>
                                                    </div>

                                                    <div>
                                                        <p className="mt-6">____________________</p>
                                                        <p>Checked By</p>
                                                        <p>Sangita Ranjavan</p>
                                                    </div>

                                                    <div>
                                                        <p className="mt-6">____________________</p>
                                                        <p>Approved By</p>
                                                        <p>Sunil Bishnoi</p>
                                                    </div>

                                                    <div>
                                                        <p className="mt-6">____________________</p>
                                                        <p>Approved By</p>
                                                        <p>SIGNATORY</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="absolute bottom-2 left-8 right-8 grid grid-cols-3 items-center text-[10px] text-gray-400">
                                    <span></span>
                                    <p className="text-center">This is a Computer Generated Purchase Order</p>
                                    <p className="text-right text-gray-500">Page {pageIndex + 1} of {poPages.length}</p>
                                </div>
                            </div>
                        ))}

                        {/* ACTIONS */}
                        <div className="flex justify-end gap-3 no-print">
                            {mode === "view" && !isEditing && (
                                <>
                                    <Button lable={loading ? "Generating..." : "Download PDF"} icon={<i className="fa-solid fa-download"></i>} type="button" onClick={handleDownloadPDF} className="bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-2 hover:cursor-pointer hover:bg-blue-700" disabled={loading} />
                                    {form.po_status === "Approved" && canEditPurchaseOrders && (
                                        <Button lable="Revise PO" type="button" onClick={handleReviseClick} className="bg-orange-500 text-white text-xs px-4 py-2 rounded-lg hover:bg-orange-600 hover:cursor-pointer" />
                                    )}
                                </>
                            )}

                            {(mode === "create" || isEditing) ? (
                                <Button lable={isEditing ? "Save Revision" : "Create PO"} type="submit" className="bg-green-600 text-white text-xs px-4 py-2 rounded-lg hover:cursor-pointer hover:bg-green-700" />
                            ) : (
                                <>
                                    {canApprovePurchaseOrders && form.po_status !== "Approved" && form.po_status !== "Revised" && (
                                        <>
                                            <Button lable="Approve" type="button" onClick={() => handlePOStatusUpdate("Approved")} className="bg-green-600 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:cursor-pointer hover:bg-green-700" disabled={loading || form.po_status === "Approved"} />
                                            <Button lable="Reject" type="button" onClick={() => handlePOStatusUpdate("Rejected")} className="bg-red-600 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:cursor-pointer hover:bg-red-700" disabled={loading || form.po_status === "Rejected"} />
                                            <Button lable="Hold" type="button" onClick={() => handlePOStatusUpdate("Hold")} className="bg-yellow-600 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:cursor-pointer hover:bg-yellow-700" disabled={loading || form.po_status === "Hold"} />
                                        </>
                                    )}
                                </>
                            )}

                            <Button lable="Close" type="button" onClick={onClose} className="bg-gray-200 text-xs font-semibold px-4 py-2 rounded-lg hover:cursor-pointer hover:bg-gray-300" />
                        </div>
                    </div>
                </form>
            </div >

            {openExtraChargeModel && (
                <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50">
                    <div className="bg-white w-[30%] p-6 text-xs rounded-xl shadow-xl overflow-auto max-h-fit">
                        <div className="flex justify-end">
                            <Button icon={<i className="fa-solid text-2xl fa-xmark"></i>} onClick={() => setOpenExtraChargeModel(false)} className="px-2 py-1 text-xs rounded-lg hover:bg-gray-100 hover:text-red-700 hover:cursor-pointer" />
                        </div>
                        <h2 className="text-center font-bold text-base mb-10">Add Extra Charge</h2>

                        <div className="flex justify-between mb-5 px-15">
                            <label className="font-bold">Charge Category</label>
                            <select name="extraChargeCategory" value={extraCharges.extraChargeCategory} onChange={(e) => setExtraCharges({ ...extraCharges, extraChargeCategory: e.target.value })} >
                                <option value="">Select Category</option>
                                <option name="Transport" value="Transport">Transport</option>
                                <option name="Cartage" value="Cartage">Cartage</option>
                                <option name="Loading/Shifting" value="Loading/Shifting">Loading/Shifting</option>
                                <option name="Freight Charge" value="Freight Charge">Freight Charge</option>
                                <option name="Other" value="Other">Other</option>
                            </select>
                        </div>

                        <div className="flex justify-between mb-5 px-15">
                            <label className="font-bold">Charge Amount</label>
                            <input
                                type="text"
                                name="extraChargeAmount"
                                value={extraCharges.extraChargeAmount}
                                onChange={(e) => setExtraCharges({ ...extraCharges, extraChargeAmount: e.target.value })}
                                className="w-3/7 border-b border-gray-600 outline-none hover:border-gray-600 text-center"
                            />
                        </div>

                        <div className="flex justify-between mb-5 px-15">
                            <label className="font-bold">GST %</label>
                            <input
                                type="text"
                                name="extraChargeGst"
                                value={extraCharges.extraChargeGst}
                                onChange={(e) => setExtraCharges({ ...extraCharges, extraChargeGst: e.target.value })}
                                className="w-3/7 border-b border-gray-600 outline-none hover:border-gray-600 text-center"
                            />
                        </div>

                        <div className="flex justify-around px-15 py-6">
                            <label className="font-bold pt-1">GST Amount</label>
                            <p className="pt-1">₹ {extraChargeTotalGst.toFixed(2)}</p>
                        </div>

                        <div className="flex justify-around mb-5 px-15">
                            <label className="font-bold pt-1">Total Amount</label>
                            <p className="pt-1">₹ {extraChargeTotalAmount.toFixed(2)}</p>
                        </div>

                        <div className="flex justify-end">
                            <Button lable="Add Charge" type="button" onClick={submitExtChargeModel} className="flex items-center justify-center py-2 px-6 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-800 hover:cursor-pointer transition" />
                        </div>
                    </div>
                </div>
            )}
        </div >
    )
}

export default PurchaseOrderForm
