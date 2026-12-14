/**
 * Early Out (earlyout tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Early Out (earlyout tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderEarlyOutSummaryCards(emps, stats, model, logs, empMap) {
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

            const earlyOutCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);
            this._currentTabPresentHeadcountItems = dayLogs
            .filter((l) =>
                this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch")
            ).map((l) => {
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

            const earlyOutItems = model.getEarlyOutEmployees();

            this._currentTabEarlyOutItems = earlyOutItems;

            earlyOutItems.forEach(({ emp }) => {
                const cat = mergeCat(emp?.companyCategory);

                if (cat && earlyOutCatCounts[cat] !== undefined) {
                    earlyOutCatCounts[cat]++;
                }
            });

            const totalPresentHalf = this._currentTabPresentHeadcountItems.length;

            const cards = [
                { key: "presentHeadcount", label: "Total Presentcount", val: totalPresentHalf, icon: "ph-users", cls: "", catCounts: totalCatCounts },
                { key: "earlyOut", label: "Early Out", val: stats.earlyOut, icon: "ph-sign-out", cls: "accent", catCounts: earlyOutCatCounts },
                { key: null, label: "Avg Hours", val: stats.avgHours + "h", icon: "ph-timer", cls: "", },
            ];

            return `
            <div class="summary-grid summary-grid-category">
                ${cards.map((c) => {
                    if (c.key === "presentHeadcount" || c.key === "earlyOut") {
                        // Only the "Total Presentcount" card opens a drilldown when the whole card is clicked
                        let cardClickAttr = "";
                        if (c.key === "presentHeadcount") {
                            cardClickAttr = `onclick="AppController.view._showPresentHeadcountDrilldown()"`;
                        }

                        return `
                            <div class="stat-card ${c.cls} stat-card-clickable" data-card-key="${c.key}" ${cardClickAttr}>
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
                                    ${categoryOrder.map((cat) => {
                                        // Category click opens the drilldown of the card it belongs to
                                        let categoryClick;
                                        if (c.key === "earlyOut") {
                                            categoryClick = `event.stopPropagation(); AppController.view._showEarlyOutDrilldown('${cat}')`;
                                        } else {
                                            categoryClick = `event.stopPropagation(); AppController.view._showPresentHeadcountDrilldown('${cat}')`;
                                        }

                                        return `
                                        <div class="stat-category-item" data-card-key="${c.key}" data-category="${cat}" title="View ${cat} only"
                                            onclick="${categoryClick}"
                                        >
                                            <span class="cat-label">${cat}</span>
                                            <span class="cat-value">${c.catCounts[cat] || 0}</span>
                                        </div>
                                    `;
                                    }).join("")}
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

    
        _renderEarlyOut(logs, emps, empMap, model, page = 1) {
            // First render reads groups from the model; page changes (model = null) reuse the saved groups
            let groups;
            if (model) {
                groups = model.getEarlyOutEmployeesGrouped();
            } else {
                groups = this._currentEarlyOutGroups;
            }
            this._currentEarlyOutGroups = groups;
            this._currentEarlyOutEmpMap = empMap || this._currentEarlyOutEmpMap;

            const pageSize = 25;
            const currentPage = page;
            const totalPages = Math.max(1, Math.ceil(groups.length / pageSize));
            const pageGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            const rowsHtml = pageGroups.map((g) => {
                const isRepeat = g.count >= this.LATE_THRESHOLD;
                const severityStyle = this._getSeverityStyle(g.count);

                // Repeat offenders get a red badge, others a blue one
                let badgeClass;
                if (isRepeat) {
                    badgeClass = "badge-danger";
                } else {
                    badgeClass = "badge-info";
                }

                // "1 Early Day" / "2 Early Days"
                let dayWord = "Day";
                if (g.count > 1) {
                    dayWord = "Days";
                }

                return `
                <tr style="cursor:pointer;${severityStyle}" onclick="AppController.view._showEarlyOutEmployeeDrilldown('${g.emp.id}')">
                    <td><b>${g.emp.code || "-"}</b></td>
                    <td>${g.emp.name || "-"}</td>
                    <td>${g.emp.dept || "-"}</td>
                    <td>${g.emp.company || "-"}</td>
                    <td>${[...new Set(g.logs.map(l => l.shiftName).filter(Boolean))].join(", ") || g.emp.shift || "-"}</td>
                    <td>
                        <span class="badge ${badgeClass}">${g.count} Early ${dayWord}</span>
                    </td>
                </tr>
            `;
            }).join("");

            const flatItems = [];
            groups.forEach((g) => g.logs.forEach((log) => flatItems.push({ log, emp: g.emp, date: log.date })));

            this._lastData["early-out"] = flatItems.map(({ log, emp, date }) => ({
                ...this._commonCols(emp),
                Shift: log?.shiftName || emp.shift,
                ShiftStart: log?.shiftStart, 
                ShiftEnd: log?.shiftEnd,
                Date: this._formatDate(date), 
                In: log?.inTime, 
                Out: log?.outTime,
                Hours: log?.hoursWorked, 
                EarlyByMins: log?.earlyBy,
            }));

            const byShift = this._countBy(flatItems, (it) => (it.log && it.log.shiftName) || it.emp.shift || "No Shift");
            const shifts = Object.keys(byShift);

            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);
            for (let i = startPage; i <= endPage; i++) {
                // Highlight the page we are on
                let activeClass = "";
                if (i === currentPage) {
                    activeClass = "btn-page-active";
                }

                pageButtons += `
                <button class="btn-page ${activeClass}" onclick="AppController.view._reRenderEarlyOutPage(${i})">
                    ${i}
                </button>
            `;
            }

            // Disable « ‹ on the first page and › » on the last page
            let firstPageDisabled = "";
            if (currentPage === 1) {
                firstPageDisabled = "disabled";
            }

            let lastPageDisabled = "";
            if (currentPage === totalPages) {
                lastPageDisabled = "disabled";
            }

            return {
                html: `
                <style>.row-danger td { background: #fef2f2; }</style>
                <h2 class="section-title"><i class="ph-fill ph-sign-out"></i> Early Out Records</h2>
                <div class="charts-grid">
                    ${this._chartCard("ch-earlyout-shift", '<i class="ph ph-clock-clockwise"></i>', "sky", "Early-Out Count by Shift", "Click for detail")}
                </div>
                <div id="main-table-wrap">
                    <div class="table-wrap">
                        <div class="table-header">
                            <h3>📄 Employees with Early-Out Records (click a row for detail)</h3>
                        </div>
                        <div style="overflow-x:auto">
                            <table class="data-table">
                                <thead>
                                    <tr><th>Code</th><th>Name</th><th>Dept</th><th>Company</th><th>Shift</th><th>Total Early Days</th></tr>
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
                            <button class="btn-page" ${firstPageDisabled} onclick="AppController.view._reRenderEarlyOutPage(1)">«</button>
                            <button class="btn-page" ${firstPageDisabled} onclick="AppController.view._reRenderEarlyOutPage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${lastPageDisabled} onclick="AppController.view._reRenderEarlyOutPage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${lastPageDisabled} onclick="AppController.view._reRenderEarlyOutPage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,
                renderCharts: () => {
                    Charts.stacked(
                        "ch-earlyout-shift",
                        shifts,
                        [
                            { name: "Early Out Count", data: shifts.map((s) => byShift[s]), },
                        ],
                        "Early-Out by Shift",
                        (shiftName) => {
                            const shiftLogs = flatItems.filter((it) => ((it.log && it.log.shiftName) || it.emp.shift || "No Shift") === shiftName).map((it) => it.log);
                            this._renderDrillDown(shiftLogs, `Early Out - Shift: ${shiftName}`, empMap || this._currentEarlyOutEmpMap);
                        },
                    );
                },
            };
        },

    
        _showEarlyOutEmployeeDrilldown(empId) {
            const group = (this._currentEarlyOutGroups || []).find((g) => String(g.emp.id) === String(empId));
            if (!group) {
                return;
            }
            this._renderDrillDown(group.logs, `Early Out - ${group.emp.name} (${group.emp.code})`, this._currentEarlyOutEmpMap);
        },

    
        _reRenderEarlyOutPage(page) {
            const content = this._renderEarlyOut(null, null, this._currentEarlyOutEmpMap, null, page);
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        },


        _showEarlyOutDrilldown(category = null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));

            const card = this.app.querySelector('.stat-card-clickable[data-card-key="earlyOut"]');
            if (card) {
                card.classList.add("active");
            }

            const items = this._currentTabEarlyOutItems;
            if (!items) {
                return;
            }

            // No category selected → show everyone; otherwise keep only that company category
            let filteredItems;
            if (!category) {
                filteredItems = items;
            } else {
                filteredItems = items.filter(item => {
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
                        return cat === "CC" || cat === "COMPANY CONTRACT" || cat === "COMPANY CONTRACT (CC)";
                    }

                    return cat === category;
                });
            }

            this._renderStatCardDrilldown("earlyOut", filteredItems, 1);
        }
    });
})();
