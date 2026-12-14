/**
 * Shift Stats (shift tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Shift Stats (shift tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderShiftSummaryCards(emps, stats, model, logs, empMap) {
            const { dateFrom, dateTo } = model.state.filters;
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

            const dayLogs = this._buildShiftStatsLogs(emps, logs, dateFrom, dateTo);

            this._currentShiftSummaryData = { emps, model, dayLogs, empMap };

            const shifts = [...new Set(dayLogs.map((l) => this._normalizeShiftName(l.shiftName)))];
            const colorCls = ["info", "success", "warning", "accent", "danger"];

            const counts = {};
            const totalCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            const shiftCatCounts = {};
            shifts.forEach((s) => {
                counts[s] = 0;
                shiftCatCounts[s] = {
                    "ON-ROLL": 0,
                    "CC": 0,
                    "CONTRACTOR": 0,
                    "OUTSOURCE": 0
                };
            });

            dayLogs.forEach((l) => {
                const isPresentOrHalf = this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch");

                if (!isPresentOrHalf) {
                    return;
                }

                const s = this._normalizeShiftName(l.shiftName);

                if (counts[s] !== undefined) {
                    counts[s]++;
                }

                const emp = empMap[l.empId];

                if (!emp) {
                    return;
                }

                const cat = mergeCat(emp.companyCategory);

                if (cat && totalCatCounts[cat] !== undefined) {
                    totalCatCounts[cat]++;
                }

                if (cat && shiftCatCounts[s] && shiftCatCounts[s][cat] !== undefined) {
                    shiftCatCounts[s][cat]++;
                }
            });

            this._currentTabPresentHeadcountItems = dayLogs.filter((l) =>
                this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch")
            ).map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date,
            }));

            const totalPresentHalf = this._currentTabPresentHeadcountItems.length;

            const cards = [
                { type: "headcount", label: "Total Presentcount", val: totalPresentHalf, icon: "ph-users", cls: "",  catCounts: totalCatCounts },
                ...shifts.map((s, i) => ({ type: "shift", label: s, val: counts[s], icon: "ph-clock-clockwise", cls: colorCls[i % colorCls.length], shift: s, catCounts: shiftCatCounts[s] })),
                { type: "avgHours", label: "Avg Hours", val: stats.avgHours + "h", icon: "ph-timer", cls: "" },
            ];

            return `
            <div class="summary-grid summary-grid-category">
                ${cards.map((c) => {
                    if (c.type === "shift") {
                        return `
                            <div class="stat-card ${c.cls} stat-card-clickable" data-shift="${this._escapeAttr(c.shift)}"
                                onclick="AppController.view._showShiftSummaryDrilldown('${this._escapeAttr(c.shift)}')"
                            >
                                <div class="stat-card-top">
                                    <div class="stat-card-top-left">
                                        <div class="stat-icon">
                                            <i class="ph ${c.icon}"></i>
                                        </div>

                                        <div class="stat-content">
                                            <span class="stat-label">${c.label}</span>
                                            <span class="stat-value">${c.val}</span>
                                        </div>
                                    </div>

                                    <span class="stat-card-hint">↓ click to view</span>
                                </div>

                                <div class="stat-category-row">
                                    ${categoryOrder.map((cat) => `
                                        <div class="stat-category-item" data-shift="${this._escapeAttr(c.shift)}" data-category="${cat}" title="View ${cat} only"
                                            onclick="event.stopPropagation(); AppController.view._showShiftSummaryDrilldown('${this._escapeAttr(c.shift)}', '${cat}')"
                                        >
                                            <span class="cat-label">${cat}</span>
                                            <span class="cat-value">${c.catCounts?.[cat] || 0}</span>
                                        </div>
                                    `).join("")}
                                </div>
                            </div>
                        `;
                    }
                    if (c.type === "avgHours") {
                        return `
                            <div class="stat-card">
                                <div class="stat-icon"><i class="ph ${c.icon}"></i></div>
                                <div class="stat-content">
                                    <span class="stat-label">${c.label}</span>
                                    <span class="stat-value">${c.val}</span>
                                </div>
                            </div>
                        `;
                    }
                    return `
                        <div class="stat-card ${c.cls} stat-card-clickable" data-card-key="presentHeadcount"
                            onclick="AppController.view._showPresentHeadcountDrilldown()"
                        >
                            <div class="stat-card-top">
                                <div class="stat-card-top-left">
                                    <div class="stat-icon">
                                        <i class="ph ${c.icon}"></i>
                                    </div>

                                    <div class="stat-content">
                                        <span class="stat-label">${c.label}</span>
                                        <span class="stat-value">${c.val}</span>
                                    </div>
                                </div>

                                <span class="stat-card-hint">↓ click to view</span>
                            </div>

                            <div class="stat-category-row">
                                ${categoryOrder.map((cat) => `
                                    <div class="stat-category-item" data-category="${cat}" title="View ${cat} only"
                                        onclick="event.stopPropagation(); AppController.view._showPresentHeadcountDrilldown('${cat}')"
                                    >
                                        <span class="cat-label">${cat}</span>
                                        <span class="cat-value">${c.catCounts?.[cat] || 0}</span>
                                    </div>
                                `).join("")}
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
        },

    
        _showShiftSummaryDrilldown(shiftName, category = null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-shift="${shiftName}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentShiftSummaryData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap } = data;
            const shiftLogs = dayLogs.filter((l) => {
                const e = empMap[l.empId];
                if (!e) {
                    return false;
                }

                if (this._normalizeShiftName(l.shiftName) !== shiftName) {
                    return false;
                }

                const isPresentOrHalf = this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch");

                if (!isPresentOrHalf) {
                    return false;
                }

                if (category) {
                    const rawCat = e.companyCategory;
                    if (!rawCat) {
                        return false;
                    }

                    const cat = String(rawCat).toUpperCase().trim();

                    if (category === "ON-ROLL") {
                        return cat === "ON-ROLL" || cat === "ONROLL";
                    }

                    if (category === "CC") {
                        return (cat === "CC" || cat === "COMPANY CONTRACT" || cat === "COMPANY CONTRACT (CC)");
                    }

                    return cat === category;
                }

                return true;
            });

            const items = shiftLogs.map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date,
            }));

            this._renderStatCardDrilldown("shiftSummary_" + shiftName, items, 1);
        },


        _showAvgHoursShiftDrilldown() {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-card-key="avgHoursShift"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentShiftSummaryData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap } = data;
            const items = dayLogs.filter((l) => (l.hoursWorked || 0) > 0).sort((a, b) => (b.hoursWorked || 0) - (a.hoursWorked || 0)).map((l) => ({ log: l, emp: empMap[l.empId], date: l.date }));

            this._renderStatCardDrilldown("avgHoursShift", items, 1);
        },


        _renderShiftWise(logs, emps, empMap, model, page = 1) {
            this._currentShiftWiseLogs = logs;
            this._currentShiftWiseEmps = emps;
            this._currentShiftWiseEmpMap = empMap;
            this._currentShiftWiseModel = model;

            const { dateFrom, dateTo } = model.state.filters;
            const fullLogs = this._buildShiftStatsLogs(emps, logs, dateFrom, dateTo);

            const shiftGroups = {};
            fullLogs.forEach((l) => {
                const shiftName = this._normalizeShiftName(l.shiftName);
                if (!shiftGroups[shiftName]) {
                    shiftGroups[shiftName] = {
                        shiftName, total: 0, present: 0, halfPresent: 0,
                        weeklyOffPresent: 0, weeklyOffHalfPresent: 0,
                        weeklyOff: 0, singlePunch: 0, absent: 0
                    };
                }
                const g = shiftGroups[shiftName];
                g.total++;

                if (l.status === "Single Punch") {
                    g.singlePunch++;
                    return;
                }

                const code = (l.detailedStatusCode || "").toUpperCase().trim();
                const isWeeklyOff = parseInt(l.weeklyOff ?? 0) === 1;

                switch (code) {
                    case "D.P":
                    case "P":
                        g.present++;
                        break;
                    case "½PLD":
                    case "L_CL":
                    case "½PCL":
                    case "½PLD(HO)":
                        g.halfPresent++;
                        break;
                    case "WO":
                        g.weeklyOff++;
                        break;
                    case "WOP":
                        isWeeklyOff ? g.weeklyOffPresent++ : g.present++;
                        break;
                    case "½PLD(WO)":
                        isWeeklyOff ? g.weeklyOffHalfPresent++ : g.halfPresent++;
                        break;
                    case "A":
                    case "ALD":
                    case "WOA":
                    default:
                        g.absent++;
                        break;
                }
            });

            const shiftStats = Object.values(shiftGroups).map((g) => ({
                ...g,
                rate: g.total > 0 ? Math.round((g.present / g.total) * 100) : 0
            }));

            const rows = shiftStats.map((s) => [s.shiftName, s.total, s.present, s.halfPresent, s.weeklyOffPresent || 0, s.weeklyOffHalfPresent || 0, s.weeklyOff, s.singlePunch || 0, s.absent, s.rate + "%"]);

            this._lastData["shift-wise"] = rows.map((r) => ({
                Shift: r[0],
                Total: r[1],
                Present: r[2],
                HalfPresent: r[3],
                WOPresent: r[4],
                WOHalfPresent: r[5],
                WeeklyOff: r[6],
                SinglePunch: r[7],
                Absent: r[8],
                Rate: r[9],
            }));
            // ---- Pagination ----
            const pageSize = 25;
            const currentPage = page;
            const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
            const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);
            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderShiftWisePage(${i})">
                    ${i}
                </button>
            `;
            }

            return {
                html: `
                <h2 class="section-title">
                    <i class="ph-fill ph-clock-clockwise"></i>
                    Shift Statistics
                </h2>
                
                <div class="charts-grid">
                    ${this._chartCard("ch-shift-bar", '<i class="ph-fill ph-chart-bar"></i>', "amber", "Present by Shift", "Click to view records")}
                </div>
                
            <div id="main-table-wrap">
                    ${this._tableHTML("tbl-shift", ["Shift", "Total", "Present", "Half Present", "WO Present", "WO Half Present", "Weekly Off", "Single Punch", "Absent", "Rate"], pageRows, "shift-wise", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${rows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, rows.length)} of ${rows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderShiftWisePage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderShiftWisePage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderShiftWisePage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderShiftWisePage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>

                <div id="drilldown-table" style="margin-top:16px"></div>
            `,

                renderCharts: () => {
                    Charts.stacked(
                        "ch-shift-bar",
                        shiftStats.map((s) => s.shiftName),
                        [
                            { name: "Present", data: shiftStats.map((s) => s.present), },
                            { name: "Half Present", data: shiftStats.map((s) => s.halfPresent), },
                            { name: "WO Present", data: shiftStats.map((s) => s.weeklyOffPresent || 0), },
                            { name: "WO Half Present", data: shiftStats.map((s) => s.weeklyOffHalfPresent || 0), },
                            { name: "Weekly Off", data: shiftStats.map((s) => s.weeklyOff), },
                            { name: "Single Punch", data: shiftStats.map((s) => s.singlePunch || 0), },
                            { name: "Absent", data: shiftStats.map((s) => s.absent), },
                        ],
                        "Shift Attendance",
                        (shiftName, index, seriesIndex, seriesName) => {
                            const filteredLogs = fullLogs.filter((l) => {
                                if (this._normalizeShiftName(l.shiftName) !== shiftName) {
                                    return false;
                                }
                                return this._matchesStatus(l, seriesName);
                            });

                            this._renderDrillDown(filteredLogs, `Shift: ${shiftName} - ${seriesName}`, empMap);
                        },
                    );
                },
            };
        },


        _reRenderShiftWisePage(page) {
            const content = this._renderShiftWise(this._currentShiftWiseLogs, this._currentShiftWiseEmps, this._currentShiftWiseEmpMap, this._currentShiftWiseModel, page);
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
