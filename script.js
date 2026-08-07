/* ============================================
   RouteMate – Delivery Route Planner
   Vanilla JS · localStorage only · no APIs
   ============================================ */

(function () {
  "use strict";

  // ---------- Storage keys ----------
  const KEYS = {
    deliveries: "routemate_deliveries",
    fuel: "routemate_fuel",
    settings: "routemate_settings",
    routeOrder: "routemate_route_order",
    selectedRoute: "routemate_selected_route",
    routeExcluded: "routemate_route_excluded",
  };

  const STATUS_LABELS = {
    pending: "Pending",
    on_the_way: "On the way",
    delivered: "Delivered",
    failed: "Failed",
  };

  const DEFAULT_SETTINGS = {
    driverName: "",
    companyName: "RouteMate Deliveries",
    vehicle: "",
    consumption: 8,
    fuelPrice: 1.7,
    defaultMessage:
      "Hello [Customer], your delivery is planned for today between [Time]. Thank you.",
  };

  // ---------- State ----------
  let deliveries = [];
  let fuelRecords = [];
  let settings = { ...DEFAULT_SETTINGS };
  let currentFilter = "all";
  let searchQuery = "";
  let pendingCsvRows = [];
  let editingId = null;
  let podDeliveryId = null;
  let podPhotoData = null;
  let podSignatureData = null;
  let waDeliveryId = null;
  let detailsId = null;
  let routeSelected = [];
  let routeExcluded = [];
  let dragId = null;
  let manualRouteOverride = false;
  let lastRouteFingerprint = "";
  let showOptimizedBadge = false;

  // Signature canvas state
  let isDrawing = false;
  let hasStroke = false;

  // ---------- Helpers ----------
  function uid() {
    return "d_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function todayISO() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function nowLocaleString() {
    return new Date().toLocaleString();
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fullAddress(d) {
    return [d.address, d.postalCode, d.city].filter(Boolean).join(", ");
  }

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2400);
  }

  // ---------- Persistence ----------
  function loadAll() {
    try {
      deliveries = JSON.parse(localStorage.getItem(KEYS.deliveries) || "[]");
    } catch (e) {
      deliveries = [];
    }
    try {
      fuelRecords = JSON.parse(localStorage.getItem(KEYS.fuel) || "[]");
    } catch (e) {
      fuelRecords = [];
    }
    try {
      settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEYS.settings) || "{}") };
    } catch (e) {
      settings = { ...DEFAULT_SETTINGS };
    }
    try {
      routeSelected = JSON.parse(localStorage.getItem(KEYS.selectedRoute) || "[]");
    } catch (e) {
      routeSelected = [];
    }
    try {
      routeExcluded = JSON.parse(localStorage.getItem(KEYS.routeExcluded) || "[]");
    } catch (e) {
      routeExcluded = [];
    }
  }

  function saveDeliveries() {
    localStorage.setItem(KEYS.deliveries, JSON.stringify(deliveries));
  }

  function saveFuel() {
    localStorage.setItem(KEYS.fuel, JSON.stringify(fuelRecords));
  }

  function saveSettings() {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  }

  function saveRouteSelected() {
    localStorage.setItem(KEYS.selectedRoute, JSON.stringify(routeSelected));
    localStorage.setItem(KEYS.routeExcluded, JSON.stringify(routeExcluded));
  }

  // ---------- Navigation ----------
  function showScreen(name) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    const screen = $("screen-" + name);
    if (screen) screen.classList.add("active");

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === name);
    });

    const titles = {
      dashboard: ["RouteMate", "Delivery Route Planner"],
      deliveries: ["Deliveries", "Manage your stops"],
      "add-delivery": [editingId ? "Edit Delivery" : "Add Delivery", ""],
      import: ["Import", "CSV import (local only)"],
      route: ["Route Planner", "Organize today's stops"],
      fuel: ["Fuel Tracker", "Costs & calculator"],
      pod: ["Proof of Delivery", "Confirm & sign"],
      details: ["Delivery Details", ""],
      whatsapp: ["WhatsApp", "Notify customer"],
      settings: ["Settings", "Driver & data"],
      print: ["Proof of Delivery", "Print or save PDF"],
    };
    const t = titles[name] || ["RouteMate", ""];
    $("headerTitle").textContent = t[0];
    $("headerSubtitle").textContent = t[1];

    if (name === "dashboard") updateDashboard();
    if (name === "deliveries") renderDeliveryList();
    if (name === "route") {
      reoptimizeRoute();
      renderRoutePlanner();
    }
    if (name === "fuel") {
      syncFuelInputsFromSettings();
      updateFuelCalc();
      renderFuelHistory();
    }
    if (name === "settings") fillSettingsForm();
  }

  // ---------- Dashboard ----------
  function updateDashboard() {
    const total = deliveries.length;
    const pending = deliveries.filter((d) => d.status === "pending").length;
    const delivered = deliveries.filter((d) => d.status === "delivered").length;
    const failed = deliveries.filter((d) => d.status === "failed").length;
    const onWay = deliveries.filter((d) => d.status === "on_the_way").length;

    $("statTotal").textContent = String(total);
    $("statPending").textContent = String(pending + onWay);
    $("statDelivered").textContent = String(delivered);
    $("statFailed").textContent = String(failed);

    const distance = Number($("fuelDistance")?.value) || estimateRouteDistance();
    const consumption = Number(settings.consumption) || 8;
    const price = Number(settings.fuelPrice) || 1.7;
    const liters = (distance * consumption) / 100;
    const cost = liters * price;

    $("statDistance").textContent = distance.toFixed(1) + " km";
    $("statFuelCost").textContent = "€" + cost.toFixed(2);
  }

  function estimateRouteDistance() {
    // Simple heuristic: ~5 km per pending stop (no Maps API)
    const stops = deliveries.filter(
      (d) => d.status === "pending" || d.status === "on_the_way"
    ).length;
    return stops * 5;
  }

  // ---------- Deliveries CRUD ----------
  function getFilteredDeliveries() {
    const q = searchQuery.trim().toLowerCase();
    const today = todayISO();

    return deliveries
      .filter((d) => {
        if (currentFilter === "today") {
          if (d.deliveryDate !== today) return false;
        } else if (currentFilter !== "all" && d.status !== currentFilter) {
          return false;
        }
        if (!q) return true;
        const hay = [d.customerName, d.address, d.postalCode, d.city, d.reference]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const ao = a.stopOrder ?? 9999;
        const bo = b.stopOrder ?? 9999;
        if (ao !== bo) return ao - bo;
        return (a.customerName || "").localeCompare(b.customerName || "");
      });
  }

  function renderDeliveryList() {
    const list = $("deliveryList");
    const empty = $("emptyDeliveries");
    const items = getFilteredDeliveries();

    if (!items.length) {
      list.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");

    list.innerHTML = items
      .map((d, i) => {
        const stop = d.stopOrder != null ? d.stopOrder : i + 1;
        return `
        <article class="delivery-card" data-id="${d.id}">
          <div class="delivery-card-top">
            <div>
              <span class="stop-badge">#${stop}</span>
              <h3>${escapeHtml(d.customerName)}</h3>
              <p class="delivery-meta">${escapeHtml(fullAddress(d))}</p>
              <p class="delivery-meta">⏱ ${d.pickupTime ? "Pickup " + escapeHtml(d.pickupTime) + " · " : ""}Deliver ${escapeHtml(d.timeWindow || "—")} · Ref: ${escapeHtml(d.reference || "—")}</p>
            </div>
            <span class="status-badge status-${d.status}">${STATUS_LABELS[d.status] || d.status}</span>
          </div>
          <div class="delivery-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-act="view" data-id="${d.id}">View</button>
            <button type="button" class="btn btn-secondary btn-sm" data-act="edit" data-id="${d.id}">Edit</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="delete" data-id="${d.id}">Delete</button>
            ${
              d.status !== "delivered"
                ? `<button type="button" class="btn btn-success btn-sm" data-act="mark" data-id="${d.id}">Mark Delivered</button>`
                : ""
            }
          </div>
        </article>`;
      })
      .join("");
  }

  function resetDeliveryForm() {
    $("deliveryForm").reset();
    $("deliveryId").value = "";
    editingId = null;
    $("formTitle").textContent = "Add Delivery";
    $("deliveryDate").value = todayISO();
  }

  function openAddDelivery() {
    resetDeliveryForm();
    showScreen("add-delivery");
  }

  function openEditDelivery(id) {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return;
    editingId = id;
    $("formTitle").textContent = "Edit Delivery";
    $("deliveryId").value = d.id;
    $("customerName").value = d.customerName || "";
    $("address").value = d.address || "";
    $("postalCode").value = d.postalCode || "";
    $("city").value = d.city || "";
    $("phone").value = d.phone || "";
    $("deliveryDate").value = d.deliveryDate || "";
    $("pickupTime").value = d.pickupTime || "";
    $("timeWindow").value = d.timeWindow || "";
    $("reference").value = d.reference || "";
    $("notes").value = d.notes || "";
    showScreen("add-delivery");
  }

  function saveDeliveryFromForm(e) {
    e.preventDefault();
    const customerName = $("customerName").value.trim();
    const address = $("address").value.trim();
    if (!customerName || !address) {
      toast("Customer name and address are required");
      return;
    }

    const payload = {
      customerName,
      address,
      postalCode: $("postalCode").value.trim(),
      city: $("city").value.trim(),
      phone: $("phone").value.trim(),
      deliveryDate: $("deliveryDate").value || todayISO(),
      pickupTime: $("pickupTime").value.trim(),
      timeWindow: $("timeWindow").value.trim(),
      reference: $("reference").value.trim(),
      notes: $("notes").value.trim(),
    };

    if (editingId) {
      const idx = deliveries.findIndex((d) => d.id === editingId);
      if (idx >= 0) {
        deliveries[idx] = { ...deliveries[idx], ...payload };
        toast("Delivery updated");
      }
    } else {
      const maxOrder = deliveries.reduce((m, d) => Math.max(m, d.stopOrder || 0), 0);
      deliveries.push({
        id: uid(),
        ...payload,
        status: "pending",
        stopOrder: maxOrder + 1,
        proof: null,
        createdAt: new Date().toISOString(),
      });
      toast("Delivery saved");
    }

    saveDeliveries();
    reoptimizeRoute({ force: true });
    editingId = null;
    showScreen("deliveries");
  }

  function deleteDelivery(id) {
    if (!confirm("Delete this delivery?")) return;
    deliveries = deliveries.filter((d) => d.id !== id);
    routeSelected = routeSelected.filter((x) => x !== id);
    routeExcluded = routeExcluded.filter((x) => x !== id);
    saveDeliveries();
    reoptimizeRoute({ force: true });
    renderDeliveryList();
    updateDashboard();
    toast("Delivery deleted");
  }

  // ---------- Details ----------
  function openDetails(id) {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return;
    detailsId = id;

    let proofHtml = "";
    if (d.status === "delivered" && d.proof) {
      const p = d.proof;
      proofHtml = `
        <div class="card">
          <h3 class="section-heading">Proof of Delivery</h3>
          <div class="details-grid">
            <div class="details-row"><span class="label">Delivered at</span><span>${escapeHtml(p.deliveredAt || "—")}</span></div>
            <div class="details-row"><span class="label">Delivered to</span><span>${escapeHtml(p.deliveredTo || "—")}</span></div>
            <div class="details-row"><span class="label">Driver notes</span><span>${escapeHtml(p.driverNotes || "—")}</span></div>
          </div>
          ${p.photo ? `<div class="proof-media"><p class="label">Photo</p><img src="${p.photo}" alt="Delivery photo"></div>` : ""}
          ${p.signature ? `<div class="proof-media"><p class="label">Signature</p><img src="${p.signature}" alt="Customer signature"></div>` : ""}
        </div>`;
    }

    $("detailsContent").innerHTML = `
      <div class="card">
        <div class="delivery-card-top">
          <h2 style="margin:0">${escapeHtml(d.customerName)}</h2>
          <span class="status-badge status-${d.status}">${STATUS_LABELS[d.status] || d.status}</span>
        </div>
        <div class="details-grid" style="margin-top:12px">
          <div class="details-row"><span class="label">Address</span><span>${escapeHtml(fullAddress(d))}</span></div>
          <div class="details-row"><span class="label">Phone</span><span>${escapeHtml(d.phone || "—")}</span></div>
          <div class="details-row"><span class="label">Reference</span><span>${escapeHtml(d.reference || "—")}</span></div>
          <div class="details-row"><span class="label">Date</span><span>${escapeHtml(d.deliveryDate || "—")}</span></div>
          <div class="details-row"><span class="label">Pickup time</span><span>${escapeHtml(d.pickupTime || "—")}</span></div>
          <div class="details-row"><span class="label">Delivery window</span><span>${escapeHtml(d.timeWindow || "—")}</span></div>
          <div class="details-row"><span class="label">Notes</span><span>${escapeHtml(d.notes || "—")}</span></div>
        </div>
      </div>
      ${proofHtml}`;

    const actions = [];
    actions.push(`<button type="button" class="btn btn-secondary btn-block" data-act="edit" data-id="${d.id}">Edit</button>`);
    if (d.status !== "delivered") {
      actions.push(`<button type="button" class="btn btn-success btn-block" data-act="mark" data-id="${d.id}">Mark Delivered</button>`);
      actions.push(`<button type="button" class="btn btn-secondary btn-block" data-act="status-way" data-id="${d.id}">Mark On The Way</button>`);
      actions.push(`<button type="button" class="btn btn-ghost btn-block" data-act="status-fail" data-id="${d.id}">Mark Failed</button>`);
    }
    actions.push(`<button type="button" class="btn btn-primary btn-block" data-act="whatsapp" data-id="${d.id}">WhatsApp Customer</button>`);
    if (d.status === "delivered") {
      actions.push(`<button type="button" class="btn btn-secondary btn-block" data-act="print" data-id="${d.id}">Download / Print Proof</button>`);
    }
    actions.push(`<button type="button" class="btn btn-ghost btn-block" data-action="show-deliveries">Back to list</button>`);
    $("detailsActions").innerHTML = actions.join("");

    showScreen("details");
  }

  function setStatus(id, status) {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return;
    d.status = status;
    if (status === "pending" || status === "on_the_way") {
      routeExcluded = routeExcluded.filter((x) => x !== id);
    }
    saveDeliveries();
    reoptimizeRoute({ force: true });
    toast("Status: " + (STATUS_LABELS[status] || status));
    if (detailsId === id) openDetails(id);
    else renderDeliveryList();
    updateDashboard();
  }

  // ---------- Proof of Delivery ----------
  function openPod(id) {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return;
    podDeliveryId = id;
    podPhotoData = null;
    podSignatureData = null;
    hasStroke = false;

    $("podCustomer").textContent = d.customerName;
    $("podAddress").textContent = fullAddress(d);
    $("podReference").textContent = d.reference || "—";
    $("podDateTime").textContent = nowLocaleString();
    $("podNotes").value = "";
    $("deliveredTo").value = "Customer";
    $("podPhotoPreview").classList.add("hidden");
    $("podPhotoPreview").innerHTML = "";
    $("podPhotoInput").value = "";
    $("signatureStatus").textContent = "";
    clearSignature();
    showScreen("pod");
  }

  function setupSignatureCanvas() {
    const canvas = $("signatureCanvas");
    const ctx = canvas.getContext("2d");

    function pos(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height,
      };
    }

    function start(e) {
      e.preventDefault();
      isDrawing = true;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    }

    function move(e) {
      if (!isDrawing) return;
      e.preventDefault();
      const p = pos(e);
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#111";
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      hasStroke = true;
    }

    function end(e) {
      if (!isDrawing) return;
      e.preventDefault();
      isDrawing = false;
    }

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    canvas.addEventListener("mouseup", end);
    canvas.addEventListener("mouseleave", end);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    canvas.addEventListener("touchend", end, { passive: false });
  }

  function clearSignature() {
    const canvas = $("signatureCanvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    hasStroke = false;
    podSignatureData = null;
    $("signatureStatus").textContent = "";
  }

  function saveSignature() {
    if (!hasStroke) {
      toast("Please sign first");
      return;
    }
    const canvas = $("signatureCanvas");
    podSignatureData = canvas.toDataURL("image/png");
    $("signatureStatus").textContent = "✓ Signature saved";
    toast("Signature saved");
  }

  function resizeImage(file, maxWidth, callback) {
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        callback(c.toDataURL("image/jpeg", 0.72));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handlePodPhoto(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    resizeImage(file, 900, function (dataUrl) {
      podPhotoData = dataUrl;
      const wrap = $("podPhotoPreview");
      wrap.innerHTML = `<img src="${dataUrl}" alt="Delivery photo preview">`;
      wrap.classList.remove("hidden");
    });
  }

  function confirmPod() {
    const d = deliveries.find((x) => x.id === podDeliveryId);
    if (!d) return;

    d.status = "delivered";
    d.proof = {
      deliveredAt: nowLocaleString(),
      deliveredTo: $("deliveredTo").value,
      driverNotes: $("podNotes").value.trim(),
      photo: podPhotoData,
      signature: podSignatureData,
    };
    saveDeliveries();
    reoptimizeRoute({ force: true });
    toast("Delivery confirmed");
    openDetails(d.id);
  }

  // ---------- Print POD ----------
  function openPrint(id) {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return;
    detailsId = id;
    const p = d.proof || {};
    $("printContent").innerHTML = `
      <h2>Proof of Delivery</h2>
      <p><strong>${escapeHtml(settings.companyName || "RouteMate")}</strong></p>
      <p>Driver: ${escapeHtml(settings.driverName || "—")}</p>
      <hr>
      <p><strong>Customer:</strong> ${escapeHtml(d.customerName)}</p>
      <p><strong>Address:</strong> ${escapeHtml(fullAddress(d))}</p>
      <p><strong>Phone:</strong> ${escapeHtml(d.phone || "—")}</p>
      <p><strong>Reference:</strong> ${escapeHtml(d.reference || "—")}</p>
      <p><strong>Pickup time:</strong> ${escapeHtml(d.pickupTime || "—")}</p>
      <p><strong>Delivery window:</strong> ${escapeHtml(d.timeWindow || "—")}</p>
      <p><strong>Status:</strong> ${escapeHtml(STATUS_LABELS[d.status] || d.status)}</p>
      <p><strong>Delivered at:</strong> ${escapeHtml(p.deliveredAt || "—")}</p>
      <p><strong>Delivered to:</strong> ${escapeHtml(p.deliveredTo || "—")}</p>
      <p><strong>Driver notes:</strong> ${escapeHtml(p.driverNotes || "—")}</p>
      ${p.photo ? `<div class="proof-media"><p><strong>Photo</strong></p><img src="${p.photo}" alt="Photo"></div>` : ""}
      ${p.signature ? `<div class="proof-media"><p><strong>Signature</strong></p><img src="${p.signature}" alt="Signature"></div>` : ""}
      <p style="margin-top:24px;font-size:0.85rem;color:#666">Generated locally by RouteMate · ${escapeHtml(nowLocaleString())}</p>
    `;
    showScreen("print");
  }

  // ---------- WhatsApp ----------
  function buildWaMessage(template, d) {
    const name = d.customerName || "Customer";
    const time = d.timeWindow || "soon";
    const custom = settings.defaultMessage || DEFAULT_SETTINGS.defaultMessage;

    if (template === "planned") {
      return custom
        .replace(/\[Customer\]/gi, name)
        .replace(/\[Time\]/gi, time);
    }
    if (template === "on_the_way") {
      return `Hello ${name}, our driver is on the way with your delivery. Estimated arrival: ${time}.`;
    }
    return `Hello ${name}, your delivery has been successfully delivered. Thank you.`;
  }

  function openWhatsAppScreen(id) {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return;
    waDeliveryId = id;
    detailsId = id;
    $("waPhone").textContent = d.phone || "No phone number saved";
    $("waMessage").value = buildWaMessage("planned", d);
    document.querySelectorAll("#waTemplates .filter-chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.template === "planned");
    });
    showScreen("whatsapp");
  }

  function normalizePhone(phone) {
    return String(phone || "").replace(/[^\d+]/g, "");
  }

  function openWhatsApp() {
    const d = deliveries.find((x) => x.id === waDeliveryId);
    if (!d) return;
    const msg = $("waMessage").value.trim();
    if (!msg) {
      toast("Message is empty");
      return;
    }
    const phone = normalizePhone(d.phone);
    const encoded = encodeURIComponent(msg);
    const url = phone
      ? `https://wa.me/${phone.replace(/^\+/, "")}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // ---------- CSV Import ----------
  function downloadCsvTemplate() {
    const header =
      "Customer Name,Address,Postal Code,City,Phone,Date,Pickup Time,Time Window,Reference,Notes\n";
    const sample =
      'Jane Doe,10 Oak Street,1000,Brussels,+32470000000,2026-08-07,08:30,09:00-11:00,PKG-1001,Ring doorbell\n';
    const blob = new Blob([header + sample], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "routemate-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && next === "\n") i++;
        row.push(cell.trim());
        cell = "";
        if (row.some((c) => c !== "")) rows.push(row);
        row = [];
      } else {
        cell += ch;
      }
    }
    if (cell.length || row.length) {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
    }
    return rows;
  }

  function mapCsvRow(headers, values) {
    const map = {};
    headers.forEach((h, i) => {
      map[h.toLowerCase().replace(/\s+/g, " ").trim()] = values[i] || "";
    });
    const get = (...keys) => {
      for (const k of keys) {
        if (map[k] != null && map[k] !== "") return map[k];
      }
      return "";
    };
    return {
      customerName: get("customer name", "customer", "name"),
      address: get("address", "street"),
      postalCode: get("postal code", "postcode", "zip"),
      city: get("city"),
      phone: get("phone", "phone number", "mobile"),
      deliveryDate: get("date", "delivery date") || todayISO(),
      pickupTime: get("pickup time", "pickup"),
      timeWindow: get("time window", "delivery window", "time", "window"),
      reference: get("reference", "package", "package/reference number", "ref"),
      notes: get("notes", "note"),
    };
  }

  function handleCsvFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const rows = parseCsv(String(ev.target.result || ""));
      if (rows.length < 2) {
        toast("CSV has no data rows");
        return;
      }
      const headers = rows[0];
      pendingCsvRows = rows.slice(1).map((r) => mapCsvRow(headers, r)).filter((r) => r.customerName && r.address);
      renderCsvPreview();
    };
    reader.readAsText(file);
  }

  function renderCsvPreview() {
    $("csvPreviewCount").textContent = String(pendingCsvRows.length);
    if (!pendingCsvRows.length) {
      $("csvPreviewWrap").classList.add("hidden");
      toast("No valid rows found");
      return;
    }
    const cols = ["customerName", "address", "postalCode", "city", "phone", "deliveryDate", "pickupTime", "timeWindow", "reference", "notes"];
    const labels = ["Customer", "Address", "Postal", "City", "Phone", "Date", "Pickup", "Delivery", "Ref", "Notes"];
    let html = "<table><thead><tr>" + labels.map((l) => `<th>${l}</th>`).join("") + "</tr></thead><tbody>";
    pendingCsvRows.slice(0, 50).forEach((r) => {
      html += "<tr>" + cols.map((c) => `<td>${escapeHtml(r[c])}</td>`).join("") + "</tr>";
    });
    html += "</tbody></table>";
    $("csvPreview").innerHTML = html;
    $("csvPreviewWrap").classList.remove("hidden");
  }

  function confirmCsvImport() {
    if (!pendingCsvRows.length) return;
    let maxOrder = deliveries.reduce((m, d) => Math.max(m, d.stopOrder || 0), 0);
    pendingCsvRows.forEach((row) => {
      maxOrder += 1;
      deliveries.push({
        id: uid(),
        ...row,
        status: "pending",
        stopOrder: maxOrder,
        proof: null,
        createdAt: new Date().toISOString(),
      });
    });
    saveDeliveries();
    reoptimizeRoute({ force: true });
    const n = pendingCsvRows.length;
    pendingCsvRows = [];
    $("csvPreviewWrap").classList.add("hidden");
    $("csvFileInput").value = "";
    toast(`Imported ${n} deliveries · route reoptimized`);
    showScreen("deliveries");
  }

  function cancelCsvImport() {
    pendingCsvRows = [];
    $("csvPreviewWrap").classList.add("hidden");
    $("csvFileInput").value = "";
  }

  // ---------- Route Planner (auto-optimize by time, quick) ----------
  function getActiveStops() {
    return deliveries.filter(
      (d) => d.status === "pending" || d.status === "on_the_way"
    );
  }

  function postalNumber(code) {
    const n = parseInt(String(code || "").replace(/\D/g, ""), 10);
    return Number.isFinite(n) ? n : null;
  }

  /** Parse "14:00", "14h00", "2:00pm", "9.30" → minutes from midnight. */
  function parseClockToMinutes(text) {
    if (text == null || text === "") return null;
    const s = String(text).trim().toLowerCase();
    let m = s.match(/(\d{1,2})[:h.](\d{2})\s*(a\.?m\.?|p\.?m\.?)?/);
    if (m) {
      let h = parseInt(m[1], 10);
      const min = parseInt(m[2], 10);
      const ap = m[3] || "";
      if (ap.indexOf("p") === 0 && h < 12) h += 12;
      if (ap.indexOf("a") === 0 && h === 12) h = 0;
      if (h > 23 || min > 59) return null;
      return h * 60 + min;
    }
    m = s.match(/^(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)$/);
    if (!m) return null;
    let h = parseInt(m[1], 10);
    const ap = m[2] || "";
    if (ap.indexOf("p") === 0 && h < 12) h += 12;
    if (ap.indexOf("a") === 0 && h === 12) h = 0;
    if (h > 23) return null;
    return h * 60;
  }

  function parseTimeWindow(tw) {
    const s = String(tw || "").trim();
    if (!s) return { start: null, end: null };
    const parts = s.split(/\s*(?:-|–|—|to)\s*/i);
    const start = parseClockToMinutes(parts[0]);
    const end = parts[1] ? parseClockToMinutes(parts[1]) : start != null ? start + 60 : null;
    return { start, end };
  }

  function formatMinutes(mins) {
    if (mins == null || !Number.isFinite(mins)) return "";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
  }

  function stopTimeInfo(d) {
    const pickup = parseClockToMinutes(d.pickupTime);
    const win = parseTimeWindow(d.timeWindow);
    const deliveryStart = win.start;
    const deliveryEnd = win.end != null ? win.end : deliveryStart != null ? deliveryStart + 60 : null;
    // Earliest obligation drives order: pickup first when set, else delivery window start
    let sortMin = 24 * 60 + 60;
    if (pickup != null && deliveryStart != null) sortMin = Math.min(pickup, deliveryStart);
    else if (pickup != null) sortMin = pickup;
    else if (deliveryStart != null) sortMin = deliveryStart;
    const postal = postalNumber(d.postalCode);
    return {
      id: d.id,
      d,
      pickup,
      deliveryStart,
      deliveryEnd,
      sortMin,
      postal: postal != null ? postal : 999999,
    };
  }

  /**
   * Fast time-first route order:
   * 1) Sort by pickup / delivery window start
   * 2) Light adjacent swaps for nearby stops with similar times
   * O(n log n) + small O(n) passes — stays snappy for daily routes.
   */
  function optimizeStopOrder(stops) {
    if (!stops.length) return [];
    if (stops.length === 1) return [stops[0].id];

    const items = stops.map(stopTimeInfo);
    items.sort((a, b) => {
      if (a.sortMin !== b.sortMin) return a.sortMin - b.sortMin;
      if (a.postal !== b.postal) return a.postal - b.postal;
      return (a.d.customerName || "").localeCompare(b.d.customerName || "");
    });

    // Within a ~60 min band, prefer not jumping far in postal codes
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < items.length - 1; i++) {
        const prev = items[i - 1];
        const cur = items[i];
        const next = items[i + 1];
        if (Math.abs(cur.sortMin - next.sortMin) > 60) continue;
        // Don't put a later hard window before an earlier one
        if (next.sortMin + 1 < cur.sortMin) continue;
        const distNow =
          Math.abs(prev.postal - cur.postal) + Math.abs(cur.postal - next.postal);
        const distSwap =
          Math.abs(prev.postal - next.postal) + Math.abs(next.postal - cur.postal);
        if (distSwap + 20 < distNow) {
          items[i] = next;
          items[i + 1] = cur;
        }
      }
    }

    return items.map((item) => item.id);
  }

  function routeFingerprint() {
    const active = getActiveStops()
      .map(
        (d) =>
          d.id +
          "|" +
          (d.postalCode || "") +
          "|" +
          (d.city || "") +
          "|" +
          (d.address || "") +
          "|" +
          (d.pickupTime || "") +
          "|" +
          (d.timeWindow || "") +
          "|" +
          (d.deliveryDate || "") +
          "|" +
          d.status
      )
      .sort();
    const excluded = routeExcluded.slice().sort();
    return active.join(";") + "::" + excluded.join(",");
  }

  function applyStopOrdersFromRoute() {
    const selectedSet = new Set(routeSelected);
    routeSelected.forEach((id, i) => {
      const d = deliveries.find((x) => x.id === id);
      if (d) d.stopOrder = i + 1;
    });
    let next = routeSelected.length + 1;
    getActiveStops()
      .filter((d) => !selectedSet.has(d.id))
      .forEach((d) => {
        d.stopOrder = next++;
      });
  }

  /**
   * Rebuild routeSelected in optimized order for all active stops
   * that are not explicitly excluded by the driver.
   */
  function reoptimizeRoute(options) {
    const force = !!(options && options.force);
    const active = getActiveStops();
    const activeIds = new Set(active.map((d) => d.id));

    routeExcluded = routeExcluded.filter((id) => activeIds.has(id));
    const fp = routeFingerprint();

    if (!force && manualRouteOverride && fp === lastRouteFingerprint) {
      return false;
    }

    // Membership / address changes clear any temporary manual order
    if (fp !== lastRouteFingerprint) {
      manualRouteOverride = false;
    }

    const includable = active.filter((d) => !routeExcluded.includes(d.id));
    const before = routeSelected.slice();
    routeSelected = optimizeStopOrder(includable);
    applyStopOrdersFromRoute();
    saveDeliveries();
    saveRouteSelected();

    const changed =
      before.length !== routeSelected.length ||
      before.some((id, i) => id !== routeSelected[i]);
    lastRouteFingerprint = routeFingerprint();
    showOptimizedBadge = changed || force;
    manualRouteOverride = false;
    return changed;
  }

  function getPendingForRoute() {
    const pending = getActiveStops();
    const orderMap = {};
    routeSelected.forEach((id, i) => {
      orderMap[id] = i;
    });
    return pending.sort((a, b) => {
      const ao = orderMap[a.id] != null ? orderMap[a.id] : (a.stopOrder ?? 9999) + 1000;
      const bo = orderMap[b.id] != null ? orderMap[b.id] : (b.stopOrder ?? 9999) + 1000;
      return ao - bo;
    });
  }

  function renderRoutePlanner() {
    const list = $("routeStopList");
    const empty = $("emptyRoute");
    const badge = $("routeOptimizedBadge");
    const items = getPendingForRoute();

    const validIds = new Set(items.map((d) => d.id));
    routeSelected = routeSelected.filter((id) => validIds.has(id));
    routeExcluded = routeExcluded.filter((id) => validIds.has(id));

    // Auto-include any new active stops not excluded
    const hasMissing = items.some(
      (d) => !routeExcluded.includes(d.id) && !routeSelected.includes(d.id)
    );
    if (hasMissing) reoptimizeRoute({ force: true });

    // Refresh items after possible reoptimize
    const refreshed = getPendingForRoute();
    routeSelected = routeSelected.filter((id) =>
      refreshed.some((d) => d.id === id)
    );

    if (badge) {
      badge.classList.toggle("hidden", !showOptimizedBadge || !routeSelected.length);
    }

    if (!refreshed.length) {
      list.innerHTML = "";
      empty.classList.remove("hidden");
      $("routeSummary").classList.add("hidden");
      if (badge) badge.classList.add("hidden");
      return;
    }
    empty.classList.add("hidden");

    const selectedSet = new Set(routeSelected);
    const ordered = [
      ...routeSelected.map((id) => refreshed.find((d) => d.id === id)).filter(Boolean),
      ...refreshed.filter((d) => !selectedSet.has(d.id)),
    ];

    list.innerHTML = ordered
      .map((d) => {
        const checked = selectedSet.has(d.id);
        const stopNum = checked ? routeSelected.indexOf(d.id) + 1 : "–";
        return `
        <div class="route-item ${checked ? "selected" : ""}" draggable="true" data-id="${d.id}">
          <span class="drag-handle" title="Drag to reorder">⠿</span>
          <input type="checkbox" class="route-check" data-id="${d.id}" ${checked ? "checked" : ""}>
          <div class="route-item-body">
            <strong>#${stopNum} ${escapeHtml(d.customerName)}</strong>
            <span>${escapeHtml(fullAddress(d))}</span>
            <span>⏱ ${d.pickupTime ? "Pickup " + escapeHtml(d.pickupTime) + " · " : ""}Deliver ${escapeHtml(d.timeWindow || "—")}</span>
          </div>
          <div class="route-controls">
            <button type="button" class="icon-btn" data-route="up" data-id="${d.id}" aria-label="Move up">↑</button>
            <button type="button" class="icon-btn" data-route="down" data-id="${d.id}" aria-label="Move down">↓</button>
            <button type="button" class="icon-btn" data-route="remove" data-id="${d.id}" aria-label="Remove">✕</button>
          </div>
        </div>`;
      })
      .join("");

    updateRouteSummary();
    bindRouteDrag();
  }

  function updateRouteSummary() {
    const selected = routeSelected
      .map((id) => deliveries.find((d) => d.id === id))
      .filter(Boolean);
    const summary = $("routeSummary");
    if (!selected.length) {
      summary.classList.add("hidden");
      return;
    }
    summary.classList.remove("hidden");
    $("routeChain").textContent = selected
      .map((d, i) => `Stop ${i + 1}: ${d.customerName}`)
      .join(" → ");

    const note = $("mapsLimitNote");
    if (selected.length > 10) {
      note.textContent =
        "Google Maps directions URLs work best with up to ~10 waypoints. The first 10 time-optimized stops will be used. For longer routes, open Maps in batches.";
    } else {
      note.textContent =
        "Order is optimized quickly by pickup time, then delivery window (nearby stops with similar times stay together). Opens in Google Maps — no API key.";
    }

    applyStopOrdersFromRoute();
    saveDeliveries();
    saveRouteSelected();
  }

  function toggleRouteSelect(id, checked) {
    if (checked) {
      routeExcluded = routeExcluded.filter((x) => x !== id);
    } else {
      if (!routeExcluded.includes(id)) routeExcluded.push(id);
    }
    reoptimizeRoute({ force: true });
    renderRoutePlanner();
  }

  function moveRouteStop(id, dir) {
    const idx = routeSelected.indexOf(id);
    if (idx < 0) return;
    const swap = idx + dir;
    if (swap < 0 || swap >= routeSelected.length) return;
    const tmp = routeSelected[idx];
    routeSelected[idx] = routeSelected[swap];
    routeSelected[swap] = tmp;
    manualRouteOverride = true;
    showOptimizedBadge = false;
    lastRouteFingerprint = routeFingerprint();
    applyStopOrdersFromRoute();
    saveDeliveries();
    saveRouteSelected();
    renderRoutePlanner();
  }

  function removeRouteStop(id) {
    if (!routeExcluded.includes(id)) routeExcluded.push(id);
    reoptimizeRoute({ force: true });
    renderRoutePlanner();
  }

  function bindRouteDrag() {
    const list = $("routeStopList");
    list.querySelectorAll(".route-item").forEach((item) => {
      item.addEventListener("dragstart", (e) => {
        dragId = item.dataset.id;
        item.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });
      item.addEventListener("dragend", () => {
        item.classList.remove("dragging");
        dragId = null;
      });
      item.addEventListener("dragover", (e) => {
        e.preventDefault();
      });
      item.addEventListener("drop", (e) => {
        e.preventDefault();
        const targetId = item.dataset.id;
        if (!dragId || dragId === targetId) return;
        if (!routeSelected.includes(dragId)) {
          routeExcluded = routeExcluded.filter((x) => x !== dragId);
          routeSelected.push(dragId);
        }
        if (!routeSelected.includes(targetId)) {
          routeExcluded = routeExcluded.filter((x) => x !== targetId);
          routeSelected.push(targetId);
        }
        const from = routeSelected.indexOf(dragId);
        const to = routeSelected.indexOf(targetId);
        routeSelected.splice(from, 1);
        routeSelected.splice(to, 0, dragId);
        manualRouteOverride = true;
        showOptimizedBadge = false;
        lastRouteFingerprint = routeFingerprint();
        applyStopOrdersFromRoute();
        saveDeliveries();
        saveRouteSelected();
        renderRoutePlanner();
      });
    });
  }

  function openGoogleMapsRoute() {
    const selected = routeSelected
      .map((id) => deliveries.find((d) => d.id === id))
      .filter(Boolean);
    if (selected.length < 1) {
      toast("Select at least one stop");
      return;
    }

    // Google Maps directions URL supports origin / destination / waypoints
    // Limit waypoints for URL length (~10 total points is safe)
    const limited = selected.slice(0, 10);
    if (selected.length > 10) {
      toast("Opening first 10 stops in Google Maps");
    }

    const encodeAddr = (d) => encodeURIComponent(fullAddress(d));
    let url;
    if (limited.length === 1) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${encodeAddr(limited[0])}`;
    } else {
      const origin = encodeAddr(limited[0]);
      const destination = encodeAddr(limited[limited.length - 1]);
      const middle = limited.slice(1, -1).map(encodeAddr);
      url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
      if (middle.length) {
        url += `&waypoints=${middle.join("%7C")}`;
      }
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // ---------- Fuel ----------
  function syncFuelInputsFromSettings() {
    if (!$("fuelConsumption").dataset.touched) {
      $("fuelConsumption").value = settings.consumption;
    }
    if (!$("fuelPrice").dataset.touched) {
      $("fuelPrice").value = settings.fuelPrice;
    }
    if (!$("fuelRecordDate").value) {
      $("fuelRecordDate").value = todayISO();
    }
  }

  function updateFuelCalc() {
    const distance = Number($("fuelDistance").value) || 0;
    const consumption = Number($("fuelConsumption").value) || 0;
    const price = Number($("fuelPrice").value) || 0;
    const liters = (distance * consumption) / 100;
    const cost = liters * price;
    const perKm = distance > 0 ? cost / distance : 0;
    $("calcLiters").textContent = liters.toFixed(2) + " L";
    $("calcCost").textContent = "€" + cost.toFixed(2);
    $("calcPerKm").textContent = "€" + perKm.toFixed(2);
    updateDashboard();
  }

  function saveFuelRecord() {
    const distance = Number($("fuelDistance").value) || 0;
    const consumption = Number($("fuelConsumption").value) || 0;
    const price = Number($("fuelPrice").value) || 0;
    const liters = (distance * consumption) / 100;
    const cost = liters * price;
    if (distance <= 0) {
      toast("Enter a distance greater than 0");
      return;
    }
    fuelRecords.unshift({
      id: uid(),
      date: $("fuelRecordDate").value || todayISO(),
      distance,
      liters: Number(liters.toFixed(2)),
      fuelPrice: price,
      totalCost: Number(cost.toFixed(2)),
      notes: $("fuelNotes").value.trim(),
    });
    saveFuel();
    $("fuelNotes").value = "";
    renderFuelHistory();
    toast("Fuel record saved");
  }

  function renderFuelHistory() {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const monthTotal = fuelRecords
      .filter((r) => (r.date || "").startsWith(ym))
      .reduce((s, r) => s + (Number(r.totalCost) || 0), 0);
    $("monthFuelTotal").textContent = "€" + monthTotal.toFixed(2);

    const hist = $("fuelHistory");
    if (!fuelRecords.length) {
      hist.innerHTML = `<p class="empty-state">No fuel records yet.</p>`;
      return;
    }
    hist.innerHTML = fuelRecords
      .slice(0, 30)
      .map(
        (r) => `
      <div class="fuel-item">
        <strong>${escapeHtml(r.date)} — €${Number(r.totalCost).toFixed(2)}</strong>
        <span class="muted">${Number(r.distance).toFixed(1)} km · ${Number(r.liters).toFixed(2)} L · €${Number(r.fuelPrice).toFixed(2)}/L</span>
        ${r.notes ? `<div class="muted">${escapeHtml(r.notes)}</div>` : ""}
      </div>`
      )
      .join("");
  }

  // ---------- Settings / Backup ----------
  function fillSettingsForm() {
    $("settingDriverName").value = settings.driverName || "";
    $("settingCompanyName").value = settings.companyName || "";
    $("settingVehicle").value = settings.vehicle || "";
    $("settingConsumption").value = settings.consumption;
    $("settingFuelPrice").value = settings.fuelPrice;
    $("settingDefaultMessage").value = settings.defaultMessage || "";
  }

  function saveSettingsFromForm(e) {
    e.preventDefault();
    settings = {
      driverName: $("settingDriverName").value.trim(),
      companyName: $("settingCompanyName").value.trim(),
      vehicle: $("settingVehicle").value.trim(),
      consumption: Number($("settingConsumption").value) || 8,
      fuelPrice: Number($("settingFuelPrice").value) || 1.7,
      defaultMessage: $("settingDefaultMessage").value.trim() || DEFAULT_SETTINGS.defaultMessage,
    };
    saveSettings();
    // Refresh fuel defaults next time
    delete $("fuelConsumption").dataset.touched;
    delete $("fuelPrice").dataset.touched;
    toast("Settings saved");
  }

  function backupData() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      deliveries,
      fuelRecords,
      settings,
      routeSelected,
      routeExcluded,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `routemate-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Backup downloaded");
  }

  function restoreData(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data || !Array.isArray(data.deliveries)) {
          throw new Error("Invalid backup");
        }
        if (!confirm("Restore will replace current deliveries, fuel records, and settings. Continue?")) {
          return;
        }
        deliveries = data.deliveries || [];
        fuelRecords = data.fuelRecords || [];
        settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
        routeSelected = data.routeSelected || [];
        routeExcluded = data.routeExcluded || [];
        saveDeliveries();
        saveFuel();
        saveSettings();
        reoptimizeRoute({ force: true });
        toast("Backup restored · route reoptimized");
        showScreen("dashboard");
      } catch (err) {
        toast("Could not restore backup");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  }

  function clearAllData() {
    if (!confirm("Delete ALL deliveries, fuel records, photos, and settings on this device?")) {
      return;
    }
    if (!confirm("This cannot be undone. Are you sure?")) return;
    deliveries = [];
    fuelRecords = [];
    settings = { ...DEFAULT_SETTINGS };
    routeSelected = [];
    routeExcluded = [];
    manualRouteOverride = false;
    lastRouteFingerprint = "";
    localStorage.removeItem(KEYS.deliveries);
    localStorage.removeItem(KEYS.fuel);
    localStorage.removeItem(KEYS.settings);
    localStorage.removeItem(KEYS.routeOrder);
    localStorage.removeItem(KEYS.selectedRoute);
    localStorage.removeItem(KEYS.routeExcluded);
    toast("All data cleared");
    showScreen("dashboard");
  }

  // ---------- Demo data ----------
  function loadDemoDeliveries() {
    if (deliveries.length && !confirm("Add 5 demo deliveries to your current list?")) {
      return;
    }
    const today = todayISO();
    const demos = [
      {
        customerName: "Alice Martin",
        address: "12 Rue de la Loi",
        postalCode: "1000",
        city: "Brussels",
        phone: "+32470111222",
        deliveryDate: today,
        pickupTime: "08:00",
        timeWindow: "09:00-11:00",
        reference: "PKG-DEMO-001",
        notes: "Apartment 3B, buzz Martin",
      },
      {
        customerName: "Bob Nguyen",
        address: "45 Avenue Louise",
        postalCode: "1050",
        city: "Ixelles",
        phone: "+32470333444",
        deliveryDate: today,
        pickupTime: "10:00",
        timeWindow: "11:00-13:00",
        reference: "PKG-DEMO-002",
        notes: "Leave with reception",
      },
      {
        customerName: "Clara Dubois",
        address: "8 Place Flagey",
        postalCode: "1050",
        city: "Ixelles",
        phone: "+32470555666",
        deliveryDate: today,
        pickupTime: "12:00",
        timeWindow: "13:00-15:00",
        reference: "PKG-DEMO-003",
        notes: "Call on arrival",
      },
      {
        customerName: "David Peeters",
        address: "22 Meir",
        postalCode: "2000",
        city: "Antwerp",
        phone: "+32470777888",
        deliveryDate: today,
        pickupTime: "13:30",
        timeWindow: "14:00-16:00",
        reference: "PKG-DEMO-004",
        notes: "Office building, floor 2",
      },
      {
        customerName: "Emma Rossi",
        address: "3 Korenmarkt",
        postalCode: "9000",
        city: "Ghent",
        phone: "+32470999000",
        deliveryDate: today,
        pickupTime: "15:00",
        timeWindow: "16:00-18:00",
        reference: "PKG-DEMO-005",
        notes: "Ring twice",
      },
    ];

    let maxOrder = deliveries.reduce((m, d) => Math.max(m, d.stopOrder || 0), 0);
    demos.forEach((row) => {
      maxOrder += 1;
      deliveries.push({
        id: uid(),
        ...row,
        status: "pending",
        stopOrder: maxOrder,
        proof: null,
        createdAt: new Date().toISOString(),
      });
    });
    saveDeliveries();
    reoptimizeRoute({ force: true });
    toast("5 demo deliveries loaded · route optimized");
    showScreen("deliveries");
  }

  // ---------- Event wiring ----------
  function onAction(action) {
    switch (action) {
      case "show-add-delivery":
        openAddDelivery();
        break;
      case "show-import":
        showScreen("import");
        break;
      case "show-route":
        showScreen("route");
        break;
      case "show-deliveries":
        currentFilter = "all";
        updateFilterChips();
        showScreen("deliveries");
        break;
      case "show-deliveries-today":
        currentFilter = "today";
        updateFilterChips();
        showScreen("deliveries");
        break;
      case "show-fuel":
        showScreen("fuel");
        break;
      case "load-demo":
        loadDemoDeliveries();
        break;
      case "cancel-form":
        editingId = null;
        showScreen("deliveries");
        break;
      case "cancel-pod":
        if (podDeliveryId) openDetails(podDeliveryId);
        else showScreen("deliveries");
        break;
      case "back-details":
        if (detailsId) openDetails(detailsId);
        else showScreen("deliveries");
        break;
      default:
        break;
    }
  }

  function updateFilterChips() {
    document.querySelectorAll("#statusFilters .filter-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.filter === currentFilter);
    });
  }

  function handleDelegatedClick(e) {
    const actionEl = e.target.closest("[data-action]");
    if (actionEl) {
      onAction(actionEl.dataset.action);
      return;
    }

    const nav = e.target.closest(".nav-item");
    if (nav) {
      showScreen(nav.dataset.nav);
      return;
    }

    const filter = e.target.closest("#statusFilters .filter-chip");
    if (filter) {
      currentFilter = filter.dataset.filter;
      updateFilterChips();
      renderDeliveryList();
      return;
    }

    const waTpl = e.target.closest("#waTemplates .filter-chip");
    if (waTpl) {
      document.querySelectorAll("#waTemplates .filter-chip").forEach((c) => c.classList.remove("active"));
      waTpl.classList.add("active");
      const d = deliveries.find((x) => x.id === waDeliveryId);
      if (d) $("waMessage").value = buildWaMessage(waTpl.dataset.template, d);
      return;
    }

    const actBtn = e.target.closest("[data-act]");
    if (actBtn) {
      const id = actBtn.dataset.id;
      const act = actBtn.dataset.act;
      if (act === "view") openDetails(id);
      else if (act === "edit") openEditDelivery(id);
      else if (act === "delete") deleteDelivery(id);
      else if (act === "mark") openPod(id);
      else if (act === "status-way") setStatus(id, "on_the_way");
      else if (act === "status-fail") setStatus(id, "failed");
      else if (act === "whatsapp") openWhatsAppScreen(id);
      else if (act === "print") openPrint(id);
      return;
    }

    const routeBtn = e.target.closest("[data-route]");
    if (routeBtn) {
      const id = routeBtn.dataset.id;
      const op = routeBtn.dataset.route;
      if (op === "up") moveRouteStop(id, -1);
      else if (op === "down") moveRouteStop(id, 1);
      else if (op === "remove") removeRouteStop(id);
    }
  }

  function init() {
    loadAll();
    reoptimizeRoute({ force: true });
    setupSignatureCanvas();
    clearSignature();

    document.addEventListener("click", handleDelegatedClick);

    $("deliveryForm").addEventListener("submit", saveDeliveryFromForm);
    $("settingsForm").addEventListener("submit", saveSettingsFromForm);

    $("searchInput").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderDeliveryList();
    });

    $("downloadTemplateBtn").addEventListener("click", downloadCsvTemplate);
    $("csvFileInput").addEventListener("change", handleCsvFile);
    $("confirmImportBtn").addEventListener("click", confirmCsvImport);
    $("cancelImportBtn").addEventListener("click", cancelCsvImport);

    $("routeStopList").addEventListener("change", (e) => {
      if (e.target.classList.contains("route-check")) {
        toggleRouteSelect(e.target.dataset.id, e.target.checked);
      }
    });
    $("openMapsBtn").addEventListener("click", openGoogleMapsRoute);

    ["fuelDistance", "fuelConsumption", "fuelPrice"].forEach((id) => {
      $(id).addEventListener("input", () => {
        if (id !== "fuelDistance") $(id).dataset.touched = "1";
        updateFuelCalc();
      });
    });
    $("saveFuelRecordBtn").addEventListener("click", saveFuelRecord);

    $("podPhotoInput").addEventListener("change", handlePodPhoto);
    $("clearSignatureBtn").addEventListener("click", clearSignature);
    $("saveSignatureBtn").addEventListener("click", saveSignature);
    $("confirmPodBtn").addEventListener("click", confirmPod);

    $("openWhatsAppBtn").addEventListener("click", openWhatsApp);
    $("doPrintBtn").addEventListener("click", () => window.print());

    $("backupBtn").addEventListener("click", backupData);
    $("restoreInput").addEventListener("change", restoreData);
    $("clearDataBtn").addEventListener("click", clearAllData);

    // Seed fuel distance estimate on dashboard
    $("fuelDistance").value = estimateRouteDistance();
    syncFuelInputsFromSettings();
    updateFuelCalc();
    showScreen("dashboard");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
