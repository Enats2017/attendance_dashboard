/**
 * Designation Stats (designation tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Designation Stats (designation tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderDesignationFamilySummaryCards(emps, stats, model, logs, empMap) {
            const families = model.state.data.designationFamilies || [];
            const famMap = model.state.data.designationToFamilyMap || {};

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

            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            this._currentDesigFamilySummaryData = { emps, model, dayLogs, empMap, famMap, families };

            this._currentTabPresentHeadcountItems = dayLogs.filter((l) =>
                this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch")
            ).map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date,
            }));

            const totalPresentHalf = (stats.present || 0) + (stats.halfPresent || 0) + (stats.weeklyOffPresent || 0) + (stats.weeklyOffHalfPresent || 0) + (stats.singlePunch || 0);

            if (!families.length) {
                return `
                <div class="summary-grid">
                    <div class="stat-card stat-card-clickable" data-card-key="presentHeadcount" onclick="AppController.view._showPresentHeadcountDrilldown()">
                        <div class="stat-icon"><i class="ph ph-users"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">Total Presentcount</span>
                            <span class="stat-value">${totalPresentHalf}</span>
                            <span class="stat-card-hint">↓ click to view</span>
                        </div>
                    </div>
                </div>
                <p style="padding:16px;color:#94a3b8;">No designation families created yet. Go to "Designation Families" tab to create some.</p>
            `;
            }

            const colorCls = ["info", "success", "warning", "accent", "danger"];

            const counts = {};

            const totalCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            const familyCatCounts = {};

            families.forEach((f) => {
                counts[f.id] = 0;
                familyCatCounts[f.id] = {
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

                const famInfo = famMap[e.designationId];

                if (!famInfo || counts[famInfo.familyId] === undefined) {
                    return;
                }

                counts[famInfo.familyId]++;

                const cat = mergeCat(e.companyCategory);

                if (cat && totalCatCounts[cat] !== undefined) {
                    totalCatCounts[cat]++;
                }

                if (cat && familyCatCounts[famInfo.familyId] && familyCatCounts[famInfo.familyId][cat] !== undefined) {
                    familyCatCounts[famInfo.familyId][cat]++;
                }
            });

            const cards = [
                { type: "headcount", label: "Total Presentcount", val: totalPresentHalf, icon: "ph-users", cls: "", catCounts: totalCatCounts },
                ...families.map((f, i) => ({ type: "family", label: f.name, val: counts[f.id], icon: "ph-cards", cls: colorCls[i % colorCls.length], familyId: f.id, catCounts: familyCatCounts[f.id] })),
                { type: "avgHours", label: "Avg Hours", val: stats.avgHours + "h", icon: "ph-timer", cls: "", },
            ];

            return `
            <div class="summary-grid summary-grid-category">
                ${cards.map((c) => {
                if (c.type === "family") {
                    return `
                        <div class="stat-card ${c.cls} stat-card-clickable" data-family-id="${c.familyId}" onclick="AppController.view._showDesignationFamilyDrilldown(${c.familyId})">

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
                                    <div class="stat-category-item" data-family-id="${c.familyId}" data-category="${cat}" title="View ${cat} only"
                                        onclick="event.stopPropagation(); AppController.view._showDesignationFamilyDrilldown(${c.familyId}, '${cat}')"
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
                            <div class="stat-icon"><i class="ph ${c.icon}">
                                </i>
                            </div>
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


        _showDesignationFamilyDrilldown(familyId, category = null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));

            const card = this.app.querySelector(`.stat-card-clickable[data-family-id="${familyId}"]`);

            if (card) {
                card.classList.add("active");
            }

            const data = this._currentDesigFamilySummaryData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap, famMap } = data;

            const items = dayLogs.filter((l) => {
                const e = empMap[l.empId];

                if (!e) {
                    return false;
                }

                const famInfo = famMap[e.designationId];

                if (!famInfo || famInfo.familyId !== familyId) {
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
            }).map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date
            }));

            this._renderStatCardDrilldown("desigFamily_" + familyId, items, 1);
        },


        _renderDesignationWise(logs, emps, empMap, model, page = 1) {
            this._currentDesignationWiseLogs = logs;
            this._currentDesignationWiseEmps = emps;
            this._currentDesignationWiseEmpMap = empMap;
            this._currentDesignationWiseModel = model;
            const desigMap = {};

            emps.forEach((e) => {
                const name = e.designation || "Staff";
                const raw = e.designationGlobalSortOrder;
                const order = (raw === null || raw === undefined || raw === "") ? Infinity : raw;
                if (!desigMap[name] || order < desigMap[name].order) {
                    desigMap[name] = { name, order };
                }
            });

            const desigs = Object.values(desigMap).sort((a, b) => {
                if (a.order !== b.order) {
                    return a.order - b.order;
                }
                return a.name.localeCompare(b.name);
            }).map((d) => d.name);

            const { dateFrom, dateTo } = model.state.filters;
            const groups = this._computeGroupedDayStats(emps, logs, dateFrom, dateTo, (e) => e.designation || "Staff");
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            const rows = desigs.map((d) => {
                const g = groups[d] || { total: 0, present: 0, halfPresent: 0, weeklyOffPresent: 0, weeklyOffHalfPresent: 0, weeklyOff: 0, singlePunch: 0, absent: 0 };
                const rate = g.total ? Math.round((g.present / g.total) * 100) + "%" : "0%";
                return [d, g.total, g.present, g.halfPresent, g.weeklyOffPresent, g.weeklyOffHalfPresent, g.weeklyOff, g.singlePunch, g.absent, rate];
            });

            this._lastData["designation-wise"] = rows.map((r) => ({
                Designation: r[0],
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
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderDesignationWisePage(${i})">
                    ${i}
                </button>
            `;
            }
            return {
                html: `
                <h2 class="section-title"><i class="ph-fill ph-identification-badge"></i> Designation Statistics</h2>
                <div class="charts-grid">
                    ${this._chartCard("ch-desig-bar", '<i class="ph-fill ph-chart-bar"></i>', "teal", "Present by Designation", "Click a segment for detail")}
                </div>
               <div id="main-table-wrap">
                    ${this._tableHTML("tbl-desig", ["Designation", "Total", "Present", "Half Present", "WO Present", "WO Half Present", "Weekly Off", "Single Punch", "Absent", "Rate"], pageRows, "designation-wise", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${rows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, rows.length)} of ${rows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderDesignationWisePage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderDesignationWisePage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderDesignationWisePage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderDesignationWisePage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,

                renderCharts: () => {
                    Charts.stacked(
                        "ch-desig-bar",
                        desigs,
                        [
                            { name: "Present", data: rows.map((r) => r[2]) },
                            { name: "Half Present", data: rows.map((r) => r[3]) },
                            { name: "WO Present", data: rows.map((r) => r[4]) },
                            { name: "WO Half Present", data: rows.map((r) => r[5]) },
                            { name: "Weekly Off", data: rows.map((r) => r[6]) },
                            { name: "Single Punch", data: rows.map((r) => r[7]) },
                            { name: "Absent", data: rows.map((r) => r[8]) },
                        ],
                        "Designation Attendance",
                        (designation, index, seriesIndex, seriesName) => {
                            const filteredLogs = dayLogs.filter((l) => {
                                const e = empMap[l.empId];
                                if (!e) {
                                    return false;
                                }
                                if ((e.designation || "Staff") !== designation) {
                                    return false;
                                }
                                return this._matchesStatus(l, seriesName);
                            });
                            this._renderDrillDown(filteredLogs, `Designation: ${designation} - ${seriesName}`, empMap);
                        },
                        true
                    );
                },
            };
        },
    
    
        _reRenderDesignationWisePage(page) {
            const content = this._renderDesignationWise(this._currentDesignationWiseLogs, this._currentDesignationWiseEmps, this._currentDesignationWiseEmpMap, this._currentDesignationWiseModel, page);
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
