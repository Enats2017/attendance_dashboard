/**
 * Company Stats (company tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Company Stats (company tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderCompanySummaryCards(emps, stats, model, logs, empMap) {
            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);
            this._currentCompanyData = { emps, model, dayLogs, empMap };

            const sectionLabel = (text) => `
            <div style="font-size:10px;font-weight:700;text-transform:uppercase; letter-spacing:0.08em;color:#9ca3af;margin:20px 0 10px; display:flex;align-items:center;gap:8px;">
                ${text}
                <span style="flex:1;height:1px;background:#e5e7eb;display:block;"></span>
            </div>
        `;

            const colorCls = ["info", "success", "warning", "accent", "danger"];

            const counts = {};
            emps.forEach((e) => {
                if (counts[e.company] === undefined) {
                    counts[e.company] = 0;
                }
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
                if (counts[e.company] !== undefined) {
                    counts[e.company]++;
                }
            });

            const totalPresentHalf = (stats.present || 0) + (stats.halfPresent || 0) + (stats.weeklyOffPresent || 0) + (stats.weeklyOffHalfPresent || 0) + (stats.singlePunch || 0);

            this._currentTabPresentHeadcountItems = dayLogs.filter((l) =>
                this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch")
            ).map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date
            }));

            const headcountCardHtml = `
            <div class="stat-card stat-card-clickable" data-card-key="presentHeadcount" onclick="AppController.view._showPresentHeadcountDrilldown()">
                <div class="stat-icon"><i class="ph ph-users"></i></div>
                <div class="stat-content">
                    <span class="stat-label">Total Presentcount</span>
                    <span class="stat-value">${totalPresentHalf}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `;

            const avgHoursCardHtml = `
            <div class="stat-card">
                <div class="stat-icon"><i class="ph ph-timer"></i></div>
                <div class="stat-content">
                    <span class="stat-label">Avg Hours</span>
                    <span class="stat-value">${stats.avgHours}h</span>
                </div>
            </div>
        `;

            this._currentCompanyData = { emps, model, dayLogs, empMap };

            const sectionLabelCS = (text) => `
            <div style="font-size:10px;font-weight:700;text-transform:uppercase; letter-spacing:0.08em;color:#9ca3af;margin:20px 0 10px; display:flex;align-items:center;gap:8px;">
                ${text}
                <span style="flex:1;height:1px;background:#e5e7eb;display:block;"></span>
            </div>
        `;

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE", "OTHER"];
            const categoryLabels = {
                "ON-ROLL": "ON-ROLL",
                "CC": "COMPANY CONTRACT (CC)",
                "CONTRACTOR": "CONTRACTOR",
                "OUTSOURCE": "OUTSOURCE",
                "OTHER": "UNASSIGNED",
            };

            const mergeCat = (rawCat) => {
                return rawCat || "OTHER";          // stop folding OUTSOURCE/OTHER into CONTRACTOR
            };

            const companiesByCategory = {};
            emps.forEach((e) => {
                const cat = mergeCat(e.companyCategory);
                if (!companiesByCategory[cat]) {
                    companiesByCategory[cat] = new Set();
                }
                companiesByCategory[cat].add(e.company);
            });

            const catCardsHtml = categoryOrder.map((cat, i) => {
                const companySet = companiesByCategory[cat];
                const companyNames = companySet ? [...companySet] : [];
                const catLabel = categoryLabels[cat] || cat;

                const topLabel = `
                <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#9ca3af;margin-bottom:8px;">
                    ${catLabel}
                </div>
            `;

                if (companyNames.length === 0) {
                    return `
                    <div class="stat-card ${colorCls[i % colorCls.length]}">
                        ${topLabel}
                        <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">Total Companies</span>
                            <span class="stat-value">0</span>
                        </div>
                    </div>
                `;
                }

                const catPresentTotal = companyNames.reduce((sum, c) => sum + (counts[c] || 0), 0);

                return `
                <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-company-category="${cat}" onclick="AppController.view._showCompanyCategoryDrilldown('${cat}')">
                    ${topLabel}
                    <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                    <div class="stat-content">
                        ${companyNames.length === 1
                            ? `<span class="stat-label">${this._escapeAttr(companyNames[0])}</span><span class="stat-value">${counts[companyNames[0]] || 0}</span>`
                            : `<span class="stat-label">Total Present</span><span class="stat-value">${catPresentTotal}</span><span class="stat-card-sub">(${companyNames.length} Companies)</span>`
                        }
                    </div>
                </div>
            `;
            }).join("");

            return `
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${headcountCardHtml}
                ${catCardsHtml}
                ${avgHoursCardHtml}
            </div>
            <div id="company-category-drilldown" style="margin-top:8px;"></div>
        `;
        },


        _showCompanyDrilldown(company) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-company="${company}"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentCompanyData;
            if (!data) {
                return;
            }

            let items;
            if (data.isDashboard) {
                items = data.emps.filter((e) => e.company === company).map((emp) => ({ log: null, emp, date: null }));
            } else {
                items = data.dayLogs.filter((l) => {
                    const e = data.empMap[l.empId];
                    if (!e || e.company !== company) {
                        return false;
                    }
                    return (this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "Single Punch"));
                }).map((l) => ({
                    log: l,
                    emp: data.empMap[l.empId],
                    date: l.date,
                }));
            }

            this._renderStatCardDrilldown("company_" + company, items, 1);
        },


        _showCompanyCategoryDrilldown(category) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-company-category="${category}"]`);
            if (card) {
                card.classList.add("active");
            }

            this._closeCompanyLocationCards();   
            this._closeStatCardDrilldown();
            this._closeGenderLocationCards();      
            this._closeWorkforceLocationCards();   
            this._closeAgeGroupLocationCards();    
            this._closeCategoryLocationCards();
            this._closeCategoryCompanyCards();

            const data = this._currentCompanyData;
            if (!data) {
                return;
            }
            const { emps, dayLogs, empMap, isDashboard } = data;

            const mergeCat = (rawCat) => {
                return rawCat || "OTHER";
            };

            const catEmps = emps.filter((e) => mergeCat(e.companyCategory) === category);
            const companyCounts = {};
            catEmps.forEach((e) => {
                if (companyCounts[e.company] === undefined) {
                    companyCounts[e.company] = 0;
                }
            });

            if (isDashboard) {
                catEmps.forEach((e) => { companyCounts[e.company]++; });
            } else {
                dayLogs.forEach((l) => {
                    const e = empMap[l.empId];
                    if (!e || mergeCat(e.companyCategory) !== category) {
                        return;
                    }
                
                    const isPresentOrHalf = this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch");
                
                    if (!isPresentOrHalf) {
                        return;
                    }
                    if (companyCounts[e.company] !== undefined) {
                        companyCounts[e.company]++;
                    }
                });
            }
        
            const companies = Object.keys(companyCounts);

            const colorCls = ["info", "success", "warning", "accent", "danger"];

            const panel = document.getElementById("dashboard-company-category-drilldown") || document.getElementById("company-category-drilldown");
        
            if (!panel) {
                return;
            }

            if (companies.length === 1) {
                panel.innerHTML = "";
                this._showCompanySelected(companies[0]);   
                return;
            }

            const scope = isDashboard ? AppController.model.getLocationScope() : null;
            if (scope && scope.count > 1) {
                this._currentCategoryData = { category, catEmps };
                this._showCategoryLocationCards(category, catEmps);
                return;
            }

            const cardsHtml = companies.map((c, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-company="${this._escapeAttr(c)}" onclick="AppController.view._showCompanySelected('${this._escapeAttr(c)}')">   
                <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${c}</span>
                    <span class="stat-value">${companyCounts[c]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const categoryLabelsForDrilldown = {
                "ON-ROLL": "ON-ROLL",
                "CC": "COMPANY CONTRACT (CC)",
                "CONTRACTOR": "CONTRACTOR",
                "OUTSOURCE": "OUTSOURCE"
            };

            panel.style.display = "block";
        
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${categoryLabelsForDrilldown[category] || category}
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;

            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showCategoryLocationCards(category, catEmps) {
            const locations = AppController.model.sortLocations([...new Set(catEmps.map(e => e.location || 'Unassigned'))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];

            const counts = {};
            locations.forEach(l => counts[l] = 0);

            const locationCompanies = {};
            locations.forEach(loc => {
                locationCompanies[loc] = new Set();
            });

            catEmps.forEach(e => {
                const loc = e.location || "Unassigned";
                counts[loc]++;
                locationCompanies[loc].add(e.company);
            });

            this._currentCategoryLocationData = { category, catEmps };

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-category-location="${this._escapeAttr(loc)}" onclick="AppController.view._showCategoryLocationSelected('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span style="font-size:12px;color:#64748b;">(${locationCompanies[loc].size} Companies)</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const categoryLabelsForDrilldown = { "ON-ROLL": "ON-ROLL", "CC": "COMPANY CONTRACT (CC)", "CONTRACTOR": "CONTRACTOR" };
            const panel = document.getElementById("dashboard-company-category-drilldown") || document.getElementById("company-category-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${categoryLabelsForDrilldown[category] || category} — BY LOCATION
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
            <div id="dashboard-category-company-drilldown" style="margin-top:8px;"></div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showCategoryLocationSelected(location) {
            document.querySelectorAll("[data-category-location]").forEach(c => c.classList.remove("active"));
            const card = this.app.querySelector(`[data-category-location="${location}"]`);
            if (card) {
                card.classList.add("active");
            }
            this._closeStatCardDrilldown();

            const data = this._currentCategoryLocationData;
            if (!data) {
                return;
            }
            const { category, catEmps } = data;

            const locEmps = catEmps.filter(e => (e.location || 'Unassigned') === location);
            this._showCategoryCompanyCards(category, location, locEmps);
        },


        _showCategoryCompanyCards(category, location, locEmps) {
            const companyCounts = {};
            locEmps.forEach(e => { companyCounts[e.company] = (companyCounts[e.company] || 0) + 1; });
            const companies = Object.keys(companyCounts);
            const colorCls = ["info", "success", "warning", "accent", "danger"];

            this._currentCategoryCompanyData = { category, location, locEmps };

            const cardsHtml = companies.map((c, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-category-company="${this._escapeAttr(c)}" onclick="AppController.view._showCategoryCompanyDrilldown('${this._escapeAttr(c)}')">
                <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(c)}</span>
                    <span class="stat-value">${companyCounts[c]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("dashboard-category-company-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${this._escapeAttr(location)} — COMPANIES
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showCategoryCompanyDrilldown(company) {
            document.querySelectorAll("[data-category-company]").forEach(c => c.classList.remove("active"));
            const card = this.app.querySelector(`[data-category-company="${company}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentCategoryCompanyData;
            if (!data) {
                return;
            }
            const { category, location, locEmps } = data;

            const items = locEmps.filter(e => e.company === company).map(emp => ({ log: null, emp, date: null }));

            const catData = this._currentCategoryData;
            const fullItems = catData ? catData.catEmps.filter(e => e.company === company).map(emp => ({ log: null, emp, date: null })) : items;

            this._renderStatCardDrilldown("categoryCompany_" + category + "_" + location + "_" + company, items, 1, "stat-card-drilldown", "AppController.view._closeStatCardDrilldown()", fullItems, company + "_" + category + "_all_locations");
        },


        _closeCategoryLocationCards() {
            document.querySelectorAll("[data-category-location]").forEach(c => c.classList.remove("active"));
        },


        _closeCategoryCompanyCards() {
            const panel = document.getElementById("dashboard-category-company-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll("[data-category-company]").forEach(c => c.classList.remove("active"));
        },


        _showCompanySelected(company) {
            const data = this._currentCompanyData;
            if (!data || !data.isDashboard) {
                this._showCompanyDrilldown(company);
                return;
            }

            this._closeGenderLocationCards();      
            this._closeWorkforceLocationCards();   
            this._closeAgeGroupLocationCards();    

            const scope = AppController.model.getLocationScope();
            if (!scope || scope.count <= 1) {
                this._closeCompanyLocationCards();
                this._showCompanyDrilldown(company);
                return;
            }

            this._showCompanyLocationCards(company);
        },


        _closeCompanyLocationCards() {
            const panel = document.getElementById("dashboard-company-location-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll("[data-company-location]").forEach((c) => c.classList.remove("active"));
        },


        _showCompanyLocationCards(company) {
            document.querySelectorAll(".stat-card-clickable[data-company]").forEach((c) => c.classList.remove("active"));
            const companyCard = this.app.querySelector(`.stat-card-clickable[data-company="${company}"]`);
            if (companyCard) {
                companyCard.classList.add("active");
            }
            this._closeStatCardDrilldown();

            const data = this._currentCompanyData;
            if (!data) {
                return;
            }
            const { emps } = data;

            const companyEmps = emps.filter((e) => e.company === company);
            const locations = AppController.model.sortLocations([...new Set(companyEmps.map((e) => e.location || "Unassigned"))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const counts = {};
            locations.forEach((l) => (counts[l] = 0));
            companyEmps.forEach((e) => { counts[e.location || "Unassigned"]++; });

            this._currentCompanyLocationData = { company, emps: companyEmps };

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-company-location="${this._escapeAttr(loc)}" onclick="AppController.view._showCompanyLocationDrilldown('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("dashboard-company-location-drilldown");
            if (!panel) {
                return;
            }

            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${this._escapeAttr(company)} — BY LOCATION
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showCompanyLocationDrilldown(location) {
            document.querySelectorAll("[data-company-location]").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`[data-company-location="${location}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentCompanyLocationData;
            if (!data) {
                return;
            }
            const { emps } = data;

            const items = emps.filter((e) => (e.location || "Unassigned") === location).map((emp) => ({ log: null, emp, date: null }));
            const fullItems = emps.map((emp) => ({ log: null, emp, date: null }));

            this._renderStatCardDrilldown("companyLocation_" + data.company + "_" + location, items, 1, "stat-card-drilldown", "AppController.view._closeStatCardDrilldown()", fullItems, data.company + "_all_locations");
        },


        _showAvgHoursDrilldown() {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-card-key="avgHours"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentCompanyData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap } = data;
            const items = dayLogs.filter((l) => (l.hoursWorked || 0) > 0).sort((a, b) => (b.hoursWorked || 0) - (a.hoursWorked || 0)).map((l) => ({ log: l, emp: empMap[l.empId], date: l.date }));

            this._renderStatCardDrilldown("avgHours", items, 1);
        },


        _renderCompanyWise(logs, emps, empMap, model, page = 1) {
            this._currentCompanyWiseLogs = logs;
            this._currentCompanyWiseEmps = emps;
            this._currentCompanyWiseEmpMap = empMap;
            this._currentCompanyWiseModel = model;
            const comps = [...new Set(emps.map((e) => e.company))];
            const { dateFrom, dateTo } = model.state.filters;
            const groups = this._computeGroupedDayStats(emps, logs, dateFrom, dateTo, (e) => e.company);
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            const rows = comps.map((c) => {
                const g = groups[c] || { total: 0, present: 0, halfPresent: 0, weeklyOffPresent: 0, weeklyOffHalfPresent: 0, weeklyOff: 0, absent: 0, singlePunch: 0 };
                const rate = g.total ? Math.round((g.present / g.total) * 100) + "%" : "0%";
                return [c, g.total, g.present, g.halfPresent, g.weeklyOffPresent, g.weeklyOffHalfPresent, g.weeklyOff, g.singlePunch, g.absent, rate]; // ← inserted singlePunch before absent
            });

            this._lastData["company-wise"] = rows.map((r) => ({
                Company: r[0],
                Total: r[1],
                Present: r[2],
                HalfPresent: r[3],
                WOPresent: r[4],
                WOHalfPresent: r[5],
                WeeklyOff: r[6],
                Absent: r[7],
                Rate: r[8],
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
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderCompanyWisePage(${i})">
                    ${i}
                </button>
            `;
            }
            return {
                html: `
                <h2 class="section-title"><i class="ph-fill ph-buildings"></i> Company Statistics</h2>
                <div class="charts-grid">
                    ${this._chartCard("ch-comp-bar", '<i class="ph-fill ph-chart-bar"></i>', "violet", "Company Breakdown")}
                </div>

               <div id="main-table-wrap">
                    ${this._tableHTML("tbl-comp", ["Company", "Total", "Present", "Half Present", "WO Present", "WO Half Present", "Weekly Off", "Single Punch", "Absent", "Rate"], pageRows, "company-wise", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${rows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, rows.length)} of ${rows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderCompanyWisePage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderCompanyWisePage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderCompanyWisePage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderCompanyWisePage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,

                renderCharts: () => {
                    Charts.stacked(
                        "ch-comp-bar",
                        comps,
                        [
                            { name: "Present", data: rows.map((r) => r[2]) },
                            { name: "Half Present", data: rows.map((r) => r[3]) },
                            { name: "WO Present", data: rows.map((r) => r[4]) },
                            { name: "WO Half Present", data: rows.map((r) => r[5]) },
                            { name: "Weekly Off", data: rows.map((r) => r[6]) },
                            { name: "Single Punch", data: rows.map((r) => r[7]) },
                            { name: "Absent", data: rows.map((r) => r[8]) },
                        ],
                        "Company Attendance",
                        (company, index, seriesIndex, seriesName) => {
                            const filteredLogs = dayLogs.filter((l) => {
                                const e = empMap[l.empId];
                                if (!e || e.company !== company) {
                                    return false;
                                }
                                return this._matchesStatus(l, seriesName);
                            });
                            this._renderDrillDown(filteredLogs, `Company: ${company} - ${seriesName}`, empMap);
                        },
                    );
                },
            };
        },
    
    
        _reRenderCompanyWisePage(page) {
            const content = this._renderCompanyWise(
                this._currentCompanyWiseLogs,
                this._currentCompanyWiseEmps,
                this._currentCompanyWiseEmpMap,
                this._currentCompanyWiseModel,
                page
            );
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
