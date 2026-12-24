/**
 * Age Analysis (age tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Age Analysis (age tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderAgeSummaryCards(emps, stats, model, logs, empMap) {
            const groups = ["Under 18", "Under 25", "25–34", "35–44", "45–54", "55–59", "60+"];
            const ageGroupIcons = {
                "Under 18": "child_care",
                "Under 25": "school",
                "25–34": "person",
                "35–44": "badge",
                "45–54": "supervisor_account",
                "55–59": "workspace_premium",
                "60+": "elderly",
            };
            const groupCls = {
                "Under 18": "info",
                "Under 25": "info",
                "25–34": "success",
                "35–44": "warning",
                "45–54": "accent",
                "55–59": "danger",
                "60+": "accent",
            };

            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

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

            const catCountsByGroup = {};
            groups.forEach(g => {
                catCountsByGroup[g] = { "ON-ROLL": 0, "CC": 0, "CONTRACTOR": 0, "OUTSOURCE": 0 };
            });

            const totalCatCounts = { "ON-ROLL": 0, "CC": 0, "CONTRACTOR": 0, "OUTSOURCE": 0 };

            console.log("========== AGE DEBUG ==========");
            console.log("Employees :", emps.length);
            console.log("Raw Logs :", logs.length);
            console.log("Day Logs :", dayLogs.length);

            const uniqueEmpDate = new Set(dayLogs.map(l => `${l.empId}_${l.date}`));

            console.log("Unique Employee-Date :", uniqueEmpDate.size);
            console.log("Duplicate Employee-Date :", dayLogs.length - uniqueEmpDate.size);

            this._currentAgeData = { emps, model, dayLogs, empMap };

            this._currentTabPresentHeadcountItems = dayLogs.filter((l) =>
                this._matchesStatus(l, "Present") ||
                this._matchesStatus(l, "Half Present") ||
                this._matchesStatus(l, "WO Present") ||
                this._matchesStatus(l, "WO Half Present") ||
                this._matchesStatus(l, "Single Punch")
            ).map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date
            }));

            const counts = {};
            groups.forEach((g) => (counts[g] = 0));

            const debugStatusCounts = {
                present: 0,
                halfPresent: 0,
                woPresent: 0,
                woHalfPresent: 0,
                weeklyOff: 0,
                absent: 0
            };

            dayLogs.forEach((l) => {
                const e = empMap[l.empId];
                if (!e) {
                    return;
                }

                if (this._matchesStatus(l, "Present")) {
                    debugStatusCounts.present++;
                } else if (this._matchesStatus(l, "Half Present")) {
                    debugStatusCounts.halfPresent++;
                } else if (this._matchesStatus(l, "WO Present")) {
                    debugStatusCounts.woPresent++;
                } else if (this._matchesStatus(l, "WO Half Present")) {
                    debugStatusCounts.woHalfPresent++;
                } else if (this._matchesStatus(l, "Weekly Off")) {
                    debugStatusCounts.weeklyOff++;
                } else {
                    debugStatusCounts.absent++;
                }

                const isPresentOrHalf = this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch");

                if (!isPresentOrHalf) {
                    return;
                }

                const g = model.getAgeGroup(e.dob);
                const cat = mergeCat(e.companyCategory);

                if (counts[g] !== undefined) {
                    counts[g]++;
                    if (cat && catCountsByGroup[g][cat] !== undefined) {
                        catCountsByGroup[g][cat]++;
                    }
                }
                if (cat && totalCatCounts[cat] !== undefined) {
                    totalCatCounts[cat]++;
                }
            });

            const totalPresentHalf = groups.reduce((sum, g) => sum + counts[g], 0);

            const cards = [
                { key: "presentHeadcount", label: "Total Presentcount", val: totalPresentHalf, icon: "ph-users", cls: "", ageGroup: null,catCounts: totalCatCounts },
                ...groups.map((g) => ({ key: "ageGroup", label: g, val: counts[g], icon: ageGroupIcons[g], cls: groupCls[g], ageGroup: g, catCounts: catCountsByGroup[g] })),
                { key: null, label: "Avg Hours", val: stats.avgHours + "h", icon: "ph-timer", cls: "", ageGroup: null, },
            ];

            return `
            <div class="summary-grid summary-grid-category">
                ${cards.map((c) => `
                    <div class="stat-card ${c.cls} ${c.key ? "stat-card-clickable" : ""}" 
                        ${c.key === "presentHeadcount" ? `data-card-key="presentHeadcount" onclick="AppController.view._showPresentHeadcountDrilldown()"` : ""}
                        ${c.ageGroup ? `data-age-group="${this._escapeAttr(c.ageGroup)}" onclick="AppController.view._showAgeGroupDrilldown('${this._escapeAttr(c.ageGroup)}')"` : ""}>
                        <div class="stat-card-top">
                            <div class="stat-card-top-left">
                                <div class="stat-icon">
                                    ${c.ageGroup ? `<span class="material-symbols-outlined">${c.icon}</span>` : `<i class="ph ${c.icon}"></i>`}
                                </div>
                                <div class="stat-content" style="align-items:center; text-align:center;">
                                    <span class="stat-label">${c.label}</span>
                                    <span class="stat-value">${c.val}</span>
                                </div>
                            </div>
                            ${c.key ? '<span class="stat-card-hint">↓ click to view</span>' : ""}
                        </div>
                        ${c.catCounts ? `
                            <div class="stat-category-row">
                                ${categoryOrder.map(cat => `
                                    <div class="stat-category-item" data-card-key="${c.key || "ageGroup"}" data-category="${cat}" data-age-group="${c.ageGroup || ""}" title="View ${cat} only" 
                                        onclick="event.stopPropagation(); ${
                                            c.key === "presentHeadcount"
                                                ? `AppController.view._showPresentHeadcountDrilldown('${cat}')`
                                                : `AppController.view._showAgeGroupDrilldown('${this._escapeAttr(c.ageGroup)}', '${cat}')`
                                    }">
                                        <span class="cat-label">${cat}</span>
                                        <span class="cat-value">${c.catCounts[cat] || 0}</span>
                                    </div>
                                `).join("")}
                            </div>
                        ` : ""}
                    </div>
                `,).join("")}
            </div>
        `;
        },


        _showAgeGroupDrilldown(group, category=null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-age-group="${group}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentAgeData;
            if (!data) {
                return;
            }

            if (data.isDashboard) {
                this._closeStatCardDrilldown();
                this._closeGenderLocationCards();      
                this._closeWorkforceLocationCards();   
                this._closeCompanyLocationCards();  
                const scope = AppController.model.getLocationScope();
                if (!scope || scope.count <= 1) {
                    this._closeAgeGroupLocationCards();
                    const items = data.emps.filter((e) => data.model.getAgeGroup(e.dob) === group).map((emp) => ({ log: null, emp, date: null }));
                    this._renderStatCardDrilldown("ageGroup_" + group, items, 1);
                    return;
                }
                this._showAgeGroupLocationCards(group);
                return;
            }

            const items = data.dayLogs.filter((l) => {
                const e = data.empMap[l.empId];
                if (!e || data.model.getAgeGroup(e.dob) !== group) {
                    return false;
                }
                return (this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch"));
            }).map((l) => ({ log: l, emp: data.empMap[l.empId], date: l.date }));

            const filteredItems = category ? items.filter((item) => {
                const emp = item.emp;
                return emp?.companyCategory?.toUpperCase().trim() === category;
            }) : items;

            this._renderStatCardDrilldown("ageGroup_" + group, filteredItems, 1);
        },


        _showAgeGroupLocationCards(group) {
            const data = this._currentAgeData;
            if (!data) {
                return;
            }
            const groupEmps = data.emps.filter(e => data.model.getAgeGroup(e.dob) === group);

            const locations = AppController.model.sortLocations([...new Set(groupEmps.map(e => e.location || 'Unassigned'))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const counts = {};
            locations.forEach(l => counts[l] = 0);
            groupEmps.forEach(e => counts[e.location || 'Unassigned']++);

            this._currentAgeGroupLocationData = { group, emps: groupEmps };

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable"
                data-age-location="${this._escapeAttr(loc)}"
                onclick="AppController.view._showAgeGroupLocationDrilldown('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("dashboard-age-location-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${group.toUpperCase()} — BY LOCATION
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },

        _showAgeGroupLocationDrilldown(location) {
            document.querySelectorAll('[data-age-location]').forEach(c => c.classList.remove('active'));
            const card = this.app.querySelector(`[data-age-location="${location}"]`);
            if (card) {
                card.classList.add('active');
            }

            const data = this._currentAgeGroupLocationData;
            if (!data) {
                return;
            }
            const items = data.emps.filter(e => (e.location || 'Unassigned') === location).map(emp => ({ log: null, emp, date: null }));
            const fullItems = data.emps.map(emp => ({ log: null, emp, date: null }));
            this._renderStatCardDrilldown("ageLocation_" + data.group + "_" + location, items, 1, "stat-card-drilldown", "AppController.view._closeStatCardDrilldown()", fullItems, data.group + "_all_locations");
        },

        _closeAgeGroupLocationCards() {
            const panel = document.getElementById("dashboard-age-location-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll("[data-age-location]").forEach(c => c.classList.remove("active"));
        },


        _renderAgeWise(logs, emps, empMap, model, page = 1) {
            // cache rakh liya re-pagination ke liye
            this._currentAgeWiseLogs = logs;
            this._currentAgeWiseEmps = emps;
            this._currentAgeWiseEmpMap = empMap;
            this._currentAgeWiseModel = model;
            const groups = ["Under 18", "Under 25", "25–34", "35–44", "45–54", "55–59", "60+"];

            const gTotal = {};
            const gPresent = {};
            const gHalfPresent = {};
            const gWoPresent = {};
            const gWoHalfPresent = {};
            const gWeeklyOff = {};
            const gSinglePunch = {};
            const gAbsent = {};

            groups.forEach((g) => {
                gTotal[g] = 0;
                gPresent[g] = 0;
                gHalfPresent[g] = 0;
                gWoPresent[g] = 0;
                gWoHalfPresent[g] = 0;
                gWeeklyOff[g] = 0;
                gSinglePunch[g] = 0;
                gAbsent[g] = 0;
            });

            const isSingleDay = model.state.filters.dateFrom === model.state.filters.dateTo;

            emps.forEach((e) => { const g = model.getAgeGroup(e.dob); gTotal[g]++; });

            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            dayLogs.forEach((l) => {
                const e = empMap[l.empId];
                if (!e) {
                    return;
                }
                const g = model.getAgeGroup(e.dob);

                if (this._matchesStatus(l, "Present")) {
                    gPresent[g]++;
                } else if (this._matchesStatus(l, "Half Present")) {
                    gHalfPresent[g]++;
                } else if (this._matchesStatus(l, "WO Present")) {
                    gWoPresent[g]++;
                } else if (this._matchesStatus(l, "WO Half Present")) {
                    gWoHalfPresent[g]++;
                } else if (this._matchesStatus(l, "Weekly Off")) {
                    gWeeklyOff[g]++;
                } else if (this._matchesStatus(l, "Single Punch")) {
                    gSinglePunch[g]++;
                } else {
                    gAbsent[g]++;
                }
            });

            const rows = groups.map((g) => {
                const attendancePercent = gTotal[g] ? (gPresent[g] / gTotal[g]) * 100 : 0;
                return [
                    g,
                    gTotal[g],
                    gPresent[g],
                    gHalfPresent[g],
                    gWoPresent[g],
                    gWoHalfPresent[g],
                    gWeeklyOff[g],
                    gSinglePunch[g],
                    gAbsent[g],
                    attendancePercent.toFixed(2) + "%",
                ];
            });

            this._lastData["age-wise"] = rows.map((r) => ({
                AgeGroup: r[0],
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
        <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderAgeWisePage(${i})">
            ${i}
        </button>
    `;
            }
            return {
                html: `
                <h2 class="section-title">
                    <i class="ph-fill ph-users-three"></i>
                    Age-Wise Analysis
                </h2>

                <div class="charts-grid">
                    ${this._chartCard("ch-age-bar", '<i class="ph-fill ph-chart-bar"></i>', "amber", "Attendance by Age Group")}
                </div>

              <div id="main-table-wrap">
                    ${this._tableHTML("tbl-age", ["Age Group", "Total Emp", "Present", "Half Present", "WO Present", "WO Half Present", "Weekly Off", "Single Punch", "Absent", "Attendance %"], pageRows, "age-wise", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${rows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, rows.length)} of ${rows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderAgeWisePage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderAgeWisePage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderAgeWisePage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderAgeWisePage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,

                renderCharts: () => {
                    Charts.stacked(
                        "ch-age-bar",
                        groups,
                        [
                            { name: "Present", data: groups.map((g) => gPresent[g]), },
                            { name: "Half Present", data: groups.map((g) => gHalfPresent[g]), },
                            { name: "WO Present", data: groups.map((g) => gWoPresent[g]), },
                            { name: "WO Half Present", data: groups.map((g) => gWoHalfPresent[g]), },
                            { name: "Weekly Off", data: groups.map((g) => gWeeklyOff[g]), },
                            { name: "Single Punch", data: groups.map((g) => gSinglePunch[g]), },
                            { name: "Absent", data: groups.map((g) => gAbsent[g]) },
                        ],
                        "Age-wise",
                        (g, index, seriesIndex, seriesName) => {
                            const filteredLogs = dayLogs.filter((l) => {
                                const e = empMap[l.empId];
                                if (!e) {
                                    return false;
                                }
                                if (model.getAgeGroup(e.dob) !== g) {
                                    return false;
                                }
                                return this._matchesStatus(l, seriesName);
                            });

                            this._renderDrillDown(filteredLogs, `Age: ${g} - ${seriesName}`, empMap,);
                        },
                    );
                },
            };
        },
    
    
        _reRenderAgeWisePage(page) {
            const content = this._renderAgeWise(
                this._currentAgeWiseLogs,
                this._currentAgeWiseEmps,
                this._currentAgeWiseEmpMap,
                this._currentAgeWiseModel,
                page
            );
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
