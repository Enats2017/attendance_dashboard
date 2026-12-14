/**
 * Workmen (worker tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Workmen (worker tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderWorkerSummaryCards(emps, stats, model, logs, empMap) {
            const workerTeamId = model.state.teamConfig?.workerTeamId ?? 6;
            const workerEmps = emps.filter((e) => e.team === workerTeamId);

            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(workerEmps, logs, dateFrom, dateTo);
            this._currentWorkerSummaryData = { emps: workerEmps, model, dayLogs, empMap, };

            const depts = [...new Set(workerEmps.map((e) => e.dept))].sort();
            const colorCls = ["info", "success", "warning", "accent", "danger"];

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

            const counts = {};
            depts.forEach((d) => (counts[d] = 0));
            const totalCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            const deptCatCounts = {};
            depts.forEach((d) => {
                deptCatCounts[d] = {
                    "ON-ROLL": 0,
                    "CC": 0,
                    "CONTRACTOR": 0,
                    "OUTSOURCE": 0
                };
            });

            dayLogs.forEach((l) => {
                const e = empMap[l.empId];
            
                if (!e) {
                    return;
                }

                const isPresentOrHalf = this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch");
            
                if (!isPresentOrHalf) {
                    return;
                }
            
                if (counts[e.dept] !== undefined) {
                    counts[e.dept]++;
                }

                const cat = mergeCat(e.companyCategory);
            
                if (cat) {
                    if (totalCatCounts[cat] !== undefined) {
                        totalCatCounts[cat]++;
                    }

                    if (deptCatCounts[e.dept] && deptCatCounts[e.dept][cat] !== undefined) {
                        deptCatCounts[e.dept][cat]++;
                    }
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
                { type: "headcount", label: "Total Presentcount", val: totalPresentHalf, icon: "ph-users", cls: "",  catCounts: totalCatCounts, },
                ...depts.map((d, i) => ({ type: "dept", label: d, val: counts[d], icon: "ph-briefcase", cls: colorCls[i % colorCls.length], dept: d, catCounts: deptCatCounts[d], })),
                { type: "avgHours", label: "Avg Hours", val: stats.avgHours + "h", icon: "ph-timer", cls: "", },
            ];

            return `
            <div class="summary-grid summary-grid-category">
                ${cards.map((c) => {
                    if (c.type === "dept") {
                        return `
                            <div class="stat-card ${c.cls} stat-card-clickable" data-worker-dept="${this._escapeAttr(c.dept)}" onclick="AppController.view._showWorkerSummaryDrilldown('${this._escapeAttr(c.dept)}')">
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

                                    <span class="stat-card-hint">
                                        ↓ click to view
                                    </span>
                                </div>

                                <div class="stat-category-row">
                                    ${categoryOrder.map((cat) => `
                                        <div class="stat-category-item" data-category="${cat}" title="View ${cat} only" onclick="event.stopPropagation(); AppController.view._showWorkerSummaryDrilldown('${this._escapeAttr(c.dept)}', '${cat}')">
                                            <span class="cat-label">
                                                ${cat}
                                            </span>

                                            <span class="cat-value">
                                                ${c.catCounts?.[cat] || 0}
                                            </span>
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
                        <div class="stat-card ${c.cls} stat-card-clickable" data-card-key="presentHeadcount" onclick="AppController.view._showPresentHeadcountDrilldown()">
                            <div class="stat-card-top">
                                <div class="stat-card-top-left">
                                    <div class="stat-icon">
                                        <i class="ph ${c.icon}"></i>
                                    </div>

                                    <div class="stat-content">
                                        <span class="stat-label">
                                            ${c.label}
                                        </span>

                                        <span class="stat-value">
                                            ${c.val}
                                        </span>
                                    </div>
                                </div>

                                <span class="stat-card-hint">
                                    ↓ click to view
                                </span>
                            </div>

                            <div class="stat-category-row">
                                ${categoryOrder.map((cat) => `
                                    <div class="stat-category-item" data-category="${cat}" title="View ${cat} only" onclick="event.stopPropagation(); AppController.view._showPresentHeadcountDrilldown('${cat}')">
                                        <span class="cat-label">
                                            ${cat}
                                        </span>

                                        <span class="cat-value">
                                            ${c.catCounts?.[cat] || 0}
                                        </span>
                                    </div>
                                `).join("")}
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
        },


        _showWorkerSummaryDrilldown(dept, category=null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-worker-dept="${dept}"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentWorkerSummaryData;
            if (!data) {
                return;
            }

            const { emps, dayLogs, empMap } = data;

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

            let items;
            if (data.isDashboard) {
                items = emps.filter((e) => {
                    if (e.dept !== dept) {
                        return false;
                    }

                    if (category) {
                        return mergeCat(e.companyCategory) === category;
                    }

                    return true;
                }).map((emp) => ({
                    log: null,
                    emp,
                    date: null
                }));
            } else {
                const deptLogs = dayLogs.filter((l) => {
                    const e = empMap[l.empId];

                    if (!e || e.dept !== dept) {
                        return false;
                    }

                    const isPresentOrHalf = this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch");

                    if (!isPresentOrHalf) {
                        return false;
                    }

                    if (category) {
                        return mergeCat(e.companyCategory) === category;
                    }

                    return true;
                });
            
                items = deptLogs.map((l) => ({
                    log: l,
                    emp: empMap[l.empId],
                    date: l.date,
                }));
            }

            this._renderStatCardDrilldown("workerSummary_" + dept, items, 1);
        },


        _showAvgHoursWorkerDrilldown() {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-card-key="avgHoursWorker"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentWorkerSummaryData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap } = data;
            const items = dayLogs.filter((l) => (l.hoursWorked || 0) > 0).sort((a, b) => (b.hoursWorked || 0) - (a.hoursWorked || 0)).map((l) => ({ log: l, emp: empMap[l.empId], date: l.date }));

            this._renderStatCardDrilldown("avgHoursWorker", items, 1);
        },

    
        _renderWorker(logs, emps, empMap, model, page = 1) {
            this._currentWorkerTabLogs = logs;
            this._currentWorkerTabEmps = emps;
            this._currentWorkerTabEmpMap = empMap;
            this._currentWorkerTabModel = model;
            const workerTeamId = model.state.teamConfig?.workerTeamId ?? 6;
            const { dateFrom, dateTo } = model.state.filters;

            const workerEmps = emps.filter((e) => e.team === workerTeamId);
            const workerGroups = this._computeGroupedDayStats(workerEmps, logs, dateFrom, dateTo, (e) => e.dept);
            const workerDepts = [...new Set(workerEmps.map((e) => e.dept))].sort();
            const dayLogs = this._buildEmployeeDayLogs(workerEmps, logs, dateFrom, dateTo);  

            const workerRows = workerDepts.map((d) => {
                const g = workerGroups[d] || {};
                return [d, g.total || 0, g.present || 0, g.halfPresent || 0, g.weeklyOffPresent || 0, g.weeklyOffHalfPresent || 0, g.weeklyOff || 0, g.absent || 0, g.total ? Math.round((g.present / g.total) * 100) + "%" : "0%"];
            });

            this._lastData["worker-wise"] = workerRows.map((r) => ({
                Dept: r[0],
                Total: r[1],
                Present: r[2],
                Half: r[3],
                WOPresent: r[4],
                WOHalfPresent: r[5],
                WeeklyOff: r[6],
                Absent: r[7],
                Rate: r[8],
            }));
            // ---- Pagination ----
            const pageSize = 25;
            const currentPage = page;
            const totalPages = Math.max(1, Math.ceil(workerRows.length / pageSize));
            const pageRows = workerRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);
            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderWorkerTabPage(${i})">
                    ${i}
                </button>
            `;
            }
            return {
                html: `
                <h2 class="section-title">
                    <i class="ph-fill ph-hard-hat"></i> Workmen Statistics
                </h2>
                <div class="charts-grid">
                    ${this._chartCard("ch-worker-dept", '<i class="ph-fill ph-chart-bar"></i>', "amber", "Workmen Attendance by Department", "Click bar for detail")}
                </div>
                <div id="main-table-wrap">
                    ${this._tableHTML("tbl-worker", ["Dept", "Total", "Present", "Half Present", "WO Present", "WO Half Present", "Weekly Off", "Absent", "Rate"], pageRows, "worker-wise", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${workerRows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, workerRows.length)} of ${workerRows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderWorkerTabPage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderWorkerTabPage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderWorkerTabPage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderWorkerTabPage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,
                renderCharts: () => {
                    Charts.stacked(
                        "ch-worker-dept",
                        workerDepts,
                        [
                            { name: "Present", data: workerRows.map((r) => r[2]) },
                            { name: "Half Present", data: workerRows.map((r) => r[3]), },
                            { name: "WO Present", data: workerRows.map((r) => r[4]), },
                            { name: "WO Half Present", data: workerRows.map((r) => r[5]), },
                            { name: "Weekly Off", data: workerRows.map((r) => r[6]), },
                            { name: "Absent", data: workerRows.map((r) => r[7]) },
                        ],
                        "Workmen by Department",
                        (dept, index, seriesIndex, seriesName) => {
                            const filtered = dayLogs.filter((l) => {
                                const e = empMap[l.empId];
                                if (!e || e.dept !== dept) {
                                    return false;
                                }
                                if (e.team !== workerTeamId) {
                                    return false;
                                }
                                return this._matchesStatus(l, seriesName);
                            });
                            this._renderDrillDown(filtered, `Workmen – ${dept} – ${seriesName}`, empMap,);
                        },
                    );
                },
            };
        },
    
    
        _reRenderWorkerTabPage(page) {
            const content = this._renderWorker(this._currentWorkerTabLogs, this._currentWorkerTabEmps, this._currentWorkerTabEmpMap, this._currentWorkerTabModel, page);
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
