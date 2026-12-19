const express = require("express");
const helmet = require("helmet");

const {
    pool,
    initializeDatabase
} = require("./config/database");

const shipmentRoutes = require("./routes/shipments");

const app = express();

const PORT = process.env.PORT || 3000;

const APP_VERSION =
    process.env.APP_VERSION || "development";

app.disable("x-powered-by");

app.use(helmet());

app.use(express.json({ limit: "100kb" }));


// Root endpoint
app.get("/", (req, res) => {

    res.json({
        application: "ShipFast API",
        status: "running",
        version: APP_VERSION
    });

});


// Health check endpoint
app.get("/api/health", async (req, res) => {

    try {

        await pool.query("SELECT 1");

        res.status(200).json({
            status: "healthy",
            database: "connected",
            version: APP_VERSION,
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        });

    } catch (error) {

        res.status(503).json({
            status: "unhealthy",
            database: "disconnected",
            version: APP_VERSION
        });

    }

});


// Application version
app.get("/api/version", (req, res) => {

    res.json({
        application: "ShipFast",
        commit: APP_VERSION
    });

});


// Shipment routes
app.use("/api/shipments", shipmentRoutes);


// Handle unknown endpoints
app.use((req, res) => {

    res.status(404).json({
        message: "Endpoint not found"
    });

});


// Error handler
app.use((error, req, res, next) => {

    console.error("Application request failed.");

    res.status(error.status || 500).json({
        message: "Request could not be processed"
    });

});


let server;


// Start the application
async function startServer() {

    try {

        await initializeDatabase();

        // Intentional failure for Question 4.1
        //throw new Error("Intentional startup failure for rollback test");

        server = app.listen(PORT, "0.0.0.0", () => {

            console.log(
                `ShipFast API running on port ${PORT}`
            );

            console.log(
                `Application version: ${APP_VERSION}`
            );

        });

    } catch (error) {

        console.error(
            "ShipFast application startup failed."
        );

        process.exit(1);

    }

}


// Graceful shutdown
function shutdown(signal) {

    console.log(`${signal} received. Shutting down.`);

    const timeout = setTimeout(() => {
        process.exit(1);
    }, 10000);

    timeout.unref();

    if (server) {

        server.close(async () => {

            try {

                await pool.end();
                process.exit(0);

            } catch {

                process.exit(1);

            }

        });

    } else {

        pool.end()
            .finally(() => process.exit(0));

    }

}

process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("SIGINT", () => shutdown("SIGINT"));

startServer();