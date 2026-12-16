import { Verity } from "@verityjs/browser";

const verity = new Verity({ collectionTimeoutMs: 1500 });
let lastReport = null;

const $ = (id) => document.getElementById(id);

$("collect").addEventListener("click", async () => {
  $("status").textContent = "collecting…";
  try {
    lastReport = await verity.collect();
  } catch (err) {
    $("status").textContent = `failed: ${err}`;
    return;
  }
  $("status").textContent =
    `done in ${Math.round(lastReport.collection.durationMs)} ms — ` +
    `${lastReport.collection.completed} completed, ${lastReport.collection.failed} failed, ` +
    `${lastReport.collection.skipped} skipped (${lastReport.collection.skippedCollectors.join(", ") || "none"})`;
  renderSignals(lastReport);
  renderAssessment(lastReport);
  $("results").classList.remove("hidden");
  $("send").classList.remove("hidden");
  $("raw").classList.remove("hidden");
  $("raw-json").textContent = JSON.stringify(lastReport, null, 2);
});

$("send-btn").addEventListener("click", async () => {
  if (!lastReport) return;
  $("send-status").textContent = "sending…";
  const result = await verity.send(lastReport, { endpoint: $("endpoint").value });
  $("send-status").textContent = result.delivered
    ? `delivered (HTTP ${result.status}, ${result.attempts} attempt(s))`
    : `not delivered: ${result.errorCode}${result.status ? ` (HTTP ${result.status})` : ""}`;
});

function renderSignals(report) {
  const tbody = document.querySelector("#results tbody");
  tbody.textContent = "";
  for (const signal of report.signals) {
    const row = document.createElement("tr");
    row.append(
      cell(signal.name),
      cell(signal.status + (signal.errorCode ? ` (${signal.errorCode})` : "")),
      cell(signal.durationMs.toFixed(1)),
      cell(signal.value === undefined ? "—" : JSON.stringify(signal.value)),
    );
    tbody.append(row);
  }
}

function renderAssessment(report) {
  const box = $("assessment");
  if (!report.assessment) {
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  const a = report.assessment;
  $("assessment-summary").textContent =
    `score ${a.score}/100 · level "${a.level}" · ruleset ${a.rulesetVersion}. ` +
    `The score is a prioritisation aid, not a verdict.`;
  const list = $("findings");
  list.textContent = "";
  for (const f of a.findings) {
    const li = document.createElement("li");
    li.innerHTML = "";
    const title = document.createElement("strong");
    title.textContent = `${f.code} [${f.severity}] `;
    const body = document.createElement("span");
    body.textContent = f.explanation;
    const limits = document.createElement("div");
    limits.className = "muted";
    limits.textContent = `Limitations: ${f.limitations}`;
    li.append(title, body, limits);
    list.append(li);
  }
  if (a.findings.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No findings — nothing unusual was detected in the technical environment.";
    list.append(li);
  }
}

function cell(text) {
  const td = document.createElement("td");
  td.textContent = text;
  return td;
}
