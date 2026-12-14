/**
 * Late In (latein tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Late In (latein tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderLateInSummaryCards(emps, stats, model, logs, empMap) {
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

            const totalCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            const lateInCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo,);

            this._currentTabPresentHeadcountItems = dayLogs.filter((l) => this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch")).map((l) => {
                const emp = empMap[l.empId];
                if (emp) {
                    const cat = mergeCat(emp.companyCategory);
                    if (cat && totalCatCounts[cat] !== undefined) {
                        totalCatCounts[cat]++;
                    }
                }

                return {
                    log: l,
                    emp,
                    date: l.date,
                };
            });

            const lateInItems = model.getLateInEmployees();
        
            this._currentTabLateInItems = lateInItems;

            lateInItems.forEach(({ emp, log, date }) => {
                const cat = mergeCat(emp?.companyCategory);

                if (cat && lateInCatCounts[cat] !== undefined) {
                    lateInCatCounts[cat]++;
                }
            });

            const totalPresentHalf = this._currentTabPresentHeadcountItems.length;
        
            const cards = [
                { key: "presentHeadcount", label: "Total Presentcount", val: totalPresentHalf, icon: "ph-users", cls: "", catCounts: totalCatCounts, },
                { key: "lateIn", label: "Late In", val: stats.lateIn, icon: "ph-clock-afternoon", cls: "info", catCounts: lateInCatCounts, },
                { key: null, label: "Avg Hours", val: stats.avgHours + "h", icon: "ph-timer", cls: "", },
            ];

            return `
            <div class="summary-grid summary-grid-category">
                ${cards.map((c) => {
                    if (c.key === "presentHeadcount" || c.key === "lateIn") {
                        return `
                            <div class="stat-card ${c.cls} stat-card-clickable" data-card-key="${c.key}"
                                ${c.key === "presentHeadcount" ? `onclick="AppController.view._showPresentHeadcountDrilldown()"` : ""}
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
                                        <div class="stat-category-item" data-card-key="${c.key}" data-category="${cat}" title="View ${cat} only"
                                            onclick="${c.key === "lateIn" ? `event.stopPropagation(); AppController.view._showLateInDrilldown('${cat}')` : `event.stopPropagation(); AppController.view._showPresentHeadcountDrilldown('${cat}')`}"
                                        >
                                            <span class="cat-label">${cat}</span>
                                            <span class="cat-value">${c.catCounts[cat] || 0}</span>
                                        </div>
                                    `).join("")}
                                </div>
                            </div>
                        `;
                    }

                    return `
                        <div class="stat-card">
                            <div class="stat-icon">
                                <i class="ph ${c.icon}"></i>
                            </div>

                            <div class="stat-content">
                                <span class="stat-label">${c.label}</span>
                                <span class="stat-value">${c.val}</span>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
        },

    
        _renderLateIn(logs, emps, empMap, model, page = 1) {
            const groups = model ? model.getLateInEmployeesGrouped() : this._currentLateInGroups;
            this._currentLateInGroups = groups;
            this._currentLateInEmpMap = empMap || this._currentLateInEmpMap;

            const pageSize = 25;
            const currentPage = page;
            const totalPages = Math.max(1, Math.ceil(groups.length / pageSize));
            const pageGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            const rowsHtml = pageGroups.map((g) => {
                const isRepeat = g.count >= this.LATE_THRESHOLD;
                const severityStyle = this._getSeverityStyle(g.count);
                return `
                <tr style="cursor:pointer;${severityStyle}"
                    onclick="AppController.view._showLateInEmployeeDrilldown('${g.emp.id}')">
                    <td><b>${g.emp.code || "-"}</b></td>
                    <td>${g.emp.name || "-"}</td>
                    <td>${g.emp.dept || "-"}</td>
                    <td>${g.emp.company || "-"}</td>
                    <td>${[...new Set(g.logs.map(l => l.shiftName).filter(Boolean))].join(", ") || g.emp.shift || "-"}</td>
                    <td>
                        <span class="badge ${isRepeat ? "badge-danger" : "badge-info"}">${g.count} Late Day${g.count > 1 ? "s" : ""}</span>
                    </td>
                </tr>
            `;
            }).join("");

            const flatItems = [];
            groups.forEach((g) => g.logs.forEach((log) => flatItems.push({ log, emp: g.emp, date: log.date })));

            this._lastData["late-in"] = flatItems.map(({ log, emp, date }) => ({
                ...this._commonCols(emp),
                Shift: log?.shiftName || emp.shift,
                Date: this._formatDate(date), 
                In: log?.inTime, 
                Out: log?.outTime,
                Hours: log?.hoursWorked, 
                LateByMins: log?.lateBy,
            }));

            const byShift = this._countBy(flatItems, (it) => (it.log && it.log.shiftName) || it.emp.shift || "No Shift");
            const shifts = Object.keys(byShift);

            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);
            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderLateInPage(${i})">
                    ${i}
                </button>
            `;
            }

            return {
                html: `
                <style>
                    .row-danger td { 
                        background: #fef2f2; 
                    }
                </style>
                
                <h2 class="section-title"><i class="ph-fill ph-clock-afternoon"></i> Late In Records</h2>
                <div class="charts-grid">
                    ${this._chartCard("ch-latein-shift", '<i class="ph ph-clock-clockwise"></i>', "amber", "Late-In Count by Shift", "Click for detail")}
                </div>
                <div id="main-table-wrap">
                    <div class="table-wrap">
                        <div class="table-header">
                            <h3>📄 Employees with Late-In Records (click a row for detail)</h3>
                        </div>
                        <div style="overflow-x:auto">
                            <table class="data-table">
                                <thead>
                                    <tr><th>Code</th><th>Name</th><th>Dept</th><th>Company</th><th>Shift</th><th>Total Late Days</th></tr>
                                </thead>
                                <tbody>${rowsHtml}</tbody>
                            </table>
                        </div>
                    </div>
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, groups.length)} of ${groups.length} employees &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderLateInPage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderLateInPage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderLateInPage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderLateInPage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,
                renderCharts: () => {
                    Charts.stacked(
                        "ch-latein-shift", shifts,
                        [{ name: "Late In Count", data: shifts.map((s) => byShift[s]) }],
                        "Late-In by Shift",
                        (shiftName) => {
                            const shiftLogs = flatItems.filter((it) => ((it.log && it.log.shiftName) || it.emp.shift || "No Shift") === shiftName).map((it) => it.log);
                            this._renderDrillDown(shiftLogs, `Late In - Shift: ${shiftName}`, empMap || this._currentLateInEmpMap);
                        },
                    );
                },
            };
        },

    
        _showLateInEmployeeDrilldown(empId) {
            const group = (this._currentLateInGroups || []).find((g) => String(g.emp.id) === String(empId));
            if (!group) {
                return;
            }
            this._renderDrillDown(group.logs, `Late In - ${group.emp.name} (${group.emp.code})`, this._currentLateInEmpMap);
        },

    
        _reRenderLateInPage(page) {
            const content = this._renderLateIn(null, null, this._currentLateInEmpMap, null, page);
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        },


        _showLateInDrilldown(category = null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));

            const card = this.app.querySelector('.stat-card-clickable[data-card-key="lateIn"]');
            if (card) {
                card.classList.add("active");
            }

            const items = this._currentTabLateInItems;
            if (!items) {
                return;
            }

            const filteredItems = category ? items.filter(item => {
                const emp = item.emp;
                const rawCat = emp?.companyCategory;

                if (!rawCat) {
                    return false;
                }

                const cat = String(rawCat).toUpperCase().trim();

                if (category === "ON-ROLL") {
                    return cat === "ON-ROLL" || cat === "ONROLL";
                }

                if (category === "CC") {
                    return cat === "CC" ||
                        cat === "COMPANY CONTRACT" ||
                        cat === "COMPANY CONTRACT (CC)";
                }

                return cat === category;
            }) : items;

            this._renderStatCardDrilldown("lateIn", filteredItems, 1);
        }
    });
})();
