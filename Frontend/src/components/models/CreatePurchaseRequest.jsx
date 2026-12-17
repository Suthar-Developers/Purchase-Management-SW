import { useEffect, useState, useRef } from "react"
import { fetchProjects } from "../../api/projectApi"
import { createPurchaseRequest, fetchNextPRNumber } from "../../api/purchaseRequestApi"
import AddMaterials from "./AddMaterials"
import Button from "../common/Button"

const CreatePurchaseRequest = ({ onBack, onSave }) => {

  const [prNumber, setPrNumber] = useState("");
  const [isPRNumberLoading, setIsPRNumberLoading] = useState(true);
  const [previewError, setPreviewError] = useState("");
  const [previewRefresh, setPreviewRefresh] = useState(0);
  const [materials, setMaterials] = useState([])
  const [isSaving, setIsSaving] = useState(false)
  const savingRef = useRef(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [projects, setProjects] = useState([])
  const [form, setForm] = useState({
    project_id: "",
    contactPerson: "",
    contactInfo: "",
    requestStatus: "Requested"
  });

  useEffect(() => {
    let cancelled = false;

    const getNextPRNumber = async () => {
      setIsPRNumberLoading(true);
      setPreviewError("");
      setPrNumber("");

      try {
        const data = await fetchNextPRNumber();

        if (typeof data?.pr_number !== "string" || !data.pr_number.trim()) {
          throw new Error("Invalid PR number response");
        }

        if (!cancelled) {
          setPrNumber(data.pr_number);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Error fetching PR number:", error);
          setPreviewError("Unable to load the PR number. Retry or save to generate it.");
        }
      } finally {
        if (!cancelled) {
          setIsPRNumberLoading(false);
        }
      }
    };

    getNextPRNumber();

    return () => {
      cancelled = true;
    };
  }, [previewRefresh]);

  const getProjects = async () => {
    try {
      const data = await fetchProjects();

      setProjects(data)
    } catch (error) {
      console.error(error)
    }
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;

    if (!form.project_id) {
      return alert("Please select a project");
    }

    if (materials.length === 0) {
      return alert("Please add at least one material");
    }

    savingRef.current = true;
    setIsSaving(true);

    try {
      const data = await createPurchaseRequest({ ...form, materials });

      const message = data?.message || "Purchase request created successfully.";
      alert(data?.pr_number ? `${message}\nPR No.: ${data.pr_number}` : message);

      setForm({
        project_id: "",
        contactPerson: "",
        contactInfo: "",
        requestStatus: "Requested"
      });
      setMaterials([]);
      onBack()
    } catch (error) {
      console.error(error)
      alert(error.response?.data?.message || "Error while creating purchase request")
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  useEffect(() => {
    getProjects()
  }, [])

  return (
    <div className="w-full h-full bg-slate-200 p-4">
      <div className="bg-white rounded-2xl shadow-2xl h-full flex flex-col">
        <div className="px-6 py-4 border-b flex justify-between items-center">
          <h1 className="text-sm font-semibold text-gray-700">
            Create Purchase Request
          </h1>
        </div>

        {/* FORM */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <label
                htmlFor="pr-number"
                className="text-xs text-gray-500"
              >
                PR Number
              </label>

              <div className="relative">
                <input
                  id="pr-number"
                  type="text"
                  value={prNumber}
                  placeholder={
                    isPRNumberLoading
                      ? "Generating..."
                      : previewError
                        ? "Preview unavailable"
                        : "Assigned on save"
                  }
                  readOnly
                  aria-describedby="pr-number-help"
                  className="input-line bg-slate-50 pr-8 font-semibold text-indigo-600"
                />
                <button
                  type="button"
                  title="Refresh next PR number"
                  aria-label="Refresh next PR number"
                  disabled={isPRNumberLoading || isSaving}
                  onClick={() => setPreviewRefresh((prev) => prev + 1)}
                  className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-50"
                >
                  <i className={`fa-solid fa-rotate-right text-xs ${isPRNumberLoading ? "fa-spin" : ""}`} aria-hidden="true" />
                </button>
              </div>
              <p id="pr-number-help" role="status" className={`mt-1 text-[10px] ${previewError ? "text-rose-600" : "text-slate-500"}`}>
                {previewError || "Preview only. Final number is assigned on save."}
              </p>
            </div>

            <div>
              <label className="text-xs text-gray-500">Project</label>
              <select
                name="project_id"
                disabled={isSaving}
                required
                className="input-line"
                onChange={handleChange}
                value={form.project_id}
              >
                <option value="" disabled>Select Project</option>
                {projects.map((project) => (
                  <option key={project.project_id} value={project.project_id}>
                    {project.projectName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-gray-500">Contact Person</label>
              <input name="contactPerson" disabled={isSaving} className="input-line" onChange={handleChange} value={form.contactPerson} required />
            </div>

            <div>
              <label className="text-xs text-gray-500">Contact No./Email</label>
              <input name="contactInfo" disabled={isSaving} className="input-line" onChange={handleChange} value={form.contactInfo} required />
            </div>
          </div>

          {/* TABLE */}
          <div className="flex-1 overflow-auto rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-[#4b5ea3] text-white">
                <tr>
                  <th className="p-3 text-left">#</th>
                  <th className="p-3 text-left">Material</th>
                  <th className="p-3 text-left">Unit</th>
                  <th className="p-3 text-left">Qty Required</th>
                  <th className="p-3 text-left">Category</th>
                  <th className="p-3 text-left">Deliver Before</th>
                </tr>
              </thead>
              <tbody>

                {materials.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-20 text-gray-400">
                      <div className="flex flex-col items-center gap-2">
                        📦
                        <p>No materials added</p>
                        <p className="text-xs">Click "Add Material" to add</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  materials.map((m, i) => {
                    return (
                      <tr key={i} className="border-b hover:bg-gray-50">
                        <td className="p-3">{i + 1}</td>
                        <td className="p-3">{m.material}</td>
                        <td className="p-3">{m.unit}</td>
                        <td className="p-3">{m.qty}</td>
                        <td className="p-3">{m.category}</td>
                        <td className="p-3">{m.deliverBefore}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* FOOTER */}
          <div className="px-6 mb-25 py-4 border-t flex justify-between">
            <Button lable="Add Material" type="button" disabled={isSaving} onClick={() => setIsModalOpen(true)} className="px-6 py-2 bg-[#3c4e8f] text-white text-xs rounded-lg hover:bg-[#2f4180] hover:cursor-pointer" />

            <div className="flex space-x-3">
              <Button lable={isSaving ? "Saving..." : "Save"} type="submit" disabled={isSaving || materials.length === 0} className="px-6 py-2 bg-green-600 text-white text-xs rounded-lg hover:bg-green-700 hover:cursor-pointer" />
              <Button lable="Back" type="button" disabled={isSaving} onClick={onBack} className="px-6 py-2 bg-gray-200 text-xs rounded-lg hover:bg-gray-300 hover:cursor-pointer" />
            </div>
          </div>
        </form>
      </div>

      {/* MODAL */}
      {
        isModalOpen && (
          <AddMaterials
            onClose={() => setIsModalOpen(false)}
            onSave={(data) => {
              setMaterials((prev) => [...prev, data])
              setIsModalOpen(false)
            }}
          />
        )
      }
    </div >
  )
}

export default CreatePurchaseRequest