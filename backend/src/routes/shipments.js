const express = require("express");
const { randomUUID } = require("node:crypto");
const { pool } = require("../config/database");

const router = express.Router();

// Get all shipments
router.get("/", async (req, res) => {

    try {

        const result = await pool.query(`
            SELECT *
            FROM shipments
            ORDER BY created_at DESC
        `);

        res.json(result.rows);

    } catch (error) {

        console.error("Failed to retrieve shipments.");

        res.status(500).json({
            message: "Unable to retrieve shipments"
        });

    }
});


// Create a new shipment
router.post("/", async (req, res) => {

    try {

        const { customer_name, destination } = req.body;

        if (
            typeof customer_name !== "string" ||
            typeof destination !== "string" ||
            !customer_name.trim() ||
            !destination.trim() ||
            customer_name.trim().length > 150 ||
            destination.trim().length > 150
        ) {
            return res.status(400).json({
                message: "Valid customer name and destination are required"
            });
        }

        const trackingNumber =
            "SF-" + randomUUID().toUpperCase();

        const result = await pool.query(
            `
                INSERT INTO shipments (
                    tracking_number,
                    customer_name,
                    destination,
                    status
                )
                VALUES ($1, $2, $3, $4)
                RETURNING *
            `,
            [
                trackingNumber,
                customer_name.trim(),
                destination.trim(),
                "Pending"
            ]
        );

        res.status(201).json(result.rows[0]);

    } catch (error) {

        console.error("Shipment creation failed.");

        res.status(500).json({
            message: "Unable to create shipment"
        });

    }
});


// Update shipment status
router.patch("/:id/status", async (req, res) => {

    try {

        const { id } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "Pending",
            "In Transit",
            "Delivered"
        ];

        if (
            !/^[1-9]\d*$/.test(id) ||
            !allowedStatuses.includes(status)
        ) {
            return res.status(400).json({
                message: "Invalid shipment ID or status"
            });
        }

        const result = await pool.query(
            `
                UPDATE shipments
                SET status = $1
                WHERE id = $2
                RETURNING *
            `,
            [status, id]
        );

        if (result.rowCount === 0) {

            return res.status(404).json({
                message: "Shipment not found"
            });

        }

        res.json(result.rows[0]);

    } catch (error) {

        console.error("Shipment update failed.");

        res.status(500).json({
            message: "Unable to update shipment"
        });

    }
});

module.exports = router;