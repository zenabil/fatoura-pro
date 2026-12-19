/* ============================================================
   فاتورة برو — Invoice Generator
   تطبيق عميل بالكامل (Client-side). لا يوجد خادم، بياناتك محلية.
   ============================================================ */

// ضع هنا رابط الدفع الخاص بك (Gumroad / PayPal / Stripe / بيرباي...) لتفعيل زر الشراء
const PAYMENT_URL = "https://gumroad.com/l/your-product"; // <-- غيّر هذا الرابط

const STORAGE_KEY = "invoicepro_saved_v1";
const DRAFT_KEY = "invoicepro_draft_v1";

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const CURRENCIES = {
  SAR: "ر.س", USD: "$", EUR: "€", AED: "د.إ", EGP: "ج.م", MAD: "د.م", TRY: "₺", GBP: "£"
};

/* ---------- State ---------- */
function emptyInvoice() {
  const today = new Date();
  const due = new Date(today.getTime() + 14 * 86400000);
  return {
    id: "inv_" + Date.now(),
    fromName: "", fromEmail: "", fromPhone: "", fromAddress: "",
    toName: "", toEmail: "", toPhone: "", toAddress: "",
    number: "INV-" + String(Math.floor(Math.random() * 900) + 100),
    date: today.toISOString().slice(0, 10),
    dueDate: due.toISOString().slice(0, 10),
    currency: "SAR",
    notes: "شكراً لتعاونكم. يرجى الدفع خلال 14 يوماً.",
    taxRate: 15, discountRate: 0, paidAmount: 0,
    items: [{ desc: "وصف الخدمة أو المنتج", qty: 1, rate: 0 }]
  };
}

let current = loadDraft() || emptyInvoice();

/* ---------- Persistence ---------- */
function getSaved() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function setSaved(list) { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); }
function saveDraft() { localStorage.setItem(DRAFT_KEY, JSON.stringify(current)); }
function loadDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); }
  catch { return null; }
}

/* ---------- Helpers ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const num = (v) => Number(v) || 0;
const fmt = (v) => num(v).toLocaleString("ar-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function calc() {
  const sub = current.items.reduce((sum, it) => sum + num(it.qty) * num(it.rate), 0);
  const disc = sub * num(current.discountRate) / 100;
  const afterDisc = sub - disc;
  const tax = afterDisc * num(current.taxRate) / 100;
  const total = afterDisc + tax;
  const paid = num(current.paidAmount);
  return { sub, disc, tax, total, due: total - paid };
}

/* ---------- Render form fields ---------- */
function fillForm() {
  $$("[data-field]").forEach(el => {
    const f = el.dataset.field;
    if (el.type === "number") el.value = current[f];
    else el.value = current[f] ?? "";
  });
  renderItems();
  renderSavedList();
  renderPreview();
}

function bindFields() {
  $$("[data-field]").forEach(el => {
    el.addEventListener("input", () => {
      const f = el.dataset.field;
      current[f] = el.type === "number" ? num(el.value) : el.value;
      saveDraft();
      renderPreview();
    });
  });
}

/* ---------- Items ---------- */
function renderItems() {
  const box = $("#itemsContainer");
  box.innerHTML = current.items.map((it, i) => `
    <div class="item-row" data-index="${i}">
      <label>الوصف<input type="text" data-item="desc" value="${esc(it.desc)}" /></label>
      <label>الكمية<input type="number" data-item="qty" min="0" step="0.5" value="${it.qty}" /></label>
      <label>السعر<input type="number" data-item="rate" min="0" step="0.01" value="${it.rate}" /></label>
      <label>المبلغ<input type="text" value="${fmt(num(it.qty) * num(it.rate))}" disabled /></label>
      <button class="remove-item" data-remove="${i}" title="حذف">×</button>
    </div>`).join("");

  $$("[data-item]", box).forEach(el => {
    el.addEventListener("input", () => {
      const i = +el.closest(".item-row").dataset.index;
      current.items[i][el.dataset.item] = el.type === "number" ? num(el.value) : el.value;
      // تحديث مبلغ الصف بدون إعادة رسم كاملة (حتى لا يفقد التركيز)
      const amountInput = el.closest(".item-row").querySelector('input[type="text"][disabled]');
      if (amountInput) amountInput.value = fmt(num(current.items[i].qty) * num(current.items[i].rate));
      saveDraft();
      renderPreview();
    });
  });
  $$("[data-remove]", box).forEach(btn => {
    btn.addEventListener("click", () => {
      current.items.splice(+btn.dataset.remove, 1);
      if (!current.items.length) current.items.push({ desc: "", qty: 1, rate: 0 });
      renderItems(); saveDraft(); renderPreview();
    });
  });
}

/* ---------- Preview ---------- */
function renderPreview() {
  const c = CURRENCIES[current.currency] || current.currency;
  const t = calc();
  $("#invoicePaper").innerHTML = `
    <div class="inv-head">
      <div>
        <div class="inv-title">فاتورة</div>
        <div class="inv-sub">${esc(current.number || "—")}</div>
      </div>
      <div class="inv-badge">${esc(c)}</div>
    </div>

    <div class="inv-meta">
      <div class="inv-party">
        <h4>من</h4>
        <div class="name">${esc(current.fromName) || "—"}</div>
        ${current.fromEmail ? `<div class="line">${esc(current.fromEmail)}</div>` : ""}
        ${current.fromPhone ? `<div class="line">${esc(current.fromPhone)}</div>` : ""}
        ${current.fromAddress ? `<div class="line">${esc(current.fromAddress)}</div>` : ""}
      </div>
      <div class="inv-party" style="text-align:right">
        <h4>إلى</h4>
        <div class="name">${esc(current.toName) || "—"}</div>
        ${current.toEmail ? `<div class="line">${esc(current.toEmail)}</div>` : ""}
        ${current.toPhone ? `<div class="line">${esc(current.toPhone)}</div>` : ""}
        ${current.toAddress ? `<div class="line">${esc(current.toAddress)}</div>` : ""}
      </div>
    </div>

    <div class="inv-details">
      <div><b>رقم الفاتورة</b>${esc(current.number) || "—"}</div>
      <div><b>تاريخ الإصدار</b>${esc(current.date) || "—"}</div>
      <div><b>تاريخ الاستحقاق</b>${esc(current.dueDate) || "—"}</div>
    </div>

    <table class="inv-table">
      <thead><tr><th>الوصف</th><th>الكمية</th><th>السعر</th><th>المبلغ</th></tr></thead>
      <tbody>
        ${current.items.map(it => `
          <tr>
            <td>${esc(it.desc) || "—"}</td>
            <td>${fmt(it.qty)}</td>
            <td>${fmt(it.rate)}</td>
            <td>${fmt(num(it.qty) * num(it.rate))}</td>
          </tr>`).join("")}
      </tbody>
    </table>

    <div class="inv-totals">
      <div class="row"><span>المجموع الفرعي</span><b>${fmt(t.sub)} ${esc(c)}</b></div>
      ${num(current.discountRate) ? `<div class="row"><span>خصم (${num(current.discountRate)}%)</span><b>- ${fmt(t.disc)} ${esc(c)}</b></div>` : ""}
      <div class="row"><span>الضريبة (${num(current.taxRate)}%)</span><b>${fmt(t.tax)} ${esc(c)}</b></div>
      <div class="row grand"><span>الإجمالي</span><b>${fmt(t.total)} ${esc(c)}</b></div>
      ${num(current.paidAmount) ? `<div class="row"><span>مدفوع</span><b>- ${fmt(current.paidAmount)} ${esc(c)}</b></div>` : ""}
    </div>
    <div class="inv-due">المستحق: ${fmt(t.due)} ${esc(c)}</div>

    ${current.notes ? `<div class="inv-notes">${esc(current.notes)}</div>` : ""}
    <div class="inv-foot">صُنع بـ فاتورة برو — أداة مجانية للمستقلين العرب</div>
  `;
}

/* ---------- Saved invoices ---------- */
function renderSavedList() {
  const sel = $("#savedList");
  const saved = getSaved();
  sel.innerHTML = '<option value="">— جديد —</option>' +
    saved.map(inv => `<option value="${esc(inv.id)}" ${inv.id === current.id ? "selected" : ""}>${esc(inv.number)} — ${esc(inv.toName) || "بدون عميل"} (${esc(inv.date)})</option>`).join("");
}

function saveCurrent() {
  const saved = getSaved();
  const idx = saved.findIndex(x => x.id === current.id);
  if (idx >= 0) saved[idx] = { ...current };
  else saved.unshift({ ...current });
  setSaved(saved);
  renderSavedList();
  flash($("#saveBtn"), "✓ تم الحفظ");
}

function flash(btn, text) {
  const old = btn.innerHTML;
  btn.innerHTML = text;
  setTimeout(() => { btn.innerHTML = old; }, 1400);
}

/* ---------- Events ---------- */
$("#addItemBtn").addEventListener("click", () => {
  current.items.push({ desc: "", qty: 1, rate: 0 });
  renderItems(); saveDraft(); renderPreview();
});

$("#saveBtn").addEventListener("click", saveCurrent);

$("#clearBtn").addEventListener("click", () => {
  if (!confirm("إنشاء فاتورة جديدة؟ سيتم مسح البيانات الحالية.")) return;
  current = emptyInvoice();
  fillForm(); saveDraft();
});

$("#deleteBtn").addEventListener("click", () => {
  if (!current.id) return;
  if (!confirm("حذف هذه الفاتورة من المحفوظات؟")) return;
  setSaved(getSaved().filter(x => x.id !== current.id));
  current = emptyInvoice();
  fillForm(); saveDraft();
});

$("#savedList").addEventListener("change", e => {
  const inv = getSaved().find(x => x.id === e.target.value);
  if (inv) { current = JSON.parse(JSON.stringify(inv)); fillForm(); saveDraft(); }
});

$("#printBtn").addEventListener("click", () => window.print());

/* Pro modal */
const modal = $("#proModal");
$("#openProBtn").addEventListener("click", () => { modal.hidden = false; });
$("#closeProBtn").addEventListener("click", () => { modal.hidden = true; });
modal.addEventListener("click", e => { if (e.target === modal) modal.hidden = true; });
document.addEventListener("keydown", e => { if (e.key === "Escape") modal.hidden = true; });
if (PAYMENT_URL && PAYMENT_URL.startsWith("http")) $("#proBuyBtn").href = PAYMENT_URL;

/* ---------- Init ---------- */
bindFields();
fillForm();
