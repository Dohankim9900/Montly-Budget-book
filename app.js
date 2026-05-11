const STORAGE_KEY = "monthly-budget-app-v1";

const months = Array.from({ length: 12 }, (_, index) => `${String(index + 1).padStart(2, "0")}월`);
const categories = ["식비", "교통", "쇼핑", "생활", "구독", "통신", "보험", "문화", "건강", "기타"];
const defaultBudgets = {
  식비: 400000,
  교통: 120000,
  쇼핑: 300000,
  생활: 200000,
  구독: 50000,
  통신: 70000,
  보험: 100000,
  문화: 200000,
  건강: 100000,
  기타: 100000,
};

const sampleRows = [
  { name: "마샬 스피커", category: "쇼핑", planned: 79000, memo: "" },
  { name: "오르리 선글라스", category: "쇼핑", planned: 177000, memo: "" },
  { name: "헬로키티 선풍기", category: "생활", planned: "", memo: "" },
  { name: "키보드 무선", category: "생활", planned: 28000, memo: "" },
  { name: "갚을 돈1", category: "기타", planned: 300000, memo: "" },
  { name: "갚을 돈2", category: "기타", planned: 50000, memo: "" },
  { name: "콘서트 티켓", category: "문화", planned: 110000, memo: "" },
];

const state = loadState();
let selectedMonth = state.selectedMonth || "01월";

const elements = {
  monthSelect: document.querySelector("#monthSelect"),
  salaryInput: document.querySelector("#salaryInput"),
  bankSavingInput: document.querySelector("#bankSavingInput"),
  subscriptionInput: document.querySelector("#subscriptionInput"),
  depositInput: document.querySelector("#depositInput"),
  stockInput: document.querySelector("#stockInput"),
  emergencyInput: document.querySelector("#emergencyInput"),
  ledgerBody: document.querySelector("#ledgerBody"),
  categorySummary: document.querySelector("#categorySummary"),
  budgetEditor: document.querySelector("#budgetEditor"),
  addRowBtn: document.querySelector("#addRowBtn"),
  clearEmptyBtn: document.querySelector("#clearEmptyBtn"),
  resetMonthBtn: document.querySelector("#resetMonthBtn"),
  exportBtn: document.querySelector("#exportBtn"),
  importInput: document.querySelector("#importInput"),
  saveState: document.querySelector("#saveState"),
  kpiSalary: document.querySelector("#kpiSalary"),
  kpiPlanned: document.querySelector("#kpiPlanned"),
  kpiPlannedRate: document.querySelector("#kpiPlannedRate"),
  kpiSavings: document.querySelector("#kpiSavings"),
  kpiSavingsRate: document.querySelector("#kpiSavingsRate"),
  kpiRemaining: document.querySelector("#kpiRemaining"),
  kpiRemainingRate: document.querySelector("#kpiRemainingRate"),
};

init();

function init() {
  renderMonthOptions();
  renderAll();
  bindEvents();
}

function createDefaultMonth(month) {
  const monthIndex = months.indexOf(month);
  const salary = monthIndex % 2 === 0 ? 2400000 : 2450000;
  const rows = month === "01월" ? sampleRows.map((row) => ({ ...row })) : [createEmptyRow()];

  return {
    salary,
    savings: {
      bank: 700000,
      subscription: 0,
      deposit: 0,
      stock: 0,
      emergency: 0,
    },
    rows,
  };
}

function createZeroMonth() {
  return {
    salary: 0,
    savings: {
      bank: 0,
      subscription: 0,
      deposit: 0,
      stock: 0,
      emergency: 0,
    },
    rows: [
      {
        name: "",
        category: "기타",
        planned: 0,
        memo: "",
      },
    ],
  };
}

function createEmptyRow() {
  return {
    name: "",
    category: "기타",
    planned: "",
    memo: "",
  };
}

function createDefaultState() {
  return {
    selectedMonth: "01월",
    budgets: { ...defaultBudgets },
    months: Object.fromEntries(months.map((month) => [month, createDefaultMonth(month)])),
  };
}

function loadState() {
  const fallback = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return normalizeState(parsed, fallback);
  } catch {
    return fallback;
  }
}

function normalizeState(data, fallback) {
  const normalized = {
    selectedMonth: months.includes(data?.selectedMonth) ? data.selectedMonth : fallback.selectedMonth,
    budgets: { ...defaultBudgets, ...(data?.budgets || {}) },
    months: {},
  };

  months.forEach((month) => {
    const source = data?.months?.[month] || fallback.months[month];
    normalized.months[month] = {
      salary: toNumber(source.salary),
      savings: {
        bank: toNumber(source.savings?.bank),
        subscription: toNumber(source.savings?.subscription),
        deposit: toNumber(source.savings?.deposit),
        stock: toNumber(source.savings?.stock),
        emergency: toNumber(source.savings?.emergency),
      },
      rows: Array.isArray(source.rows) && source.rows.length
        ? source.rows.map((row) => ({
            name: String(row.name || ""),
            category: categories.includes(row.category) ? row.category : "기타",
            planned: row.planned === "" ? "" : toNumber(row.planned),
            memo: String(row.memo || ""),
          }))
        : [createEmptyRow()],
    };
  });

  return normalized;
}

function bindEvents() {
  elements.monthSelect.addEventListener("change", () => {
    selectedMonth = elements.monthSelect.value;
    state.selectedMonth = selectedMonth;
    saveState();
    renderAll();
  });

  [
    ["salaryInput", "salary"],
    ["bankSavingInput", "bank"],
    ["subscriptionInput", "subscription"],
    ["depositInput", "deposit"],
    ["stockInput", "stock"],
    ["emergencyInput", "emergency"],
  ].forEach(([elementKey, field]) => {
    elements[elementKey].addEventListener("input", (event) => {
      const month = getCurrentMonth();
      if (field === "salary") {
        month.salary = toNumber(event.target.value);
      } else {
        month.savings[field] = toNumber(event.target.value);
      }
      saveAndRenderSummaries();
    });
  });

  elements.addRowBtn.addEventListener("click", () => {
    getCurrentMonth().rows.push(createEmptyRow());
    saveState();
    renderLedger();
    renderSummaries();
  });

  elements.clearEmptyBtn.addEventListener("click", () => {
    const month = getCurrentMonth();
    month.rows = month.rows.filter((row) => !isRowEmpty(row));
    if (!month.rows.length) month.rows.push(createEmptyRow());
    saveState();
    renderLedger();
    renderSummaries();
  });

  elements.resetMonthBtn.addEventListener("click", () => {
    const confirmed = window.confirm(`${selectedMonth} 데이터를 모두 0으로 초기화할까요?`);
    if (!confirmed) return;
    state.months[selectedMonth] = createZeroMonth();
    saveState();
    renderAll();
  });

  elements.exportBtn.addEventListener("click", exportBackup);
  elements.importInput.addEventListener("change", importBackup);
}

function renderMonthOptions() {
  elements.monthSelect.innerHTML = months
    .map((month) => `<option value="${month}">${month}</option>`)
    .join("");
  elements.monthSelect.value = selectedMonth;
}

function renderAll() {
  elements.monthSelect.value = selectedMonth;
  renderInputs();
  renderLedger();
  renderBudgetEditor();
  renderSummaries();
}

function renderInputs() {
  const month = getCurrentMonth();
  elements.salaryInput.value = month.salary;
  elements.bankSavingInput.value = month.savings.bank;
  elements.subscriptionInput.value = month.savings.subscription;
  elements.depositInput.value = month.savings.deposit;
  elements.stockInput.value = month.savings.stock;
  elements.emergencyInput.value = month.savings.emergency;
}

function renderLedger() {
  const rows = getCurrentMonth().rows;
  elements.ledgerBody.innerHTML = rows.map((row, index) => renderLedgerRow(row, index)).join("");

  elements.ledgerBody.querySelectorAll("[data-field]").forEach((field) => {
    field.addEventListener("input", handleLedgerInput);
    field.addEventListener("change", handleLedgerInput);
  });

  elements.ledgerBody.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.delete);
      const rows = getCurrentMonth().rows;
      rows.splice(index, 1);
      if (!rows.length) rows.push(createEmptyRow());
      saveState();
      renderLedger();
      renderSummaries();
    });
  });
}

function renderLedgerRow(row, index) {
  const planned = row.planned === "" ? "" : row.planned;

  return `
    <tr>
      <td><input data-index="${index}" data-field="name" value="${escapeHtml(row.name)}" aria-label="상품명" /></td>
      <td>
        <select data-index="${index}" data-field="category" aria-label="카테고리">
          ${categories.map((category) => `<option value="${category}" ${category === row.category ? "selected" : ""}>${category}</option>`).join("")}
        </select>
      </td>
      <td><input class="money-input" data-index="${index}" data-field="planned" type="number" min="0" step="1000" inputmode="numeric" value="${planned}" aria-label="예정금액" /></td>
      <td><input data-index="${index}" data-field="memo" value="${escapeHtml(row.memo)}" aria-label="메모" /></td>
      <td><button class="delete-row" type="button" data-delete="${index}" aria-label="행 삭제">x</button></td>
    </tr>
  `;
}

function handleLedgerInput(event) {
  const index = Number(event.target.dataset.index);
  const field = event.target.dataset.field;
  const row = getCurrentMonth().rows[index];

  if (!row) return;
  if (field === "planned") {
    row[field] = event.target.value === "" ? "" : toNumber(event.target.value);
  } else {
    row[field] = event.target.value;
  }

  saveState();
  renderSummaries();
}

function renderBudgetEditor() {
  elements.budgetEditor.innerHTML = categories
    .map((category) => `
      <div class="budget-row">
        <label for="budget-${category}">${category}</label>
        <input id="budget-${category}" class="money-input" type="number" min="0" step="1000" inputmode="numeric" value="${state.budgets[category] || 0}" data-budget="${category}" />
      </div>
    `)
    .join("");

  elements.budgetEditor.querySelectorAll("[data-budget]").forEach((input) => {
    input.addEventListener("input", (event) => {
      state.budgets[event.target.dataset.budget] = toNumber(event.target.value);
      saveAndRenderSummaries();
    });
  });
}

function renderSummaries() {
  const month = getCurrentMonth();
  const summary = calculateMonth(month);
  const plannedRate = summary.salary ? summary.plannedTotal / summary.salary : 0;
  const savingsRate = summary.salary ? summary.savingsTotal / summary.salary : 0;
  const remainingRate = summary.salary ? summary.remaining / summary.salary : 0;

  elements.kpiSalary.textContent = formatCurrency(summary.salary);
  elements.kpiPlanned.textContent = formatCurrency(summary.plannedTotal);
  elements.kpiPlannedRate.textContent = `월급의 ${formatPercent(plannedRate)}`;
  elements.kpiSavings.textContent = formatCurrency(summary.savingsTotal);
  elements.kpiSavingsRate.textContent = `월급의 ${formatPercent(savingsRate)}`;
  elements.kpiRemaining.textContent = formatCurrency(summary.remaining);
  elements.kpiRemainingRate.textContent = `월급의 ${formatPercent(remainingRate)}`;

  renderCategorySummary(summary.categoryTotals);
}

function renderCategorySummary(categoryTotals) {
  elements.categorySummary.innerHTML = categories
    .map((category) => {
      const budget = toNumber(state.budgets[category]);
      const planned = categoryTotals[category]?.planned || 0;
      const basis = budget > 0 ? budget : Math.max(planned, 1);
      const plannedWidth = Math.min((planned / basis) * 100, 100);

      return `
        <div class="category-row">
          <div class="category-top">
            <span class="category-name">${category}</span>
            <span class="category-meta">예정 ${formatCurrency(planned)}</span>
          </div>
          <div class="bar-track" aria-hidden="true"><div class="bar-fill" style="width: ${plannedWidth}%"></div></div>
          <span class="category-meta">예산 ${formatCurrency(budget)} / 예정잔액 ${formatCurrency(budget - planned)}</span>
        </div>
      `;
    })
    .join("");
}

function calculateMonth(month) {
  const savingsTotal = Object.values(month.savings).reduce((sum, value) => sum + toNumber(value), 0);
  const categoryTotals = Object.fromEntries(categories.map((category) => [category, { planned: 0 }]));

  month.rows.forEach((row) => {
    const category = categories.includes(row.category) ? row.category : "기타";
    categoryTotals[category].planned += toNumber(row.planned);
  });

  const plannedTotal = Object.values(categoryTotals).reduce((sum, item) => sum + item.planned, 0);
  const salary = toNumber(month.salary);

  return {
    salary,
    savingsTotal,
    plannedTotal,
    remaining: salary - savingsTotal - plannedTotal,
    categoryTotals,
  };
}

function saveAndRenderSummaries() {
  saveState();
  renderSummaries();
}

function saveState() {
  state.selectedMonth = selectedMonth;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  elements.saveState.textContent = `${selectedMonth} 자동 저장됨`;
}

function getCurrentMonth() {
  if (!state.months[selectedMonth]) {
    state.months[selectedMonth] = createDefaultMonth(selectedMonth);
  }
  return state.months[selectedMonth];
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "monthly-budget-backup.json";
  link.click();
  URL.revokeObjectURL(url);
}

function importBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = normalizeState(JSON.parse(String(reader.result)), createDefaultState());
      Object.assign(state, imported);
      selectedMonth = state.selectedMonth;
      saveState();
      renderMonthOptions();
      renderAll();
    } catch {
      window.alert("백업 파일을 읽을 수 없습니다.");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function isRowEmpty(row) {
  return !row.name && !row.memo && toNumber(row.planned) === 0;
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency: "KRW",
    maximumFractionDigits: 0,
  }).format(toNumber(value));
}

function formatPercent(value) {
  return `${(toNumber(value) * 100).toFixed(1)}%`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
