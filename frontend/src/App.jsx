
import { useState, useEffect, useCallback } from "react";

import {
  Truck,
  LayoutDashboard,
  Package,
  PlusCircle,
  Activity,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Menu,
  X,
} from "lucide-react";

import "./App.css";

const APP_VERSION =
  import.meta.env.VITE_APP_VERSION || "development";

const navigation = [
  {
    name: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Shipments",
    icon: Package,
  },
  {
    name: "New Shipment",
    icon: PlusCircle,
  },
  {
    name: "System Health",
    icon: Activity,
  },
];

const statuses = [
  "Pending",
  "In Transit",
  "Delivered",
];

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));

    throw new Error(
      data.message || `Request failed (${response.status})`
    );
  }

  return response.json();
}

export default function App() {
  const [page, setPage] = useState("Dashboard");
  const [shipments, setShipments] = useState([]);
  const [health, setHealth] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [form, setForm] = useState({
    customer_name: "",
    destination: "",
  });

  const loadShipments = useCallback(async () => {
    setLoading(true);

    try {
      const data = await apiRequest("/api/shipments");

      setShipments(data);
      setError("");

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }, []);

  const loadHealth = useCallback(async () => {
    try {
      const data = await apiRequest("/api/health");
      setHealth(data);

    } catch {
      setHealth({
        status: "unhealthy",
        database: "unavailable",
        version: "unavailable",
      });
    }
  }, []);

  useEffect(() => {
    loadShipments();
    loadHealth();

    const interval = setInterval(loadHealth, 15000);

    return () => clearInterval(interval);
  }, [loadShipments, loadHealth]);

  function navigate(nextPage) {
    setPage(nextPage);
    setError("");
    setSuccess("");
    setSidebarOpen(false);

    if (nextPage === "System Health") {
      loadHealth();
    }

    if (
      nextPage === "Dashboard" ||
      nextPage === "Shipments"
    ) {
      loadShipments();
    }
  }

  async function createShipment(event) {
    event.preventDefault();

    if (submitting) return;

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const created = await apiRequest(
        "/api/shipments",
        {
          method: "POST",
          body: JSON.stringify(form),
        }
      );

      setShipments((previous) => [
        created,
        ...previous,
      ]);

      setForm({
        customer_name: "",
        destination: "",
      });

      setSuccess("Shipment created successfully.");
      setPage("Shipments");

    } catch (err) {
      setError(err.message);

    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(id, status) {
    setUpdatingId(id);
    setError("");
    setSuccess("");

    try {
      const updated = await apiRequest(
        `/api/shipments/${id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );

      setShipments((previous) =>
        previous.map((item) =>
          item.id === id ? updated : item
        )
      );

      setSuccess("Shipment status updated.");

    } catch (err) {
      setError(err.message);

    } finally {
      setUpdatingId(null);
    }
  }

  const statistics = [
    {
      title: "Total Shipments",
      value: shipments.length,
      icon: Package,
      color: "blue",
    },
    {
      title: "Pending",
      value: shipments.filter(
        (item) => item.status === "Pending"
      ).length,
      icon: Clock,
      color: "orange",
    },
    {
      title: "In Transit",
      value: shipments.filter(
        (item) => item.status === "In Transit"
      ).length,
      icon: Truck,
      color: "cyan",
    },
    {
      title: "Delivered",
      value: shipments.filter(
        (item) => item.status === "Delivered"
      ).length,
      icon: CheckCircle2,
      color: "green",
    },
  ];

  const filteredShipments = shipments.filter((item) => {
    const query = search.toLowerCase();

    const matchesSearch =
      item.tracking_number.toLowerCase().includes(query) ||
      item.customer_name.toLowerCase().includes(query) ||
      item.destination.toLowerCase().includes(query);

    const matchesStatus =
      filter === "All" || item.status === filter;

    return matchesSearch && matchesStatus;
  });

  function renderShipmentTable(items) {
    if (loading) {
      return (
        <div className="empty-state">
          Loading shipments...
        </div>
      );
    }

    if (items.length === 0) {
      return (
        <div className="empty-state">
          <Package size={42} />
          <h3>No shipments found</h3>
          <p>Create a shipment to get started.</p>

          <button
            className="primary-button"
            onClick={() => navigate("New Shipment")}
          >
            <PlusCircle size={18} />
            New Shipment
          </button>
        </div>
      );
    }

    return (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Tracking Number</th>
              <th>Customer</th>
              <th>Destination</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>

          <tbody>
            {items.map((shipment) => (
              <tr key={shipment.id}>
                <td
                  className="tracking-number"
                  title={shipment.tracking_number}
                >
                  {shipment.tracking_number.slice(0, 15)}
                </td>

                <td>{shipment.customer_name}</td>

                <td>{shipment.destination}</td>

                <td>
                  <select
                    aria-label={`Status for ${shipment.tracking_number}`}
                    className={`status-select ${shipment.status
                      .toLowerCase()
                      .replaceAll(" ", "-")}`}
                    value={shipment.status}
                    disabled={updatingId === shipment.id}
                    onChange={(event) =>
                      updateStatus(
                        shipment.id,
                        event.target.value
                      )
                    }
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </td>

                <td>
                  {new Date(
                    shipment.created_at
                  ).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <div className="brand-icon">
            <Truck size={25} />
          </div>

          <div>
            <h2>ShipFast</h2>
            <span>Logistics Platform</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  page === item.name ? "active" : ""
                }`}
                onClick={() => navigate(item.name)}
              >
                <Icon size={20} />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="connection-status">
            <span
              className={`status-dot ${
                health?.status === "healthy"
                  ? "online"
                  : "offline"
              }`}
            />

            {health?.status === "healthy"
              ? "System operational"
              : health
                ? "System unavailable"
                : "Checking system"}
          </div>

          <div
            className="version"
            title={APP_VERSION}
          >
            Version: {APP_VERSION.slice(0, 12)}
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={23} />
            </button>

            <span className="breadcrumb">
              Operations / {page}
            </span>
          </div>

          <div className="profile">
            <div className="avatar">SF</div>

            <div>
              <strong>ShipFast</strong>
              <small>Demo Workspace</small>
            </div>
          </div>
        </header>

        <main className="main-content">
          {error && (
            <div className="alert error-alert">
              <AlertCircle size={20} />
              {error}

              <button
                onClick={() => setError("")}
                aria-label="Dismiss error"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {success && (
            <div className="alert success-alert">
              <CheckCircle2 size={20} />
              {success}

              <button
                onClick={() => setSuccess("")}
                aria-label="Dismiss message"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {page === "Dashboard" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>ShipFast Shipment Overview</h1>
                  <p>
                    Manage and monitor your deliveries.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => navigate("New Shipment")}
                >
                  <PlusCircle size={19} />
                  New Shipment
                </button>
              </div>

              <div className="stats-grid">
                {statistics.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      className="stat-card"
                      key={item.title}
                    >
                      <div className="stat-header">
                        <span>{item.title}</span>

                        <div
                          className={`stat-icon ${item.color}`}
                        >
                          <Icon size={23} />
                        </div>
                      </div>

                      <h2>
                        {loading ? "—" : item.value}
                      </h2>
                    </div>
                  );
                })}
              </div>

              <section className="panel">
                <div className="panel-heading">
                  <h2>Recent Shipments</h2>

                  <button
                    className="secondary-button"
                    onClick={loadShipments}
                    disabled={loading}
                  >
                    <RefreshCw size={17} />
                    Refresh
                  </button>
                </div>

                {renderShipmentTable(
                  shipments.slice(0, 5)
                )}
              </section>
            </>
          )}

          {page === "Shipments" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>All Shipments</h1>
                  <p>
                    Search, monitor and update shipments.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => navigate("New Shipment")}
                >
                  <PlusCircle size={19} />
                  New Shipment
                </button>
              </div>

              <section className="panel">
                <div className="filter-bar">
                  <input
                    type="search"
                    aria-label="Search shipments"
                    placeholder="Search tracking number, customer..."
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                  />

                  <select
                    aria-label="Filter shipments"
                    value={filter}
                    onChange={(event) =>
                      setFilter(event.target.value)
                    }
                  >
                    <option value="All">All statuses</option>

                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  <button
                    className="secondary-button"
                    onClick={loadShipments}
                  >
                    <RefreshCw size={17} />
                    Refresh
                  </button>
                </div>

                {renderShipmentTable(filteredShipments)}
              </section>
            </>
          )}

          {page === "New Shipment" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Create New Shipment</h1>
                  <p>
                    Register a shipment in the system.
                  </p>
                </div>
              </div>

              <section className="panel form-panel">
                <h2>Shipment Information</h2>

                <form onSubmit={createShipment}>
                  <div className="form-group">
                    <label htmlFor="customer">
                      Customer Name
                    </label>

                    <input
                      id="customer"
                      type="text"
                      maxLength={150}
                      placeholder="Enter customer name"
                      required
                      value={form.customer_name}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          customer_name: event.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="destination">
                      Destination
                    </label>

                    <input
                      id="destination"
                      type="text"
                      maxLength={150}
                      placeholder="Enter delivery destination"
                      required
                      value={form.destination}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          destination: event.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-note">
                    Tracking numbers are generated
                    automatically. The initial shipment
                    status will be Pending.
                  </div>

                  <div className="form-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => navigate("Dashboard")}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="primary-button"
                      disabled={submitting}
                    >
                      <Package size={18} />

                      {submitting
                        ? "Creating..."
                        : "Create Shipment"}
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}

          {page === "System Health" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>System Health</h1>
                  <p>
                    Monitor application availability
                    and deployment information.
                  </p>
                </div>

                <button
                  className="secondary-button"
                  onClick={loadHealth}
                >
                  <RefreshCw size={18} />
                  Refresh Health
                </button>
              </div>

              <section className="panel health-panel">
                <h2>Service Status</h2>

                <div className="health-row">
                  <span>Frontend</span>
                  <span className="health-up">
                    Running
                  </span>
                </div>

                <div className="health-row">
                  <span>Backend API</span>

                  <span
                    className={
                      health?.status === "healthy"
                        ? "health-up"
                        : "health-down"
                    }
                  >
                    {health?.status || "Checking"}
                  </span>
                </div>

                <div className="health-row">
                  <span>PostgreSQL Database</span>

                  <span
                    className={
                      health?.database === "connected"
                        ? "health-up"
                        : "health-down"
                    }
                  >
                    {health?.database || "Checking"}
                  </span>
                </div>
              </section>

              <section className="panel health-panel">
                <h2>Deployment Information</h2>

                <div className="health-row">
                  <span>Frontend Commit</span>
                  <code>{APP_VERSION}</code>
                </div>

                <div className="health-row">
                  <span>Backend Commit</span>
                  <code>
                    {health?.version || "Unavailable"}
                  </code>
                </div>

                <div className="health-row">
                  <span>Backend Uptime</span>

                  <strong>
                    {health?.uptime !== undefined
                      ? `${Math.floor(
                          health.uptime
                        )} seconds`
                      : "Unavailable"}
                  </strong>
                </div>

                <div className="health-row">
                  <span>Last Health Check</span>

                  <strong>
                    {health?.timestamp
                      ? new Date(
                          health.timestamp
                        ).toLocaleString()
                      : "Unavailable"}
                  </strong>
                </div>
              </section>
            </>
          )}

          <footer className="main-footer">
            ShipFast Logistics Platform | Module 10 |
            DevOps CI/CD Project
          </footer>
        </main>
      </div>
    </div>
  );
}
