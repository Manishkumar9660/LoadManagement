let allLeads = [];

const formatDate = (value) => new Intl.DateTimeFormat("en", {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
}).format(new Date(value));

const initials = (name) => name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

function renderLeads(leads) {
  const body = document.querySelector("#lead-rows");
  if (!leads.length) {
    body.innerHTML = `<tr><td colspan="6" class="empty">No leads yet. <a href="/">Submit the first inquiry →</a></td></tr>`;
    return;
  }
  body.innerHTML = leads.map((lead) => `
    <tr>
      <td><div class="lead-cell"><span class="table-avatar">${initials(lead.name)}</span><div><strong>${escapeHtml(lead.name)}</strong><small>${escapeHtml(lead.email)}</small></div></div></td>
      <td>${escapeHtml(lead.interest)}</td>
      <td><span class="email-state ${lead.email_status === "Failed" ? "failed" : ""}">${escapeHtml(lead.email_status)}</span></td>
      <td><div class="engagement-pills"><span title="Email opens">◉ ${lead.opens || 0}</span><span title="Link clicks">↗ ${lead.clicks || 0}</span></div></td>
      <td><select class="status-select status-${lead.status.toLowerCase()}" data-id="${lead.id}">
        ${["New", "Contacted", "Qualified", "Converted", "Lost"].map((status) => `<option ${status === lead.status ? "selected" : ""}>${status}</option>`).join("")}
      </select></td>
      <td>${formatDate(lead.created_at)}</td>
    </tr>`).join("");

  document.querySelectorAll(".status-select").forEach((select) => select.addEventListener("change", updateStatus));
}

function escapeHtml(value = "") {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

async function updateStatus(event) {
  const select = event.currentTarget;
  const response = await fetch(`/api/leads/${select.dataset.id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: select.value }),
  });
  if (response.ok) loadDashboard();
}

async function loadDashboard() {
  const [leadResponse, metricResponse] = await Promise.all([fetch("/api/leads"), fetch("/api/metrics")]);
  allLeads = await leadResponse.json();
  const metrics = await metricResponse.json();
  document.querySelector("#metric-total").textContent = metrics.total;
  document.querySelector("#metric-emailed").textContent = metrics.emailed;
  document.querySelector("#metric-opened").textContent = metrics.opened;
  document.querySelector("#metric-clicked").textContent = metrics.clicked;
  document.querySelector("#metric-conversion").textContent = `${metrics.conversionRate}%`;
  document.querySelector("#open-detail").textContent = `${metrics.totalOpens} total opens`;
  document.querySelector("#click-detail").textContent = `${metrics.totalClicks} total clicks`;
  renderLeads(allLeads);
}

document.querySelector("#search").addEventListener("input", (event) => {
  const term = event.target.value.toLowerCase();
  renderLeads(allLeads.filter((lead) => [lead.name, lead.email, lead.company, lead.interest].join(" ").toLowerCase().includes(term)));
});
document.querySelector("#refresh").addEventListener("click", loadDashboard);
loadDashboard().catch(() => {
  document.querySelector("#lead-rows").innerHTML = `<tr><td colspan="6" class="empty">Dashboard data could not be loaded.</td></tr>`;
});

