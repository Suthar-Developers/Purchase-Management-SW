const db = require('../config/db')

// Helper to get FY, Month and Next PR Serial Number
const getNextPRSequence = async (connection = db) => {

    // Get current date according to Indian Standard Time
    const now = new Date();

    const dateParts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "numeric"
    }).formatToParts(now);

    const month = Number(
        dateParts.find(part => part.type === "month").value
    );

    const year = Number(
        dateParts.find(part => part.type === "year").value
    );

    // Financial Year
    let fy;

    if (month >= 4) {
        fy = `${year.toString().slice(-2)}/${(year + 1).toString().slice(-2)}`;
    } else {
        fy = `${(year - 1).toString().slice(-2)}/${year.toString().slice(-2)}`;
    }

    // Month Name
    const monthNames = [
        "JAN", "FEB", "MAR", "APR",
        "MAY", "JUN", "JUL", "AUG",
        "SEP", "OCT", "NOV", "DEC"
    ];

    const monthName = monthNames[month - 1];

    const prefix = "PR-";

    // Find existing PR numbers for current month and FY
    const searchPattern = `${prefix}%-${monthName}-${fy}`;

    const [rows] = await connection.query(
        `
        SELECT pr_number
        FROM purchase_request
        WHERE pr_number LIKE ?
        ORDER BY CAST(
            SUBSTRING_INDEX(
                SUBSTRING_INDEX(pr_number, '-', 2),
                '-',
                -1
            ) AS UNSIGNED
        ) DESC
        LIMIT 1
        `,
        [searchPattern]
    );

    let nextSerial = 1;

    if (rows.length > 0) {

        const lastPRNumber = rows[0].pr_number;

        // Example: PR-007-DEC-26/27
        // Split: ["PR", "007", "DEC", "26/27"]
        const parts = lastPRNumber.split("-");

        const lastSerial = parseInt(parts[1], 10);

        if (!isNaN(lastSerial)) {
            nextSerial = lastSerial + 1;
        }
    }

    return `${prefix}${nextSerial.toString().padStart(3, "0")}-${monthName}-${fy}`;
};

const fetchNextPRNumber = async (req, res) => {
    try {
        const nextPR = await getNextPRSequence();

        // A preview must be fetched fresh, not reused from a browser cache.
        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            pr_number: nextPR
        });

    } catch (error) {
        console.error("Error generating PR number:", error);

        return res.status(500).json({
            message: "Error generating PR number"
        });
    }
};

const createPurchaseRequest = async (req, res) => {

    const {
        project_id,
        contactPerson,
        contactInfo,
        requestStatus,
        materials
    } = req.body;

    if (!project_id) {
        return res.status(400).json({
            message: "Project is required"
        });
    }

    if (!Array.isArray(materials) || materials.length === 0) {
        return res.status(400).json({
            message: "Please add at least one material"
        });
    }

    let connection;
    let lockAcquired = false;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        // Prevent simultaneous PR number generation
        const [[lock]] = await connection.query(
            `SELECT GET_LOCK('purchase_request_number', 10) AS acquired`
        );

        if (Number(lock.acquired) !== 1) {
            return res.status(503).json({
                message: "Unable to generate PR number. Please try again."
            });
        }

        lockAcquired = true;

        await connection.beginTransaction();

        transactionStarted = true;

        // Auto generate PR number
        const pr_number = await getNextPRSequence(connection);

        // Insert Purchase Request
        const [result] = await connection.query(
            `
            INSERT INTO purchase_request (
                pr_number,
                project_id,
                contactPerson,
                contactInfo,
                requestStatus
            )
            VALUES (?, ?, ?, ?, ?)
            `,
            [
                pr_number,
                project_id,
                contactPerson,
                contactInfo,
                requestStatus
            ]
        );

        const request_id = result.insertId;

        // Insert Materials
        for (const m of materials) {
            await connection.query(
                `
                INSERT INTO materials (
                    request_id,
                    material,
                    qty,
                    unit,
                    category,
                    deliverBefore,
                    materialStatus
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                `,
                [
                    request_id,
                    m.material,
                    m.qty,
                    m.unit,
                    m.category,
                    m.deliverBefore,
                    m.materialStatus || "Requested"
                ]
            );
        }

        await connection.commit();

        transactionStarted = false;

        return res.status(201).json({
            message: "New purchase request created successfully.",
            request_id,
            pr_number
        });
    } catch (error) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(rollbackError);
                connection.destroy();
                connection = null;
            }
        }

        console.error(error);

        return res.status(500).json({ message: "Server Error" }
        );
    } finally {
        if (connection) {
            try {
                if (lockAcquired) {
                    const [[released]] = await connection.query(
                        `SELECT RELEASE_LOCK('purchase_request_number') AS released`
                    );
                    if (Number(released?.released) !== 1) {
                        throw new Error("PR number lock was not released");
                    }
                }
            } catch (lockError) {
                console.error(lockError);

                // Do not return a potentially locked connection to the pool.
                connection.destroy();
                connection = null;
            } finally {
                if (connection) {
                    connection.release();
                }
            }
        }
    }
};

const fetchPurchaseRequests = async (req, res) => {
    try {
        const sql = `SELECT
            pr.request_id, pr.pr_number, pr.project_id, pr.contactPerson,
            pr.contactInfo, pr.requestStatus, pr.created_pr_at, p.projectName,
            m.material_id, m.material, m.qty, m.unit, m.category,
            m.deliverBefore, m.materialStatus
            FROM purchase_request pr
            INNER JOIN materials m ON pr.request_id = m.request_id
            INNER JOIN projects p ON pr.project_id = p.project_id`;
        const [rows] = await db.query(sql);

        const grouped = {};

        rows.forEach(row => {
            if (!grouped[row.request_id]) {
                grouped[row.request_id] = {
                    request_id: row.request_id,
                    pr_number: row.pr_number,
                    project_id: row.project_id,
                    projectName: row.projectName,
                    contactPerson: row.contactPerson,
                    contactInfo: row.contactInfo,
                    requestStatus: row.requestStatus,
                    created_pr_at: row.created_pr_at,
                    materials: []
                };
            }

            grouped[row.request_id].materials.push({
                material_id: row.material_id,
                material: row.material,
                qty: row.qty,
                unit: row.unit,
                category: row.category,
                deliverBefore: row.deliverBefore,
                materialStatus: row.materialStatus
            });
        });

        return res.status(200).json(Object.values(grouped));

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server Error" })
    }
}

const updateMaterialStatus = async (req, res) => {
    const { material_id, materialStatus } = req.body

    if (!material_id || !materialStatus) {
        return res.status(400).json({ message: "material_id or materialStatus missing" })
    }

    try {
        const sql = `UPDATE materials 
        SET materialStatus=?
        WHERE material_id=?`

        const [updateResult] = await db.query(sql,
            [materialStatus, material_id])

        if (updateResult.affectedRows === 0) {
            return res.status(404).json({ message: "Material not found" });
        }

        // Get the request_id of this material
        const [materialRows] = await db.query(`SELECT request_id FROM materials WHERE material_id=?`, [material_id]);
        const request_id = materialRows[0].request_id;

        // Get statuses of all materials for this request
        const [allMaterials] = await db.query(`SELECT materialStatus FROM materials WHERE request_id=?`, [request_id]);

        // Determine the overall request status
        let requestStatus = "Pending";

        const statuses = allMaterials.map(m => m.materialStatus);

        if (statuses.every(s => s === "Approved")) {
            requestStatus = "Approved";
        } else if (statuses.some(s => s === "Approved")) {
            requestStatus = "Partially Approved";
        } else if (statuses.every(s => s === "Rejected")) {
            requestStatus = "Rejected";
        } else {
            requestStatus = "Pending";
        }

        // Update the purchase_request status
        await db.query(`UPDATE purchase_request SET requestStatus=? WHERE request_id=?`, [requestStatus, request_id]);

        return res.status(200).json({ message: "Material status updated successfully" });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server Error" })
    }
}

const updatePRStatus = async (req, res) => {
    const { id } = req.params
    const { requestStatus } = req.body

    if (!id || !requestStatus) {
        return res.status(400).json({ message: "request_id or requestStatus missing" })
    }

    try {
        // Update the purchase_request status
        await db.query(`UPDATE purchase_request SET requestStatus=? WHERE request_id=?`, [requestStatus, id]);

        return res.status(200).json({ message: "Purchase request status updated successfully" });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server Error" })
    }
}

module.exports = { createPurchaseRequest, fetchPurchaseRequests, updateMaterialStatus, updatePRStatus, fetchNextPRNumber };