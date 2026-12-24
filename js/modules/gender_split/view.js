/**
 * Gender Split (gender tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Gender Split (gender tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderGenderSummaryCards(emps, stats, model, logs, empMap) {
            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);
            this._currentGenderSummaryData = { emps, model, dayLogs, empMap, isDashboard: false, };

            const genders = ["Male", "Female"];
            const genderIcons = { Male: "ph-gender-male", Female: "ph-gender-female", };
            const genderCls = { Male: "info", Female: "accent" };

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
            genders.forEach((g) => (counts[g] = 0));

            const catCountsByGender = {};
            genders.forEach((g) => {
                catCountsByGender[g] = {
                    "ON-ROLL": 0,
                    "CC": 0,
                    "CONTRACTOR": 0,
                    "OUTSOURCE": 0
                };
            });

            const totalCatCounts = {
                "ON-ROLL": 0,
                "CC": 0,
                "CONTRACTOR": 0,
                "OUTSOURCE": 0
            };

            dayLogs.forEach((l) => {
                const e = empMap[l.empId];
            
                if (!e) {
                    return;
                }
            
                const isPresentOrHalf = this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch");
            
                if (!isPresentOrHalf) {
                    return;
                }
            
                if (counts[e.gender] !== undefined) {
                    counts[e.gender]++;

                    const cat = mergeCat(e.companyCategory);

                    if (cat && catCountsByGender[e.gender][cat] !== undefined) {
                        catCountsByGender[e.gender][cat]++;
                    }

                    if (cat && totalCatCounts[cat] !== undefined) {
                        totalCatCounts[cat]++;
                    }
                }
            });

            this._currentTabPresentHeadcountItems = dayLogs.filter((l) => this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch"),).map((l) => ({ log: l, emp: empMap[l.empId], date: l.date }));
        
            const totalPresentHalf = (stats.present || 0) + (stats.halfPresent || 0) + (stats.weeklyOffPresent || 0) + (stats.weeklyOffHalfPresent || 0) + (stats.singlePunch || 0);

            const cards = [
                { type: "headcount", label: "Total Presentcount", val: totalPresentHalf, icon: "ph-users", cls: "", catCounts: totalCatCounts, },
                ...genders.map((g) => ({ type: "gender", label: g, val: counts[g], icon: genderIcons[g], cls: genderCls[g], gender: g, catCounts: catCountsByGender[g], })),
                { type: "avgHours", label: "Avg Hours", val: stats.avgHours + "h", icon: "ph-timer", cls: "", },
            ];

            return `
                <div class="summary-grid summary-grid-category">
                    ${cards.map((c) => {
                        if (c.type === "gender") {
                            return `
                                <div class="stat-card ${c.cls} stat-card-clickable" data-gender="${this._escapeAttr(c.gender)}" onclick="AppController.view._showGenderSummaryDrilldown('${this._escapeAttr(c.gender)}')">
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
                                            <div class="stat-category-item" data-category="${cat}" data-gender="${this._escapeAttr(c.gender)}" title="View ${cat} only"
                                                onclick="event.stopPropagation(); AppController.view._showGenderSummaryDrilldown('${this._escapeAttr(c.gender)}', '${cat}')"
                                            >
                                                <span class="cat-label">${cat}</span>
                                                <span class="cat-value">${c.catCounts[cat] || 0}</span>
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
                                        <div class="stat-category-item" data-card-key="presentHeadcount" data-category="${cat}" title="View ${cat} only"
                                            onclick="event.stopPropagation(); AppController.view._showPresentHeadcountDrilldown('${cat}')"
                                        >
                                            <span class="cat-label">${cat}</span>
                                            <span class="cat-value">${c.catCounts[cat] || 0}</span>
                                        </div>
                                    `).join("")}
                                </div>
                            </div>
                        `;
                    }).join("")}
                </div>
            `;
        },


        _showGenderSummaryDrilldown(gender, category=null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-gender="${gender}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentGenderSummaryData;
            if (!data) {
                return;
            }

            if (data.isDashboard) {
                this._closeStatCardDrilldown();
                this._closeWorkforceLocationCards();   
                this._closeAgeGroupLocationCards();    
                this._closeCompanyLocationCards();  
                this._closeCategoryLocationCards();
                this._closeCategoryCompanyCards();
                const scope = AppController.model.getLocationScope();
                if (!scope || scope.count <= 1) {
                    this._closeGenderLocationCards();
                    const items = data.emps.filter((e) => e.gender === gender).map((emp) => ({ log: null, emp, date: null }));
                    this._renderStatCardDrilldown("genderSummary_" + gender, items, 1);
                    return;
                }
                this._showGenderLocationCards(gender);
                return;
            }

            const items = data.dayLogs.filter((l) => {
                const e = data.empMap[l.empId];
                if (!e || e.gender !== gender) {
                    return false;
                }
                return (this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch"));
            }).map((l) => ({ log: l, emp: data.empMap[l.empId], date: l.date }));

            const filteredItems = category ? items.filter((item) => {
                const emp = item.emp;
                return (emp?.companyCategory?.toUpperCase().trim() === category);
            }) : items;

            this._renderStatCardDrilldown("genderSummary_" + gender, filteredItems, 1);
        },


        _showGenderLocationCards(gender) {
            const data = this._currentGenderSummaryData;
            if (!data) {
                return;
            }
            const genderEmps = data.emps.filter(e => e.gender === gender);

            const locations = AppController.model.sortLocations([...new Set(genderEmps.map(e => e.location || 'Unassigned'))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const counts = {};
            locations.forEach(l => counts[l] = 0);
            genderEmps.forEach(e => counts[e.location || 'Unassigned']++);

            this._currentGenderLocationData = { gender, emps: genderEmps };

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-gender-location="${this._escapeAttr(loc)}" onclick="AppController.view._showGenderLocationDrilldown('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("dashboard-gender-location-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${gender.toUpperCase()} — BY LOCATION
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },

        _showGenderLocationDrilldown(location) {
            document.querySelectorAll('[data-gender-location]').forEach(c => c.classList.remove('active'));
            const card = this.app.querySelector(`[data-gender-location="${location}"]`);
            if (card) {
                card.classList.add('active');
            }

            const data = this._currentGenderLocationData;
            if (!data) {
                return;
            }
            const items = data.emps.filter(e => (e.location || 'Unassigned') === location).map(emp => ({ log: null, emp, date: null }));
            const fullItems = data.emps.map(emp => ({ log: null, emp, date: null }));
            this._renderStatCardDrilldown("genderLocation_" + data.gender + "_" + location, items, 1, "stat-card-drilldown", "AppController.view._closeStatCardDrilldown()", fullItems, data.gender + "_all_locations");
        },

        _closeGenderLocationCards() {
            const panel = document.getElementById("dashboard-gender-location-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll("[data-gender-location]").forEach(c => c.classList.remove("active"));
        },


        _showAvgHoursGenderDrilldown() {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-card-key="avgHoursGender"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentGenderSummaryData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap } = data;
            const items = dayLogs.filter((l) => (l.hoursWorked || 0) > 0).sort((a, b) => (b.hoursWorked || 0) - (a.hoursWorked || 0)).map((l) => ({ log: l, emp: empMap[l.empId], date: l.date }));

            this._renderStatCardDrilldown("avgHoursGender", items, 1);
        },


        _renderGenderWise(logs, emps, empMap, model, page = 1) {
            this._currentGenderWiseLogs = logs;
            this._currentGenderWiseEmps = emps;
            this._currentGenderWiseEmpMap = empMap;
            this._currentGenderWiseModel = model;
            const genders = ["Male", "Female"];
            const { dateFrom, dateTo } = model.state.filters;

            const groups = this._computeGroupedDayStats(emps, logs, dateFrom, dateTo, (e) => e.gender);
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            const rows = genders.map((g) => {
                const grp = groups[g] || { total: 0, present: 0, halfPresent: 0, weeklyOffPresent: 0, weeklyOffHalfPresent: 0, weeklyOff: 0, singlePunch: 0, absent: 0, };
                const rate = grp.total ? Math.round((grp.present / grp.total) * 100) + "%" : "0%";
                return [g, grp.total, grp.present, grp.halfPresent, grp.weeklyOffPresent, grp.weeklyOffHalfPresent, grp.weeklyOff, grp.singlePunch || 0, grp.absent, rate];
            });

            this._lastData["gender-wise"] = rows.map((r) => ({
                Gender: r[0],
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
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderGenderWisePage(${i})">
                    ${i}
                </button>
            `;
            }
            return {
                html: `
                <h2 class="section-title">
                    <i class="ph-fill ph-gender-intersex"></i> Gender Split
                </h2>

                <div class="charts-grid">
                    ${this._chartCard("ch-gender-bar", '<i class="ph-fill ph-chart-bar"></i>', "violet", "Attendance by Gender", "Click bar for detail")}
                </div>

               <div id="main-table-wrap">
                    ${this._tableHTML("tbl-gen", ["Gender", "Total", "Present", "Half Present", "WO Present", "WO Half Present", "Weekly Off", "Single Punch", "Absent", "Rate"], pageRows, "gender-wise", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${rows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, rows.length)} of ${rows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderGenderWisePage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderGenderWisePage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderGenderWisePage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderGenderWisePage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,

                renderCharts: () => {
                    Charts.stacked(
                        "ch-gender-bar",
                        genders,
                        [
                            { name: "Present", data: genders.map((g) => (groups[g] || {}).present || 0), },
                            { name: "Half Present", data: genders.map((g) => (groups[g] || {}).halfPresent || 0), },
                            { name: "WO Present", data: genders.map((g) => (groups[g] || {}).weeklyOffPresent || 0), },
                            { name: "WO Half Present", data: genders.map((g) => (groups[g] || {}).weeklyOffHalfPresent || 0), },
                            { name: "Weekly Off", data: genders.map((g) => (groups[g] || {}).weeklyOff || 0), },
                            { name: "Single Punch", data: genders.map((g) => (groups[g] || {}).singlePunch || 0), },
                            { name: "Absent", data: genders.map((g) => (groups[g] || {}).absent || 0), },
                        ],
                        "Gender Attendance",
                        (gender, index, seriesIndex, seriesName) => {
                            const filteredLogs = dayLogs.filter((l) => {
                                const e = empMap[l.empId];
                                if (!e || e.gender !== gender) {
                                    return false;
                                }
                                return this._matchesStatus(l, seriesName);
                            });
                            this._renderDrillDown(
                                filteredLogs,
                                `Gender: ${gender} - ${seriesName}`,
                                empMap,
                            );
                        },
                    );
                },
            };
        },
    
    
        _reRenderGenderWisePage(page) {
            const content = this._renderGenderWise(
                this._currentGenderWiseLogs,
                this._currentGenderWiseEmps,
                this._currentGenderWiseEmpMap,
                this._currentGenderWiseModel,
                page
            );
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
