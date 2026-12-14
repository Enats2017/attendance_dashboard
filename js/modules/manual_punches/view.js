/**
 * Manual Punches (manual_punch tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Manual Punches (manual_punch tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderManualPunchSummaryCards(emps, stats, model, logs, empMap) {
            const items = model.getManualPunchEmployees();
            this._currentManualPunchSummaryItems = items;

            const shiftMP = model.getManualPunchByShift();

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE"];

            const mergeCat = (rawCat) => {
                if (!rawCat) {
                    return null;
                }

                const c = String(rawCat).toUpperCase().trim();

                if (c === "ON-ROLL" || c === "ONROLL") {
                    return "ON-ROLL";
                }

                if (c === "CC" || c === "COMPANY CONTRACT" || c === "COMPANY CONTRACT (CC)") {
                    return "CC";
                }

                if (c === "CONTRACTOR") {
                    return "CONTRACTOR";
                }

                if (c === "OUTSOURCE") {
                    return "OUTSOURCE";
                }

                return null;
            };

            const totalCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            const shiftCatCounts = {};
            shiftMP.forEach((s) => {
                shiftCatCounts[s.shiftName] = {
                    "ON-ROLL": 0,
                    "CC": 0,
                    "CONTRACTOR": 0,
                    "OUTSOURCE": 0
                };
            });

            items.forEach((item) => {
                const emp = item.emp;
                if (!emp) {
                    return;
                }

                const cat = mergeCat(emp.companyCategory);
                if (!cat) {
                    return;
                }

                if (totalCatCounts[cat] !== undefined) {
                    totalCatCounts[cat]++;
                }

                const shiftName = item.log?.shiftName || emp.shift || "No Shift";

                if (shiftCatCounts[shiftName] && shiftCatCounts[shiftName][cat] !== undefined) {
                    shiftCatCounts[shiftName][cat]++;
                }
            });

            const colorCls = ["info", "success", "warning", "accent", "danger"];

            const totalCard = `
            <div class="stat-card warning stat-card-clickable" data-mp-total="all" onclick="AppController.view._showManualPunchShiftDrilldown(null)">
                <div class="stat-card-top" style="justify-content: center;">
                    <div class="stat-card-top-left" style="justify-content: center;">
                        <div class="stat-icon">
                            <i class="ph ph-pencil-simple"></i>
                        </div>

                        <div class="stat-content" style="text-align: center;">
                            <span class="stat-label">
                                Total Manual Punches
                            </span>

                            <span class="stat-value">
                                ${items.length}
                            </span>
                        </div>
                    </div>
                </div>

                <div class="stat-card-hint" style="text-align: center; width: 100%;">
                    ↓ click to view
                </div>

                <div class="stat-category-row">
                    ${categoryOrder.map((cat) => `
                        <div class="stat-category-item" data-category="${cat}" title="View ${cat} only" onclick="event.stopPropagation(); AppController.view._showManualPunchShiftDrilldown(null, '${cat}')">
                            <span class="cat-label">
                                ${cat}
                            </span>

                            <span class="cat-value">
                                ${totalCatCounts[cat] || 0}
                            </span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `;

            const shiftCards = shiftMP.map((s, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-mp-shift="${this._escapeAttr(s.shiftName)}" onclick="AppController.view._showManualPunchShiftDrilldown('${this._escapeAttr(s.shiftName)}')">
                <div class="stat-card-top" style="justify-content: center;">
                    <div class="stat-card-top-left" style="justify-content: center;">
                        <div class="stat-icon">
                            <i class="ph ph-clock-clockwise"></i>
                        </div>

                        <div class="stat-content" style="text-align: center;">
                            <span class="stat-label">
                                ${s.shiftName}
                            </span>

                            <span class="stat-value">
                                ${s.count}
                            </span>
                        </div>
                    </div>
                </div>

                <div class="stat-card-hint" style="text-align: center; width: 100%;">
                    ↓ click to view
                </div>

                <div class="stat-category-row">
                    ${categoryOrder.map((cat) => `
                        <div class="stat-category-item" data-mp-shift="${this._escapeAttr(s.shiftName)}" data-category="${cat}" title="View ${cat} only"
                            onclick="event.stopPropagation(); AppController.view._showManualPunchShiftDrilldown('${this._escapeAttr(s.shiftName)}', '${cat}')"
                        >
                            <span class="cat-label">
                                ${cat}
                            </span>

                            <span class="cat-value">
                                ${shiftCatCounts[s.shiftName]?.[cat] || 0}
                            </span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

            return `
            <div class="summary-grid summary-grid-category">
                ${totalCard}
                ${shiftCards}
            </div>
        `;
        },


        _showManualPunchShiftDrilldown(shiftName) {
            document.querySelectorAll(".stat-card-clickable[data-mp-shift],.stat-card-clickable[data-mp-total]").forEach(c => c.classList.remove("active"));

            const card = shiftName
                ? this.app.querySelector(`.stat-card-clickable[data-mp-shift="${shiftName}"]`)
                : this.app.querySelector(`.stat-card-clickable[data-mp-total]`);
    
            if (card) {
                card.classList.add("active");
            }

            const items = shiftName
                ? (this._currentManualPunchSummaryItems || []).filter(it => (it.log.shiftName || it.emp.shift || "No Shift") === shiftName)
                : (this._currentManualPunchSummaryItems || []);

            this._renderStatCardDrilldown(shiftName ? "manualPunchShift_" + shiftName : "manualPunchAll", items, 1);
        },


        _renderManualPunchDrilldown(items, title, page = 1) {
            this._manualPunchItems = items;
            this._manualPunchTitle = title;

            const container = document.getElementById("drilldown-table");
            if (!container) {
                return;
            }
            const mainWrap = document.getElementById("main-table-wrap");
            if (mainWrap) {
                mainWrap.style.display = "none";
            }

            if (!items || items.length === 0) {
                container.innerHTML = `
                <div class="drilldown-box">
                    <div class="drilldown-header">
                        <span class="drilldown-title">🔍 ${title}</span>
                        <div class="drilldown-btn-group">
                            <button class="btn-drill btn-drill-back" onclick="AppController.view.closeDrillDown()">← Back</button>
                        </div>
                    </div>
                    <p style="padding:32px; color:#6b7280;">No manual punches found.</p>
                </div>
            `;
                container.scrollIntoView({ behavior: "smooth", block: "start" });
                return;
            }

            const pageSize = 25;
            const currentPage = page;
            const totalPages = Math.ceil(items.length / pageSize);
            const pageItems = items.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            const rows = pageItems.map(({ log, emp, date }, i) => `
            <tr>
                <td>${(currentPage - 1) * pageSize + i + 1}</td>
                <td><b>${emp.code || "–"}</b></td>
                <td>${emp.name || "–"}</td>
                <td>${emp.dept || "–"}</td>
                <td>${emp.company || "–"}</td>
                <td>${this._formatDate(date)}</td>
                <td>${log.inTime || "–"}</td>
                <td>${log.outTime || "–"}</td>
                <td>${log.punchDevicesName || "–"}</td>
                <td>${this._formatDate(emp.dobRaw)}</td>
                <td>${this._actionViewLink(log, emp, date)}</td>
            </tr>
        `).join("");

            this._manualPunchExportData = items.map(({ log, emp, date }) => ({
                ...this._commonCols(emp),
                Date: this._formatDate(date),
                In: log.inTime,
                Out: log.outTime,
                Device: log.punchDevicesName,
            }));

            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);
            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}"
                    onclick="AppController.view._renderManualPunchDrilldown(AppController.view._manualPunchItems, AppController.view._manualPunchTitle, ${i})">
                    ${i}
                </button>
            `;
            }

            container.innerHTML = `
            <div class="drilldown-box">
                <div class="drilldown-header">
                    <div class="drilldown-title">
                        🔍 ${title}
                        <small>${items.length} records</small>
                    </div>
                    <div class="drilldown-btn-group">
                        <button class="btn-drill btn-drill-excel"
                            onclick="AppController.view.exportExcel(AppController.view._manualPunchExportData, 'manual-punches')">
                            ↓ Excel
                        </button>
                        <button class="btn-drill btn-drill-back" onclick="AppController.view.closeDrillDown()">
                            ← Back
                        </button>
                    </div>
                </div>

                <div style="overflow-x:auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Sr.No</th>
                                <th>Code</th>
                                <th>Name</th>
                                <th>Dept</th>
                                <th>Company</th>
                                <th>Date</th>
                                <th>In</th>
                                <th>Out</th>
                                <th>Device</th>
                                <th>DOB</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>

                <div class="pagination-bar">
                    <div class="pagination-text">
                        Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, items.length)} of ${items.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                    </div>
                    <div class="pagination-buttons">
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderManualPunchDrilldown(AppController.view._manualPunchItems, AppController.view._manualPunchTitle, 1)">«</button>
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderManualPunchDrilldown(AppController.view._manualPunchItems, AppController.view._manualPunchTitle, ${currentPage - 1})">‹</button>
                        ${pageButtons}
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderManualPunchDrilldown(AppController.view._manualPunchItems, AppController.view._manualPunchTitle, ${currentPage + 1})">›</button>
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderManualPunchDrilldown(AppController.view._manualPunchItems, AppController.view._manualPunchTitle, ${totalPages})">»</button>
                    </div>
                </div>
            </div>
        `;
            container.scrollIntoView({ behavior: "smooth", block: "start" });
        },

        _renderManualPunchesTab(logs, emps, empMap, model) {
            this._currentManualPunchItems = model.getManualPunchEmployees();
            this._currentManualPunchEmpMap = empMap;
            const shiftMP = model.getManualPunchByShift();

            this._lastData["manual-punch"] = this._currentManualPunchItems.map(({ log, emp, date }) => ({
                ...this._commonCols(emp),
                Shift: log.shiftName || emp.shift || "No Shift",
                Date: this._formatDate(date),
                In: log.inTime,
                Out: log.outTime,
                Device: log.punchDevicesName,
            }));

            const rows = shiftMP.map(s => [s.shiftName, s.empCount, s.count]);

            return {
                html: `
                <h2 class="section-title"><i class="ph-fill ph-pencil-simple"></i> Manual Punches</h2>
                <div class="charts-grid">
                    ${this._chartCard("ch-mp-shift", '<i class="ph-fill ph-chart-bar"></i>', "warning", "Manual Punches by Shift", "Click bar for employee list")}
                </div>
                <div id="main-table-wrap">
                    ${this._tableHTML("tbl-mp", ["Shift", "Employees", "Manual Punch Records"], rows, "manual-punch")}
                </div>
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,
                renderCharts: () => {
                    Charts.stacked(
                        "ch-mp-shift",
                        shiftMP.map(s => s.shiftName),
                        [{ name: "Manual Punches", data: shiftMP.map(s => s.count) }],
                        "Manual Punches by Shift",
                        (shiftName) => {
                            const shiftItems = this._currentManualPunchItems.filter(it => (it.log.shiftName || it.emp.shift || "No Shift") === shiftName);
                            this._renderManualPunchDrilldown(shiftItems, `Manual Punches — Shift: ${shiftName}`);
                        }
                    );
                },
            };
        }
    });
})();
