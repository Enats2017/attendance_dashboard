/**
 * Dashboard (feature tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Dashboard (feature tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        // Users who should NOT see the "(N m/c's)" machine count on the dashboard
        HIDE_MACHINE_COUNT_USER_IDS: [16, 37],

        _dashboardUserId() {
            const user = window.HRMS_USER || {};
            return Number(user.id) || Number(user.userId ?? user.UserId);
        },

        _shouldShowMachineCount() {
            return !this.HIDE_MACHINE_COUNT_USER_IDS.includes(this._dashboardUserId());
        },

        _requiredUnitLabel() {
            const id = this._dashboardUserId();
            if ([28, 34, 36, 13, 14].includes(id)) return "Tons";
            if ([33, 35].includes(id)) return "Winders";
            return "m/c's";
        },

        _renderDashboardSummaryCards(emps, stats, model, logs, empMap) {
            const dayLogs = [];
            this._dashChipSources = {};
        
            this._fullAvailableItems = emps.map(emp => ({ log: null, emp, date: null }));

            const staffTeamId = model.state.teamConfig?.staffTeamId ?? 7;
            const workerTeamId = model.state.teamConfig?.workerTeamId ?? 6;
            const contractTeamId = model.state.teamConfig?.contractTeamId ?? 8;
            const consultantTeamId = model.state.teamConfig?.consultantTeamId ?? 9;

            const sectionLabel = (text) => `
            <div class="dashboard-group-title" style="font-size:13px;font-weight:600;text-transform:uppercase; letter-spacing:0.06em;color:#334155;margin:24px 0 12px; display:flex;align-items:center;gap:8px;">
                ${text}
                <span style="flex:1; height:1px; background:#64748b; display:block; border-radius:2px;"></span>
            </div>
        `;

            this._currentStaffSummaryData = { emps: emps.filter((e) => e.team === staffTeamId), model, dayLogs, empMap, isDashboard: true, };
            this._currentWorkerSummaryData = { emps: emps.filter((e) => e.team === workerTeamId), model, dayLogs, empMap, isDashboard: true, };
            this._currentContractSummaryData = { emps: emps.filter((e) => e.team === contractTeamId), model, dayLogs, empMap, isDashboard: true, };
            this._currentConsultantSummaryData = { emps: emps.filter((e) => e.team === consultantTeamId), model, dayLogs, empMap, isDashboard: true, };
            this._currentUnassignedSummaryData = { emps: emps.filter(e => e.team !== staffTeamId && e.team !== workerTeamId && e.team !== contractTeamId && e.team !== consultantTeamId), model, dayLogs, empMap, isDashboard: true, };

            // --- Designation Family cards (headcount-based, not attendance-based) ---
            const dashFamilies = model.state.dashboardData?.designationFamilies || [];
            const dashFamMap = model.state.dashboardData?.designationToFamilyMap || {};

            this._currentDashboardFamilyData = { emps, model, empMap, famMap: dashFamMap, families: dashFamilies, isDashboard: true, };

            const famColorCls = ["info", "success", "warning", "accent", "danger"];
            const famCounts = {};
            dashFamilies.forEach((f) => (famCounts[f.id] = 0));
            emps.forEach((e) => {
                const famInfo = dashFamMap[e.designationId];
                if (famInfo && famCounts[famInfo.familyId] !== undefined) {
                    famCounts[famInfo.familyId]++;
                }
            });

            const dashFamiliesWithCount = dashFamilies.filter((f) => famCounts[f.id] > 0);

            const familyCardsHtml = dashFamiliesWithCount.map((f, i) => this._dashCardHtml({
                cls: famColorCls[i % famColorCls.length],
                attrs: `data-dashboard-family-id="${f.id}"`,
                onclick: `AppController.view._showDashboardFamilyDrilldown(${f.id})`,
                download: this._dashDownloadBtn(`Download ${f.name} Excel`, `AppController.view._downloadFamilyExcel(${f.id})`),
                iconHtml: '<i class="ph ph-cards"></i>',
                label: this._escapeAttr(f.name),
                value: famCounts[f.id],
                chipsLabel: "Family " + f.name,
                emps: emps.filter((e) => { const fi = dashFamMap[e.designationId]; return fi && fi.familyId === f.id; }),
            })).join("");

            // --- Headcount: Required / Available / Gap ---
            const requiredCountRaw = model.getRequiredHeadcount();
            const requiredCount = (requiredCountRaw === null || requiredCountRaw === undefined) ? '-' : requiredCountRaw;
            const totalMachines = model.getTotalMachines();

            // Machine count line is hidden for users 16 and 37
            let requiredMachinesLine = "";
            if (this._shouldShowMachineCount()) {
                requiredMachinesLine = `<span class="stat-card-sub" style="color:#334155;font-weight:600;">(${totalMachines} ${this._requiredUnitLabel()})</span>`;
            }

            const availableCount = emps.length;
            const gapCountRaw = model.getGapHeadcount();
            const gapCount = (gapCountRaw === null || gapCountRaw === undefined) ? '-' : gapCountRaw;

            const availableCard = `
            <div class="stat-card success stat-card-clickable" data-headcount="available" onclick="AppController.view._handleAvailableCardClick()" style="position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
                <button class="stat-card-download-btn" title="Download Available Employees Excel"
                    onclick="event.stopPropagation(); AppController.view.downloadFullAvailableExcel()">
                    <i class="ph ph-download-simple"></i>
                </button>
                <div class="stat-icon" style="margin:0 auto 12px;">
                    <i class="ph ph-users"></i>
                </div>
                <div class="stat-content" style="display:flex; flex-direction:column; align-items:center; width:100%; text-align:center;">
                    <span class="stat-label">Available</span>
                    <span class="stat-value">${availableCount}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `;
        
            const headcountCard = `
            <div class="stat-card info stat-card-clickable" data-headcount="required" onclick="AppController.view._showHeadcountBreakdownDrilldown('required')" style="display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
                <div class="stat-icon" style="margin:0 auto 12px;">
                    <i class="ph ph-target"></i>
                </div>

                <div class="stat-content" style="display:flex; flex-direction:column; align-items:center; width:100%; text-align:center;">
                    <span class="stat-label">Required</span>
                    <span class="stat-value">${requiredCount}</span>
                    ${requiredMachinesLine}
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
            ${availableCard}
            <div class="stat-card ${gapCount > 0 ? "danger" : "success"} stat-card-clickable" data-headcount="gap" onclick="AppController.view._showHeadcountBreakdownDrilldown('gap')" style="display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
                <div class="stat-icon" style="margin:0 auto 12px;">
                    <i class="ph ${gapCount > 0 ? "ph-warning" : "ph-check-circle"}"></i>
                </div>
                <div class="stat-content" style="display:flex; flex-direction:column; align-items:center; width:100%; text-align:center;">
                    <span class="stat-label">Gap</span>
                    <span class="stat-value">${gapCount}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `;


            this._currentCompanyData = { emps, model, dayLogs, empMap, isDashboard: true, };

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE", "OTHER"];
            const categoryLabels = { 
                "ON-ROLL": "ON-ROLL", 
                "CC": "COMPANY CONTRACT (CC)", 
                "CONTRACTOR": "CONTRACTOR", 
                "OUTSOURCE": "OUTSOURCE",
                "OTHER": "UNASSIGNED"
            };
            const compColorCls = ["info", "success", "warning", "accent", "danger"];

            const mergeCat = (rawCat) => {
                return rawCat || "OTHER";
            };

            const companiesByCategory = {};
            emps.forEach((e) => {
                const cat = mergeCat(e.companyCategory);
                if (!companiesByCategory[cat]) {
                    companiesByCategory[cat] = {};
                }
                if (!companiesByCategory[cat][e.company]) {
                    companiesByCategory[cat][e.company] = 0;
                }
                companiesByCategory[cat][e.company]++;
            });

            const catCardsHtml = categoryOrder.map((cat, i) => {
                const companiesInCat = companiesByCategory[cat] || {};
                const companyNames = Object.keys(companiesInCat);

                const totalCount = companyNames.reduce((sum, c) => sum + companiesInCat[c], 0);

                if (totalCount === 0) {
                    return "";
                }

                const catLabel = categoryLabels[cat] || cat;

                const topLabel = `
                <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#475569;margin-bottom:8px;">
                    ${catLabel}
                </div>
            `;

                return `
                <div class="stat-card ${compColorCls[i % compColorCls.length]} stat-card-clickable" data-company-category="${cat}" onclick="AppController.view._showCompanyCategoryDrilldown('${cat}')" style="position:relative;">
                    <button class="stat-card-download-btn" title="Download ${this._escapeAttr(catLabel)} Excel" onclick="event.stopPropagation(); AppController.view._downloadCategoryExcel('${cat}')">
                        <i class="ph ph-download-simple"></i>
                    </button>

                    ${topLabel}

                    <div class="stat-icon">
                        <i class="ph ph-buildings"></i>
                    </div>

                    <div class="stat-content">
                        ${
                            companyNames.length === 1
                            ? `
                                <span class="stat-label">${this._escapeAttr(companyNames[0])}</span>
                                <span class="stat-value">${totalCount}</span>
                            `
                            : `
                                <span class="stat-label">Total Headcount</span>
                                <span class="stat-value">${totalCount}</span>
                                <span class="stat-card-sub">(${companyNames.length} Companies)</span>
                            `
                        }
                    </div>
                </div>
            `;
            }).join("");

            const visibleCompanyCardCount = categoryOrder.filter((cat) => {
            const companiesInCat = companiesByCategory[cat] || {};
                return Object.values(companiesInCat).reduce((sum, count) => sum + count, 0) > 0;
            }).length;

            const companyColumnCount = Math.max(1, visibleCompanyCardCount);
            const companySectionsHtml = `
            <div class="summary-grid" style="grid-template-columns: repeat(${companyColumnCount}, minmax(0,1fr));">
                ${catCardsHtml}
            </div>
        `;

            // --- Gender ---
            this._currentGenderSummaryData = { emps, model, dayLogs, empMap, isDashboard: true, };
            const genderCounts = { Male: 0, Female: 0 };
            emps.forEach((e) => {
                if (genderCounts[e.gender] !== undefined) {
                    genderCounts[e.gender]++;
                }
            });

            const genderCards = ["Male", "Female"].map((g, i) => this._dashCardHtml({
                cls: i === 0 ? "info" : "accent",
                attrs: `data-gender="${g}"`,
                onclick: `AppController.view._showGenderSummaryDrilldown('${g}')`,
                download: this._dashDownloadBtn(`Download ${g} Employees Excel`, `AppController.view._downloadGenderExcel('${g}')`),
                iconHtml: `<i class="ph ph-gender-${g.toLowerCase()}"></i>`,
                label: g,
                value: genderCounts[g],
                chipsLabel: g,
                emps: emps.filter((e) => e.gender === g),
            })).join("");

            const staffTotal = this._currentStaffSummaryData.emps.length;
            const workerTotal = this._currentWorkerSummaryData.emps.length;
            const contractTotal = this._currentContractSummaryData.emps.length;
            const consultantTotal = this._currentConsultantSummaryData.emps.length;
            // const unassignedTotal = this._currentUnassignedSummaryData.emps.length;

            // --- Staff / Workmen ---
            const swCards = [
                { type: "Staff", cls: "info", icon: "ph-identification-badge", data: this._currentStaffSummaryData },
                { type: "Workmen", cls: "warning", icon: "ph-hard-hat", data: this._currentWorkerSummaryData },
                { type: "Contract", cls: "accent", icon: "ph-handshake", data: this._currentContractSummaryData },
                { type: "Consultant", cls: "info", icon: "ph-briefcase-metal", data: this._currentConsultantSummaryData },
            ].map((w) => this._dashCardHtml({
                cls: w.cls,
                attrs: `data-workforce="${w.type}"`,
                onclick: `AppController.view._showWorkforceSelected('${w.type}')`,
                download: this._dashDownloadBtn(`Download ${w.type} Employees Excel`, `AppController.view._downloadWorkforceExcel('${w.type}')`),
                iconHtml: `<i class="ph ${w.icon}"></i>`,
                label: w.type,
                value: w.data.emps.length,
                chipsLabel: w.type,
                emps: w.data.emps,
            })).join("");

            // --- Age cards ---
            this._currentAgeData = { emps, model, dayLogs, empMap, isDashboard: true, };
            const ageGroups = ["Under 18", "Under 25", "25–34", "35–44", "45–54", "55–59", "60+"];
            const ageGroupIcons = {
                "Under 18": "child_care",
                "Under 25": "school",
                "25–34": "person",
                "35–44": "badge",
                "45–54": "supervisor_account",
                "55–59": "workspace_premium",
                "60+": "elderly",
            };
            const ageGroupCls = {
                "Under 18": "info",
                "Under 25": "info",
                "25–34": "success",
                "35–44": "warning",
                "45–54": "accent",
                "55–59": "danger",
                "60+": "accent",
            };
            const ageCounts = {};
            ageGroups.forEach((g) => (ageCounts[g] = 0));
            emps.forEach((e) => {
                const g = model.getAgeGroup(e.dob);
                if (ageCounts[g] !== undefined) {
                    ageCounts[g]++;
                }
            });

            const ageCards = ageGroups.filter((g) => ageCounts[g] > 0).map((g) => this._dashCardHtml({
                cls: ageGroupCls[g],
                attrs: `data-age-group="${this._escapeAttr(g)}"`,
                onclick: `AppController.view._showAgeGroupDrilldown('${this._escapeAttr(g)}')`,
                download: this._dashDownloadBtn(`Download ${g} Employees Excel`, `AppController.view._downloadAgeGroupExcel('${this._escapeAttr(g)}')`),
                iconHtml: `<span class="material-symbols-outlined">${ageGroupIcons[g]}</span>`,
                label: g,
                value: ageCounts[g],
                chipsLabel: "Age " + g,
                emps: emps.filter((e) => model.getAgeGroup(e.dob) === g),
            })).join("");

            // --- Department cards ---
            this._currentDashboardDeptData = { emps, model, dayLogs, empMap, isDashboard: true, };
            const dashDepts = [...new Set(emps.map((e) => e.dept))];
            const dashDeptCounts = {};
            dashDepts.forEach((d) => (dashDeptCounts[d] = 0));
            emps.forEach((e) => {
                if (dashDeptCounts[e.dept] !== undefined) {
                    dashDeptCounts[e.dept]++;
                }
            });
            const dashDeptColorCls = ["info", "success", "warning", "accent", "danger"];
            const dashDeptCards = dashDepts.filter((d) => dashDeptCounts[d] > 0).map((d, i) => this._dashCardHtml({
                cls: dashDeptColorCls[i % dashDeptColorCls.length],
                attrs: `data-dashboard-dept="${this._escapeAttr(d)}"`,
                onclick: `AppController.view._showDashboardDeptDrilldown('${this._escapeAttr(d)}')`,
                download: this._dashDownloadBtn(`Download ${d} Excel`, `AppController.view._downloadDeptExcel('${this._escapeAttr(d)}')`),
                iconHtml: '<i class="ph ph-briefcase"></i>',
                label: d,
                value: dashDeptCounts[d],
                chipsLabel: "Dept " + d,
                emps: emps.filter((e) => e.dept === d),
            })).join("");

            return `
            <div class="dashboard-card-groups" style="margin-bottom:28px;">
                ${sectionLabel("Overview")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                    ${headcountCard}
                </div>

                <div id="dashboard-headcount-drilldown" style="margin-top:8px;"></div>
                <div id="dashboard-location-drilldown" style="margin-top:8px;"></div>

                ${sectionLabel("By Companies")}
                ${companySectionsHtml}
                <div id="dashboard-company-category-drilldown" style="margin-top:8px;"></div>
                <div id="dashboard-company-location-drilldown" style="margin-top:8px;"></div>

                ${sectionLabel("Gender & Workforce Type")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                    ${genderCards}
                    ${swCards}
                </div>
                <div id="dashboard-gender-location-drilldown" style="margin-top:8px;"></div>
                <div id="dashboard-workforce-location-drilldown" style="margin-top:8px;"></div>

                ${sectionLabel("By Age Group")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                    ${ageCards}
                </div>
                <div id="dashboard-age-location-drilldown" style="margin-top:8px;"></div>

                ${sectionLabel("By Department")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                    ${dashDeptCards}
                </div>
                <div id="dashboard-dept-drilldown" style="margin-top:8px;"></div>
                <div id="dashboard-dept-location-drilldown" style="margin-top:8px;"></div>

                ${dashFamiliesWithCount.length ? `
                    ${sectionLabel("By Designation Family")}
                    <div class="summary-grid summary-grid-category" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                        ${familyCardsHtml}
                    </div>
                    <div id="dashboard-family-location-drilldown" style="margin-top:8px;"></div>
                ` : ""}
            </div>
        `;
        },

        _bindDashboardHighlights() {
            const root = this.app.querySelector(".dashboard-card-groups");
            const owners = new Map();
            let selected = null;
            const sync = () => {
                const active = new Set();
                for (const [content, card] of owners) {
                    if (!content.isConnected || !card.isConnected) owners.delete(content);
                    else active.add(card);
                }
                root.querySelectorAll(".stat-card.active").forEach(card => {
                    if (!active.has(card)) card.classList.remove("active");
                });
                active.forEach(card => card.classList.add("active"));
            };
            // Capture the source before the existing click handlers reset active classes.
            root.addEventListener("click", event => {
                selected = event.target.closest(".stat-card-clickable");
            }, true);
            root.addEventListener("click", sync);
            this._trackDashboardContent = content => {
                if (selected && content) owners.set(content, selected);
                sync();
            };
            this._syncDashboardHighlights = sync;
        },

        _showWorkforceSelected(type) {
            document.querySelectorAll(".stat-card-clickable").forEach(c => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-workforce="${type}"]`);
            if (card) {
                card.classList.add('active');
            }
            this._closeStatCardDrilldown();
            this._closeGenderLocationCards();      
            this._closeAgeGroupLocationCards();    
            this._closeCompanyLocationCards();     

            const dataMap = {
                Staff: this._currentStaffSummaryData,
                Workmen: this._currentWorkerSummaryData,
                Contract: this._currentContractSummaryData,
                Consultant: this._currentConsultantSummaryData,
            };
            const data = dataMap[type];
            if (!data) {
                return;
            }

            const scope = AppController.model.getLocationScope();
            if (!scope || scope.count <= 1) {
                this._closeWorkforceLocationCards();
                const items = data.emps.map(emp => ({ log: null, emp, date: null }));
                const keyMap = { Staff: 'staffList', Workmen: 'workerList', Contract: 'contractList', Consultant: 'consultantList' };
                this._renderStatCardDrilldown(keyMap[type] || 'workforceList', items, 1);
                return;
            }
            this._showWorkforceLocationCards(type);
        },


        _showUnassignedDrilldown() {
            document.querySelectorAll(".stat-card-clickable").forEach(c => c.classList.remove("active"));
            const card = this.app.querySelector('[data-workforce="Unassigned"]');
            if (card) {
                card.classList.add("active");
            }
            this._closeStatCardDrilldown();

            const data = this._currentUnassignedSummaryData;
            if (!data) {
                return;
            }

            const items = data.emps.map(emp => ({ log: null, emp, date: null }));
            this._renderStatCardDrilldown("unassignedList", items, 1);
        },


        _showWorkforceLocationCards(type) {
            const dataMap = {
                Staff: this._currentStaffSummaryData,
                Workmen: this._currentWorkerSummaryData,
                Contract: this._currentContractSummaryData,
                Consultant: this._currentConsultantSummaryData,
            };
    
            const data = dataMap[type];
            if (!data) {
                return;
            }
    
            const { emps } = data;

            const locations = AppController.model.sortLocations([...new Set(emps.map(e => e.location || 'Unassigned'))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const counts = {};
            locations.forEach(l => counts[l] = 0);
            emps.forEach(e => counts[e.location || 'Unassigned']++);

            this._currentWorkforceLocationData = { type, emps };

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable"
                data-workforce-location="${this._escapeAttr(loc)}"
                onclick="AppController.view._showWorkforceLocationDrilldown('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("dashboard-workforce-location-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${type.toUpperCase()} — BY LOCATION
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },

        _showWorkforceLocationDrilldown(location) {
            document.querySelectorAll('[data-workforce-location]').forEach(c => c.classList.remove('active'));
            const card = this.app.querySelector(`[data-workforce-location="${location}"]`);
            if (card) {
                card.classList.add('active');
            }

            const data = this._currentWorkforceLocationData;
            if (!data) {
                return;
            }
            const keyMap = { Staff: 'staffList', Workmen: 'workerList', Contract: 'contractList', Consultant: 'consultantList' };
            const items = data.emps.filter(e => (e.location || 'Unassigned') === location).map(emp => ({ log: null, emp, date: null }));
            const fullItems = data.emps.map(emp => ({ log: null, emp, date: null }));

            this._renderStatCardDrilldown((keyMap[data.type] || 'workforceList') + '_' + location, items, 1,  "stat-card-drilldown", "AppController.view._closeStatCardDrilldown()", fullItems, data.type + "_all_locations");
        },

        _closeWorkforceLocationCards() {
            const panel = document.getElementById("dashboard-workforce-location-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll("[data-workforce-location]").forEach(c => c.classList.remove("active"));
        },



        _groupDashboardDesignations(employees, parents) {
            // Resolve labels globally but count only the employees in this drilldown.
            const groups = new Map();
            for (const emp of employees) {
                const name = emp.designation || "Staff";
                const id = Number(emp.designationId) || "name:" + name;
                let root = id;
                let label = name;
                const seen = new Set();
                while (parents[root] && !seen.has(root)) {
                    seen.add(root);
                    label = parents[root].name;
                    root = parents[root].id;
                }
                const order = Number(emp.designationSortOrder) || 0;
                if (!groups.has(root)) {
                    groups.set(root, { name: label, order, count: 0, members: new Map(), grouped: false });
                }
                const group = groups.get(root);
                group.count++;
                group.order = Math.min(group.order, order);
                if (root !== id) group.grouped = true;
                if (!group.members.has(id)) group.members.set(id, { name, order, employees: [] });
                group.members.get(id).employees.push(emp);
            }
            const compare = (a, b) => a.order - b.order || a.name.localeCompare(b.name);
            return [...groups.values()].sort(compare).map(group => ({
                ...group, members: [...group.members.values()].sort(compare)
            }));
        },

        _dashboardEmployeeContext(key) {
            const [type, ...parts] = key.split("_");
            const workforce = {
                staffList: "Staff", workerList: "Workmen", contractList: "Contract",
                consultantList: "Consultant", unassignedList: "Unassigned", workforceList: "Workforce"
            };
            const location = name => "Location: " + name;
            if (workforce[type]) {
                return ["Gender & Workforce Type", workforce[type], ...(parts.length ? [location(parts.join("_"))] : [])];
            }
            switch (type) {
                case "totalHeadcount": return ["Overview", "Available"];
                case "availableLocation": return ["Overview", "Available", location(parts.join("_"))];
                case "company": return ["Companies", parts.join("_")];
                case "categoryCompany": return ["Companies", parts[0], location(parts[1]), parts.slice(2).join("_")];
                case "companyLocation": return ["Companies", parts.slice(0, -1).join("_"), location(parts.at(-1))];
                case "ageGroup": return ["Age Group", parts.join("_")];
                case "ageLocation": return ["Age Group", parts[0], location(parts.slice(1).join("_"))];
                case "genderSummary": return ["Gender & Workforce Type", parts.join("_")];
                case "genderLocation": return ["Gender & Workforce Type", parts[0], location(parts.slice(1).join("_"))];
                default: return ["Employees", ...key.split("_")];
            }
        },

        _openDashboardEmployeePopup(context) {
            const dialog = document.createElement("dialog");
            dialog.id = "dashboard-designation-popup";
            dialog.setAttribute("aria-labelledby", "designation-popup-context");
            dialog.innerHTML = `
                <div id="designation-popup-context"></div>
                <div id="designation-popup-table"></div>
            `;
            dialog.firstElementChild.textContent = ["Dashboard", ...context].join("  \u203a  ");
            dialog.addEventListener("close", () => {
                dialog.remove();
                this.app.querySelectorAll(".dashboard-card-groups .stat-category-item.active")
                    .forEach(item => item.classList.remove("active"));
                this._syncDashboardHighlights();
            }, { once: true });
            dialog.addEventListener("click", event => {
                if (event.target !== dialog) return;
                const rect = dialog.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
            });
            this.app.appendChild(dialog);
            this._trackDashboardContent(dialog);
            dialog.showModal();
        },

        _openDashboardDesignationPopup(context, group, member) {
            const path = [...context];
            if (group.grouped && group.name !== member.name) path.push("Parent: " + group.name);
            path.push(member.name);
            const items = member.employees.map(emp => ({ emp, log: null, date: null }));
            this._renderStatCardDrilldown("dashboardDesig_" + member.name, items, 1,
                undefined, undefined, null, null, path);
        },

        _closeDashboardEmployeePopup() {
            document.getElementById("dashboard-designation-popup")?.close();
        },

        _addDashboardCardClose(panel) {
            const root = panel.closest(".dashboard-card-groups");
            if (!root || !panel.firstElementChild || panel.querySelector(":scope > :first-child > .dashboard-card-close")) return;
            const heading = panel.firstElementChild;
            const close = document.createElement("button");
            close.type = "button";
            close.className = "dashboard-card-close";
            close.textContent = "\u00d7 Close";
            close.setAttribute("aria-label", "Close " + heading.textContent.trim());
            heading.style.display = "flex";
            heading.style.alignItems = "center";
            heading.appendChild(close);
            this._trackDashboardContent(close);
            close.onclick = () => {
                if (panel.id === "dashboard-dept-drilldown") this._closeDashboardDeptLocationCards();
                if (panel.id === "dashboard-location-drilldown" && panel.querySelector("[data-headcount-location]")) {
                    this._closeStatCardDrilldown();
                }
                panel.replaceChildren();
                panel.style.display = "none";
            };
        },

        async _renderDashboardDesignationCards(panel, title, employees, context, family = false) {
            panel.style.display = "block";
            panel.innerHTML = `
                <h4 style="margin:24px 0 12px;text-transform:uppercase;">${this._escapeAttr(title)}</h4>
                <div class="summary-grid">Loading designations...</div>
                <div class="dashboard-child-designations"></div>
            `;
            const grid = panel.querySelector(".summary-grid");
            this._addDashboardCardClose(panel);
            const childPanel = panel.querySelector(".dashboard-child-designations");
            let parents = {};
            try {
                parents = await AppController.model.fetchDashboardDesignationParents();
            } catch (error) {
                console.error("Dashboard designation grouping failed", error);
                grid.before("Parent mapping unavailable. Showing individual designations.");
            }
            if (!grid.isConnected) return;

            const colors = ["info", "success", "warning", "accent", "danger"];
            const addCard = (container, name, count, grouped, select) => {
                const card = document.createElement("div");
                card.className = "stat-card stat-card-clickable " + colors[container.childElementCount % colors.length];
                card.setAttribute(family ? "data-family-designation" : "data-dashboard-desig", name);
                card.innerHTML = `
                    <div class="stat-icon"><i class="ph ph-identification-badge"></i></div>
                    <div class="stat-content">
                        <span class="stat-label">${this._escapeAttr(name)}</span>
                        <span class="stat-value">${count}</span>
                        <span class="stat-card-hint">${grouped ? "View designations" : "View employees"}</span>
                    </div>
                `;
                card.onclick = () => {
                    if (grouped) this._closeStatCardDrilldown();
                    container.querySelectorAll(".active").forEach(el => el.classList.remove("active"));
                    card.classList.add("active");
                    select();
                };
                container.appendChild(card);
            };
            grid.textContent = employees.length ? "" : "No designations found.";
            for (const group of this._groupDashboardDesignations(employees, parents)) {
                const showEmployees = member => this._openDashboardDesignationPopup(context, group, member);
                addCard(grid, group.name, group.count, group.grouped, () => {
                    childPanel.replaceChildren();
                    if (!group.grouped) return showEmployees(group.members[0]);
                    childPanel.style.display = "block";
                    childPanel.innerHTML = '<h4 style="margin:16px 0 12px"></h4><div class="summary-grid"></div>';
                    childPanel.firstElementChild.textContent = group.name + " - Designations";
                    this._addDashboardCardClose(childPanel);
                    const children = childPanel.lastElementChild;
                    for (const member of group.members) {
                        addCard(children, member.name, member.employees.length, false, () => showEmployees(member));
                    }
                    childPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
                });
            }
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },

        _showDashboardDeptDesigCards(dept, deptEmpsScoped, empMap, location) {
            const panel = document.getElementById("dashboard-dept-location-drilldown");
            const title = "By " + dept + (location ? " - " + location : "") + " designations";
            const context = ["Department: " + dept, "Location: " + (location || deptEmpsScoped[0]?.location || "Unassigned")];
            if (panel) this._renderDashboardDesignationCards(panel, title, deptEmpsScoped, context);
        },

        _showDashboardDeptDrilldown(dept) {
            document.querySelectorAll(".stat-card-clickable[data-dashboard-dept]").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-dashboard-dept="${dept}"]`);
            if (card) {
                card.classList.add("active");
            }

            this._closeStatCardDrilldown();
            this._closeDashboardDeptLocationCards(); 

            const data = this._currentDashboardDeptData;
            if (!data) {
                return;
            }
            const { emps, empMap } = data;
            const deptEmps = emps.filter((e) => e.dept === dept);

            const scope = AppController.model.getLocationScope();
            if (!scope || scope.count <= 1) {
                this._showDashboardDeptDesigCards(dept, deptEmps, empMap, null);
                return;
            }

            this._showDashboardDeptLocationCards(dept, deptEmps, empMap);
        },


        _showDashboardDeptLocationCards(dept, deptEmps, empMap) {
            const locations = AppController.model.sortLocations([...new Set(deptEmps.map(e => e.location || 'Unassigned'))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const counts = {};
            locations.forEach(l => counts[l] = 0);
            deptEmps.forEach(e => counts[e.location || 'Unassigned']++);

            this._currentDashboardDeptLocationData = { dept, deptEmps, empMap };

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable"
                data-dept-location="${this._escapeAttr(loc)}"
                onclick="AppController.view._showDashboardDeptLocationSelected('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("dashboard-dept-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${dept.toUpperCase()} — BY LOCATION
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showDashboardDeptLocationSelected(location) {
            document.querySelectorAll("[data-dept-location]").forEach(c => c.classList.remove("active"));
            const card = this.app.querySelector(`[data-dept-location="${location}"]`);
            if (card) {
                card.classList.add("active");
            }
            this._closeStatCardDrilldown();

            const data = this._currentDashboardDeptLocationData;
            if (!data) {
                return;
            }
            const { dept, deptEmps, empMap } = data;

            const locEmps = deptEmps.filter(e => (e.location || 'Unassigned') === location);
            this._showDashboardDeptDesigCards(dept, locEmps, empMap, location);
        },


        _closeDashboardDeptLocationCards() {
            const panel = document.getElementById("dashboard-dept-location-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll("[data-dashboard-desig]").forEach(c => c.classList.remove("active"));
        },


        _showDashboardFamilyDrilldown(familyId) {
            document.querySelectorAll(".stat-card-clickable[data-dashboard-family-id]").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-dashboard-family-id="${familyId}"]`);
            if (card) {
                card.classList.add("active");
            }

            this._closeStatCardDrilldown();
            this._closeFamilyLocationCards();
            this._closeGenderLocationCards();
            this._closeWorkforceLocationCards();
            this._closeAgeGroupLocationCards();
            this._closeCompanyLocationCards();
            this._closeDashboardDeptLocationCards();

            const data = this._currentDashboardFamilyData;
            if (!data) {
                return;
            }
            const { emps, famMap } = data;

            const famEmps = emps.filter((e) => {
                const famInfo = famMap[e.designationId];
                return famInfo && famInfo.familyId === familyId;
            });

            const scope = AppController.model.getLocationScope();
            if (!scope || scope.count <= 1) {
                this._showFamilyDesignationCards(familyId, famEmps[0]?.location || "Unassigned", famEmps);
                return;
            }

            this._showFamilyLocationCards(familyId, famEmps);
        },


        _showFamilyLocationCards(familyId, famEmps) {
            const locations = AppController.model.sortLocations([...new Set(famEmps.map(e => e.location || 'Unassigned'))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const counts = {};
            locations.forEach(l => counts[l] = 0);
            famEmps.forEach(e => counts[e.location || 'Unassigned']++);

            this._currentFamilyLocationData = { familyId, famEmps };

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-family-location="${this._escapeAttr(loc)}" onclick="AppController.view._showFamilyLocationDrilldown('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("dashboard-family-location-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                BY LOCATION
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showFamilyLocationDrilldown(location) {
            this._closeStatCardDrilldown();
            document.querySelectorAll('[data-family-location]').forEach(c => c.classList.remove('active'));
            const card = this.app.querySelector(`[data-family-location="${location}"]`);
            if (card) {
                card.classList.add('active');
            }

            const data = this._currentFamilyLocationData;
            if (!data) {
                return;
            }


            const locationEmps = data.famEmps.filter((emp) => (emp.location || "Unassigned") === location);
            this._showFamilyDesignationCards(data.familyId, location, locationEmps);
        },

        _showFamilyDesignationCards(familyId, location, locationEmps) {
            const panel = document.getElementById("dashboard-family-location-drilldown");
            if (!panel) {
                return;
            }

            panel.style.display = "block";
            let designationPanel = document.getElementById(
                "dashboard-family-designation-drilldown"
            );

            if (!designationPanel) {
                designationPanel = document.createElement("div");
                designationPanel.id = "dashboard-family-designation-drilldown";
                panel.appendChild(designationPanel);
            }

            const family = this._currentDashboardFamilyData.families.find(f => f.id === familyId);
            const context = ["Family: " + (family?.name || familyId), "Location: " + location];
            this._renderDashboardDesignationCards(designationPanel, location + " - By designation", locationEmps, context, true);
        },

        _closeFamilyLocationCards() {
            const panel = document.getElementById("dashboard-family-location-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll("[data-family-location]").forEach(c => c.classList.remove("active"));
        },


        downloadFullAvailableExcel() {
            const exportData = this._fullAvailableItems.map(({ log, emp, date }) => ({
                ...this._commonCols(emp),
                TeamName: emp?.teamName,
                shiftGroupName: emp?.shiftGroupName,
                Shift: emp?.shift,
                ShiftStart: emp?.shiftStart || "",
                ShiftEnd: emp?.shiftEnd || "",
            }));

            this.exportExcel(exportData, "available-all-locations");
        },


        _downloadCategoryExcel(category) {
            const data = this._currentCompanyData;
            if (!data) {
                return;
            }
            const { emps } = data;

            const mergeCat = (rawCat) => rawCat || "OTHER";
            const catEmps = emps.filter((e) => mergeCat(e.companyCategory) === category);

            if (!catEmps.length) {
                return;
            }

            const categoryLabelsForExport = {
                "ON-ROLL": "ON-ROLL",
                "CC": "COMPANY-CONTRACT",
                "CONTRACTOR": "CONTRACTOR",
                "OUTSOURCE": "OUTSOURCE",
                "OTHER": "UNASSIGNED",
            };

            const exportData = catEmps.map((emp) => ({
                ...this._commonCols(emp),
                TeamName: emp.teamName,
                ShiftGroup: emp.shiftGroupName,
                Shift: emp.shift,
                ShiftStart: emp.shiftStart || "",
                ShiftEnd: emp.shiftEnd || "",
            }));

            const filename = (categoryLabelsForExport[category] || category) + "-all-locations";
            this.exportExcel(exportData, filename);
        },


        _downloadDeptExcel(dept) {
            const data = this._currentDashboardDeptData;
            if (!data) {
                return;
            }
            const { emps } = data;

            const deptEmps = emps.filter((e) => e.dept === dept);
            if (!deptEmps.length) {
                return;
            }

            const exportData = deptEmps.map((emp) => ({
                ...this._commonCols(emp),
                TeamName: emp.teamName,
                shiftGroupName: emp.shiftGroupName,
                Shift: emp.shift,
                ShiftStart: emp.shiftStart || "",
                ShiftEnd: emp.shiftEnd || "",
            }));

            this.exportExcel(exportData, dept + "-all-locations");
        },


        _downloadGenderExcel(gender) {
            const data = this._currentGenderSummaryData;
            if (!data) {
                return;
            }
            const { emps } = data;

            const genderEmps = emps.filter((e) => e.gender === gender);
            if (!genderEmps.length) {
                return;
            }

            const exportData = genderEmps.map((emp) => ({
                ...this._commonCols(emp),
                TeamName: emp.teamName,
                ShiftGroup: emp.shiftGroupName,
                Shift: emp.shift,
                ShiftStart: emp.shiftStart || "",
                ShiftEnd: emp.shiftEnd || "",
            }));

            this.exportExcel(exportData, gender + "-all-locations");
        },


        _downloadWorkforceExcel(type) {
            const dataMap = {
                Staff: this._currentStaffSummaryData,
                Workmen: this._currentWorkerSummaryData,
                Contract: this._currentContractSummaryData,
                Consultant: this._currentConsultantSummaryData,
            };
            const data = dataMap[type];
            if (!data) {
                return;
            }
            const { emps } = data;
            if (!emps.length) {
                return;
            }

            const exportData = emps.map((emp) => ({
                ...this._commonCols(emp),
                TeamName: emp.teamName,
                ShiftGroup: emp.shiftGroupName,
                Shift: emp.shift,
                ShiftStart: emp.shiftStart || "",
                ShiftEnd: emp.shiftEnd || "",
            }));

            this.exportExcel(exportData, type + "-all-locations");
        },


        _downloadAgeGroupExcel(group) {
            const data = this._currentAgeData;
            if (!data) {
                return;
            }
            const { emps, model } = data;

            const groupEmps = emps.filter((e) => model.getAgeGroup(e.dob) === group);
            if (!groupEmps.length) {
                return;
            }

            const exportData = groupEmps.map((emp) => ({
                ...this._commonCols(emp),
                TeamName: emp.teamName,
                ShiftGroup: emp.shiftGroupName,
            }));

            const safeName = group.replace(/[^\w]+/g, "_");
            this.exportExcel(exportData, safeName + "-all-locations");
        },


        _downloadFamilyExcel(familyId) {
            const data = this._currentDashboardFamilyData;
            if (!data) {
                return;
            }
            const { emps, famMap, families } = data;

            const famEmps = emps.filter((e) => {
                const famInfo = famMap[e.designationId];
                return famInfo && famInfo.familyId === familyId;
            });
            if (!famEmps.length) {
                return;
            }

            const fam = families.find((f) => f.id === familyId);
            const famName = fam ? fam.name.replace(/[^\w]+/g, "_") : "family-" + familyId;

            const exportData = famEmps.map((emp) => ({
                ...this._commonCols(emp),
                TeamName: emp.teamName,
                ShiftGroup: emp.shiftGroupName,
                Shift: emp.shift,
            }));

            this.exportExcel(exportData, famName + "-all-locations");
        },

    
        _renderFeature(counts) {
            return {
                html: `
                <h2 class="section-title"><i class="ph-fill ph-chart-bar"></i> Employee Entry/Exit Overview</h2>
                <div class="summary-cards" style="margin-bottom:24px; display:flex; gap:16px;">
                    <div class="stat-card info" style="flex:1">
                        <div class="stat-icon"><i class="ph ph-sign-in"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">Total In Punches</span>
                            <span class="stat-value">${counts.in || 0}</span>
                        </div>
                    </div>
                    <div class="stat-card accent" style="flex:1">
                        <div class="stat-icon"><i class="ph ph-sign-out"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">Total Out Punches</span>
                            <span class="stat-value">${counts.out || 0}</span>
                        </div>
                    </div>
                </div>
                <div class="charts-grid">
                    ${this._chartCard("ch-feat-io", '<i class="ph-fill ph-chart-pie-slice"></i>', "sky", "In vs Out Distribution")}
                </div>
            `,

                // ← This was missing entirely
                renderCharts: () => {
                    Charts.donut("ch-feat-io", ["In Punches", "Out Punches"], [counts.in || 0, counts.out || 0], "In vs Out");
                },
            };
        },

        _dashCategoryOrder() {
            return ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE"];
        },

        _dashChipsHtml(label, emps) {
            this._dashChipSources = this._dashChipSources || {};
            this._dashChipSeq = (this._dashChipSeq || 0) + 1;
            const id = "c" + this._dashChipSeq;
            const safeLabel = String(label || "").replace(/[^\w\- ]+/g, "").trim();
            this._dashChipSources[id] = { title: label, label: safeLabel, emps: emps || [] };
            const order = this._dashCategoryOrder();
            const counts = {};
            order.forEach((c) => (counts[c] = 0));
            (emps || []).forEach((e) => {
                const c = this._normalizeJoinExitCategory(e.companyCategory);
                if (c) {
                    counts[c]++;
                }
            });

            return `
            <div class="stat-card-category-wrap stat-category-row" style="display:flex; flex-wrap:nowrap; justify-content:space-between; gap:4px; width:100%; box-sizing:border-box;">
                ${order.map((cat) => `
                    <div class="stat-category-item" title="View ${cat} only" onclick="event.stopPropagation(); AppController.view._showDashChipTable('${id}', '${cat}', this)" style="flex:1 1 0; min-width:0; max-width:25%; text-align:center; overflow:hidden; padding:2px 3px; box-sizing:border-box; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                        <span class="cat-label" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:9px; letter-spacing:-0.02em; max-width:100%; display:block; line-height:1.1;">${cat}</span>
                        <span class="cat-value" style="white-space:nowrap; font-size:10px; line-height:1.1; display:block;">${counts[cat]}</span>
                    </div>
                `).join("")}
            </div>
        `;
        },

        _showDashChipTable(id, cat, el) {
            const src = (this._dashChipSources || {})[id];
            if (!src) {
                return;
            }
            document.querySelectorAll(".stat-category-item.active").forEach((c) => c.classList.remove("active"));
            if (el) {
                el.classList.add("active");
            }
            const items = src.emps.filter((e) => this._normalizeJoinExitCategory(e.companyCategory) === cat).map((emp) => ({ log: null, emp, date: null }));
            const grid = el?.closest(".summary-grid");
            const section = grid?.previousElementSibling?.textContent.trim();
            const path = [section, src.title, cat].filter(Boolean);
            this._renderStatCardDrilldown(`dashCat_${src.label}_${cat}`, items, 1, undefined, undefined, null, null, path);
        },

        _dashDownloadBtn(title, call) {
            return `
            <button class="stat-card-download-btn" title="${this._escapeAttr(title)}" onclick="event.stopPropagation(); ${call}">
                <i class="ph ph-download-simple"></i>
            </button>
        `;
        },

        // one dashboard card with the chip row
        _dashCardHtml({ cls, attrs = "", onclick, download = "", iconHtml, label, value, sub = "", chipsLabel, emps }) {
            return `
            <div class="stat-card ${cls} stat-card-clickable" ${attrs} onclick="${onclick}" style="position:relative;">
                ${download}
                <div class="stat-card-top">
                    <div class="stat-card-top-left">
                        <div class="stat-icon">${iconHtml}</div>
                        <div class="stat-content">
                            <span class="stat-label">${label}</span>
                            <span class="stat-value">${value}</span>
                            ${sub}
                        </div>
                    </div>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
                ${this._dashChipsHtml(chipsLabel, emps)}
            </div>
        `;
        },

        // location cards (used under Available / Gender / Workforce / Age / Dept / Family)
        _dashLocationCardsHtml(emps, attrName, handlerName) {
            const locations = AppController.model.sortLocations([...new Set(emps.map((e) => e.location || "Unassigned"))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            return locations.map((loc, i) => {
                const locEmps = emps.filter((e) => (e.location || "Unassigned") === loc);
                return this._dashCardHtml({
                    cls: colorCls[i % colorCls.length],
                    attrs: `${attrName}="${this._escapeAttr(loc)}"`,
                    onclick: `AppController.view.${handlerName}('${this._escapeAttr(loc)}')`,
                    iconHtml: '<i class="ph ph-map-pin"></i>',
                    label: this._escapeAttr(loc),
                    value: locEmps.length,
                    chipsLabel: loc,
                    emps: locEmps,
                });
            }).join("");
        },

        // designation cards (used under Dept and Family)
        _dashDesignationCardsHtml(emps, attrName, handlerName) {
            const map = new Map();
            emps.forEach((e) => {
                const name = e.designation || "Staff";
                const order = Number(e.designationSortOrder) || 0;
                if (!map.has(name)) {
                    map.set(name, { name, order });
                } else if (order < map.get(name).order) {
                    map.get(name).order = order;
                }
            });
            const list = [...map.values()].sort((a, b) => a.order !== b.order ? a.order - b.order : a.name.localeCompare(b.name));
            const colorCls = ["info", "success", "warning", "accent", "danger"];

            return list.map((d, i) => {
                const dEmps = emps.filter((e) => (e.designation || "Staff") === d.name);
                return this._dashCardHtml({
                    cls: colorCls[i % colorCls.length],
                    attrs: `${attrName}="${this._escapeAttr(d.name)}"`,
                    onclick: `AppController.view.${handlerName}('${this._escapeAttr(d.name)}')`,
                    iconHtml: '<i class="ph ph-identification-badge"></i>',
                    label: this._escapeAttr(d.name),
                    value: dEmps.length,
                    chipsLabel: d.name,
                    emps: dEmps,
                });
            }).join("");
        },


        _showHeadcountBreakdownDrilldown(type) {
            const card = this.app.querySelector(`[data-headcount="${type}"]`);
            const wasActive = card && card.classList.contains("active");

            document.querySelectorAll("[data-headcount]").forEach((c) => c.classList.remove("active"));
            this._closeAvailableLocationCards();
            this._closeStatCardDrilldown();

            if (wasActive) {
                return;
            }

            if (card) {
                card.classList.add("active");
            }

            const scope = AppController.model.getLocationScope();

            if (!scope || scope.count <= 1) {
                this._showHeadcountDeptTable(type, null);
                return;
            }

            this._showHeadcountLocationCards(type);
        },


        _showHeadcountLocationCards(type) {
            const byLocation = AppController.model.getRequiredHeadcountByLocation();
            const panel = document.getElementById("dashboard-location-drilldown");
            if (!panel) {
                return;
            }

            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const cardsHtml = byLocation.map((loc, i) => {
                const rawValue = type === "required" ? loc.required : loc.gap;
                const numericValue = Number(rawValue);
                const val = Number.isFinite(numericValue) ? numericValue : 0;
                const rawLocationName = loc.locationName;
                const locationName = rawLocationName == null || String(rawLocationName).trim() === "" ? "undefined" : String(rawLocationName).trim();

                // Number of machines at this location (0 when not set)
                let locationMachines = 0;
                if (loc.machines) {
                    locationMachines = loc.machines;
                }
                // Machine count line is hidden for users 16 and 37
                let machinesLine = "";
                if (this._shouldShowMachineCount()) {
                    machinesLine = `<span class="stat-card-sub" style="color:#334155;font-weight:600;">(${locationMachines} m/c's)</span>`;
                }

                return `
                <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable"
                    data-headcount-location="${loc.locationId}"
                    onclick="AppController.view._showHeadcountDeptTable('${type}', ${loc.locationId})">
                    <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                    <div class="stat-content">
                        <span class="stat-label">${this._escapeAttr(locationName)}</span>
                        <span class="stat-value">${val}</span>
                        ${machinesLine}
                        <span class="stat-card-hint">↓ click to view</span>
                    </div>
                </div>
            `;
            }).join("");

            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                BY LOCATION ${type === "required" ? "REQUIRED" : "GAP"}
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },

        _showHeadcountDeptTable(type, locationId) {
            document.querySelectorAll("[data-headcount-location]").forEach((c) => c.classList.remove("active"));
            if (locationId !== null) {
                const card = this.app.querySelector(`[data-headcount-location="${locationId}"]`);
                if (card) {
                    card.classList.add("active");
                }
            }

            let byDept, locationName, designationsRaw = [];
            const byLocation = AppController.model.getRequiredHeadcountByLocation() || [];

            if (locationId === null) {
                byDept = (AppController.model.state.dashboardData?.requiredHeadcountByDept) || {};
                locationName = null;
                byLocation.forEach((loc) => {
                    (loc.designations || []).forEach((d) => designationsRaw.push({ ...d, locationId: loc.locationId }));
                });
            } else {
                const loc = byLocation.find((l) => l.locationId === locationId);
                byDept = loc ? loc.departments : {};
                locationName = loc ? loc.locationName : "";
                designationsRaw = (loc?.designations || []).map((d) => ({ ...d, locationId }));
            }

            this._hcContext = { type, locationId, byDept, designationsRaw, locationName };

            const depts = Object.keys(byDept).sort((a, b) => {
                const sortOrderA = Number(byDept[a]?.sortOrder) || 0;
                const sortOrderB = Number(byDept[b]?.sortOrder) || 0;
                const hasSortOrderA = sortOrderA !== 0;
                const hasSortOrderB = sortOrderB !== 0;

                if (hasSortOrderA !== hasSortOrderB) {
                    return hasSortOrderA ? -1 : 1;
                }
                if (hasSortOrderA && sortOrderA !== sortOrderB) {
                    return sortOrderA - sortOrderB;
                }
                return a < b ? -1 : a > b ? 1 : 0;
            });
            let totalRequired = 0, totalAvailable = 0, totalGap = 0;

            const rows = depts.map((d, idx) => {
                const info = byDept[d];
                const required = Number(info.required || 0);
                const available = Number(info.available || 0);
                let gapDisplay = 0, gapColor = "#6b7280";

                if (required > available) {
                    gapDisplay = required - available;
                    gapColor = "#10b981";
                } else if (available > required) {
                    gapDisplay = `+${available - required}`;
                    gapColor = "#ef4444";
                }

                totalRequired += required;
                totalAvailable += available;
                totalGap += (typeof gapDisplay === "number" ? gapDisplay : Math.abs(available - required));

                const rowId = `hc-dept-${idx}`;
            
                return `
                <tr class="hc-dept-row" data-row-id="${rowId}" style="cursor:pointer;" onclick="AppController.view._toggleHcDeptRow('${rowId}', '${this._escapeAttr(d)}')">
                    <td style="text-align:left; padding-left: 16px;">
                        <span id="chevron-${rowId}" style="display:inline-block;width:18px;color:#64748b;font-size:11px; margin-right: 8px;">▶</span>
                        <b>${this._escapeAttr(d)}</b>
                    </td>
                    <td style="text-align:center;">${required}</td>
                    <td style="text-align:center;">${available}</td>
                    <td style="text-align:center; color:${gapColor};font-weight:700;">${gapDisplay}</td>
                    <td></td>
                </tr>
            `;
            }).join("");

            const panel = document.getElementById("stat-card-drilldown");
            if (!panel) {
                return;
            }

            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${type === "required" ? "REQUIRED" : "GAP"} — BY DEPARTMENT${locationName ? ` (${this._escapeAttr(locationName)})` : ""}
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div style="overflow-x:auto;">
                <table class="data-table" id="hc-main-table">
                    <thead>
                        <tr>
                            <th style="width:40%; text-align:left; padding-left: 16px;">Name</th>
                            <th style="text-align:center;">Required</th>
                            <th style="text-align:center;">Available</th>
                            <th style="text-align:center;">Gap</th>
                            <th style="text-align:center;">Action</th>
                        </tr>
                    </thead>
                    <tbody id="hc-main-tbody">
                        ${rows || `<tr><td colspan="5" style="text-align:center;padding:32px;color:#94a3b8;">No department data found</td></tr>`}
                        <tr style="background:#f8fafc;border-top:2px solid #cbd5e1;font-weight:700;">
                            <td style="text-align:left; padding-left: 16px;"><b>Total</b></td>
                            <td style="text-align:center;"><b>${totalRequired}</b></td>
                            <td style="text-align:center;"><b>${totalAvailable}</b></td>
                            <td style="text-align:center; color:${totalGap > 0 ? "#f43f5e" : "#10b981"};font-weight:700;"><b>${totalGap}</b></td>
                            <td></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;

            this._trackDashboardContent(panel.firstElementChild);
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },

        _toggleHcDeptRow(rowId, deptName) {
            const deptRow = this.app.querySelector(`tr[data-row-id="${rowId}"]`);
            const chevron = document.getElementById(`chevron-${rowId}`);
            if (!deptRow) {
                return;
            }

            // already open? → remove designation + employee rows
            const next = deptRow.nextElementSibling;
            if (next && next.classList.contains("hc-child-of-" + rowId)) {
                let el = next;
                while (el && el.classList.contains("hc-child-of-" + rowId)) {
                    const toRemove = el;
                    el = el.nextElementSibling;
                    toRemove.remove();
                }
                if (chevron) {
                    chevron.textContent = "▶";
                }
                return;
            }

            // close other open departments
            document.querySelectorAll("tr[data-row-id^='hc-dept-']").forEach((tr) => {
                const id = tr.getAttribute("data-row-id");
                if (id === rowId) {
                    return;
                }
                const ch = document.getElementById(`chevron-${id}`);
                if (ch && ch.textContent === "▼") {
                    this._toggleHcDeptRow(id, tr.querySelector("b")?.textContent || "");
                }
            });

            if (chevron) {
                chevron.textContent = "▼";
            }

            const ctx = this._hcContext || {};
            const locationId = ctx.locationId;
            let designations = [];

            if (locationId === null) {
                const map = {};
                (ctx.designationsRaw || []).forEach((d) => {
                    if (d.deptName !== deptName) {
                        return;
                    }
                    if (!map[d.designationName]) {
                        map[d.designationName] = {
                            designationName: d.designationName,
                            sortOrder: Number(d.sortOrder) || 0,
                            required: 0,
                            available: 0
                        };
                    } else {
                        const sortOrder = Number(d.sortOrder) || 0;
                        if (sortOrder && (!map[d.designationName].sortOrder || sortOrder < map[d.designationName].sortOrder)) {
                            map[d.designationName].sortOrder = sortOrder;
                        }
                    }
                    map[d.designationName].required += Number(d.required || 0);
                    map[d.designationName].available += Number(d.available || 0);
                });
                designations = Object.values(map);
            } else {
                designations = (ctx.designationsRaw || []).filter((d) => d.deptName === deptName);
            }

            designations = designations.filter((d) => Number(d.required || 0) > 0 || Number(d.available || 0) > 0);

            designations.sort((a, b) => {
                const sortOrderA = Number(a.sortOrder) || 0;
                const sortOrderB = Number(b.sortOrder) || 0;
                const hasSortOrderA = sortOrderA !== 0;
                const hasSortOrderB = sortOrderB !== 0;

                if (hasSortOrderA !== hasSortOrderB) {
                    return hasSortOrderA ? -1 : 1;
                }
                if (hasSortOrderA && sortOrderA !== sortOrderB) {
                    return sortOrderA - sortOrderB;
                }
                return a.designationName < b.designationName ? -1 : a.designationName > b.designationName ? 1 : 0;
            });

            if (!designations.length) {
                const emptyRow = document.createElement("tr");
                emptyRow.className = `hc-child-of-${rowId}`;
                emptyRow.innerHTML = `<td colspan="5" style="padding:10px 16px 10px 36px;color:#94a3b8;font-size:13px;">No designations found</td>`;
                deptRow.after(emptyRow);
                return;
            }

            // insert designation rows after dept row (reverse so order stays correct)
            for (let i = designations.length - 1; i >= 0; i--) {
                const d = designations[i];
                const required = Number(d.required || 0);
                const available = Number(d.available || 0);
                let gapDisplay = 0, gapColor = "#6b7280";
                if (required > available) {
                    gapDisplay = required - available;
                    gapColor = "#10b981";
                } else if (available > required) {
                    gapDisplay = `+${available - required}`;
                    gapColor = "#ef4444";
                }

                const desigRowId = `${rowId}-desig-${i}`;
                const tr = document.createElement("tr");
                tr.className = `hc-desig-row hc-child-of-${rowId}`;
                tr.setAttribute("data-row-id", desigRowId);
                tr.style.background = "#f8fafc";
                tr.innerHTML = `
                <td style="text-align:left; padding-left: 42px; font-weight: 500;">
                    ${this._escapeAttr(d.designationName)}
                </td>
                <td style="text-align:center;">${required}</td>
                <td style="text-align:center;">${available}</td>
                <td style="text-align:center; color:${gapColor};font-weight:700;">${gapDisplay}</td>
                <td style="text-align:center;">
                    <button class="eye-btn" onclick="AppController.view._openHcEmployeePopup('${this._escapeAttr(deptName)}', '${this._escapeAttr(d.designationName)}', ${required}, ${available}, '${this._escapeAttr(ctx.locationName || "")}')">
                        <i class="ph ph-eye"></i>
                    </button>
                </td>
            `;
                deptRow.after(tr);
            }
        },

        _openHcEmployeePopup(deptName, designationName, required, available, locationName, currentPage = 1) {
            const ctx = this._hcContext || {};
            const locationId = ctx.locationId;

            // Filter employees
            const emps = (AppController.model.state.dashboardData?.employees || []).filter((e) => {
                if ((e.dept || "") !== deptName) {
                    return false;
                }
                if ((e.designation || "Staff") !== designationName) {
                    return false;
                }
                if (locationId !== null) {
                    const locId = e.locationId != null ? Number(e.locationId) : null;
                    if (locId === Number(locationId)) {
                        return true;
                    }
                    const byLocation = AppController.model.getRequiredHeadcountByLocation() || [];
                    const loc = byLocation.find((l) => l.locationId === locationId);
                    return loc ? (e.location || "") === loc.locationName : false;
                }
                return true;
            });

            // Pagination Logic (5 records per page)
            const pageSize = 5;
            const totalPages = Math.max(1, Math.ceil(emps.length / pageSize));
            const page = Math.min(currentPage, totalPages);
            const startIndex = (page - 1) * pageSize;
            const pageEmps = emps.slice(startIndex, startIndex + pageSize);

            // Build Rows
            const rows = pageEmps.map((e, i) => {
                let statusColor = "#10b981", statusBg = "#d1fae5";
                if (e.status === "Inactive" || e.status === "Resigned") { 
                    statusColor = "#ef4444"; 
                    statusBg = "#fee2e2"; 
                } else if (e.status === "On Leave") { 
                    statusColor = "#f59e0b"; 
                    statusBg = "#fef3c7"; 
                }

                return `
                <tr>
                    <td>${startIndex + i + 1}</td>
                    <td><b>${this._escapeAttr(e.code || "-")}</b></td>
                    <td>${this._escapeAttr(e.name || "-")}</td>
                    <td>${this._escapeAttr(e.company || "-")}</td>
                    <td>${this._escapeAttr(e.location || "-")}</td>
                    <td>${this._escapeAttr(e.teamName || "-")}</td>
                    <td><span style="padding:4px 8px; border-radius:6px; font-size:12px; font-weight:600; background:${statusBg}; color:${statusColor};">${this._escapeAttr(e.status || "Working")}</span></td>
                </tr>
            `;
            }).join("");

            const pageButton = (target, text, label, active = false) => `
                <button type="button" class="btn-page${active ? " btn-page-active" : ""}"
                    data-hc-page="${target}" aria-label="${label}"
                    ${active ? 'aria-current="page"' : ""}
                    ${target < 1 || target > totalPages ? "disabled" : ""}>${text}</button>
            `;
            const renderPages = (pager, count) => {
                const firstPage = Math.max(1, Math.min(page - Math.floor(count / 2), totalPages - count + 1));
                let pageButtons = pageButton(page - 1, "&lt;", "Previous page");
                for (let i = firstPage; i < firstPage + count; i++) {
                    pageButtons += pageButton(i, i, "Page " + i, i === page);
                }
                pageButtons += pageButton(page + 1, "&gt;&gt;", "Next page");
                pager.innerHTML = pageButtons;
            };

            // Create overlay
            let overlay = document.getElementById("hc-popup-overlay");
            if (!overlay) {
                overlay = document.createElement("div");
                overlay.id = "hc-popup-overlay";
                this.app.querySelector(".main-content").appendChild(overlay);
            }
            const menuRight = this.app.querySelector(".sidebar").getBoundingClientRect().right;
            overlay.style.cssText = "position:fixed;top:0;bottom:0;right:0;width:auto;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center;";
            overlay.style.setProperty("left", menuRight + "px", "important");

            // Popup HTML
            overlay.innerHTML = `
            <div style="background:#fff; border-radius:12px; width:900px; max-width:95%; min-width:0; box-sizing:border-box; padding:clamp(10px,2vw,24px); overflow:auto; box-shadow:0 10px 25px rgba(0,0,0,0.2); display:flex; flex-direction:column; max-height:90vh;">
                
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                    <h3 style="margin:0; font-size:18px; font-weight:700;">Employees - ${this._escapeAttr(deptName)} (${this._escapeAttr(designationName)})</h3>
                    <button onclick="document.getElementById('hc-popup-overlay').style.display='none'" style="background:none; border:none; font-size:24px; cursor:pointer; color:#64748b;">&times;</button>
                </div>

                <div style="font-size:13px; color:#475569; margin-bottom:16px; display:flex; flex-wrap:wrap; gap:8px 24px;">
                    <span>Department: <b>${this._escapeAttr(deptName)}</b></span>
                    <span>Designation: <b>${this._escapeAttr(designationName)}</b></span>
                    ${locationName ? `<span>Location: <b>${this._escapeAttr(locationName)}</b></span>` : ""}
                </div>

                <div style="overflow-y:auto; flex:1; border:1px solid #e2e8f0; border-radius:8px;">
                    <table class="data-table" style="margin:0; width:100%;">
                        <thead>
                            <tr style="background:#f8fafc;">
                                <th>#</th>
                                <th>Employee Code</th>
                                <th>Employee Name</th>
                                <th>Company</th>
                                <th>Location</th>
                                <th>Team</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows || `<tr><td colspan="7" style="text-align:center;padding:24px;color:#94a3b8;">No employees found</td></tr>`}
                        </tbody>
                    </table>
                </div>

                <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:space-between; align-items:center; margin-top:16px;">
                    <div style="font-size:13px; color:#64748b;">
                        Showing ${emps.length > 0 ? startIndex + 1 : 0} to ${Math.min(startIndex + pageSize, emps.length)} of ${emps.length} employees
                    </div>
                    <div data-hc-pager style="display:flex; flex:1 0 106px; min-width:0; justify-content:flex-end; gap:5px;"></div>
                </div>

            </div>
        `;
        
            overlay.onclick = event => {
                const button = event.target.closest("[data-hc-page]");
                if (button && !button.disabled) {
                    this._openHcEmployeePopup(deptName, designationName, required, available, locationName, Number(button.dataset.hcPage));
                }
            };
            overlay.style.display = "flex";
            this._hcPagerObserver?.disconnect();
            this._hcMenuObserver?.disconnect();
            const menu = this.app.querySelector(".sidebar");
            this._hcMenuObserver = new ResizeObserver(() => {
                overlay.style.setProperty("left", menu.getBoundingClientRect().right + "px", "important");
            });
            this._hcMenuObserver.observe(menu);
            if (totalPages > 1) {
                const pager = overlay.querySelector("[data-hc-pager]");
                renderPages(pager, 1);
                const buttonWidth = pager.firstElementChild.offsetWidth;
                const gap = parseFloat(getComputedStyle(pager).columnGap);
                let visible = 1;
                const fitPages = () => {
                    if (!pager.clientWidth) return;
                    // Reserve two slots for the previous and next buttons.
                    const slots = Math.floor((pager.clientWidth + gap) / (buttonWidth + gap));
                    const count = Math.max(1, Math.min(totalPages, slots - 2));
                    if (visible === count) return;
                    visible = count;
                    renderPages(pager, count);
                };
                fitPages();
                this._hcPagerObserver = new ResizeObserver(fitPages);
                this._hcPagerObserver.observe(pager);
            }
        },

        _toggleHcDesigRow(desigRowId, deptName, designationName) {
            const desigRow = this.app.querySelector(`tr[data-row-id="${desigRowId}"]`);
            const chevron = document.getElementById(`chevron-${desigRowId}`);
            if (!desigRow) {
                return;
            }

            // already open? → remove employee rows
            const next = desigRow.nextElementSibling;
            if (next && next.classList.contains("hc-emp-of-" + desigRowId)) {
                let el = next;
                while (el && el.classList.contains("hc-emp-of-" + desigRowId)) {
                    const toRemove = el;
                    el = el.nextElementSibling;
                    toRemove.remove();
                }
                if (chevron) {
                    chevron.textContent = "▶";
                }
                return;
            }

            if (chevron) {
                chevron.textContent = "▼";
            }

            const ctx = this._hcContext || {};
            const locationId = ctx.locationId;

            const emps = (AppController.model.state.dashboardData?.employees || []).filter((e) => {
                if ((e.dept || "") !== deptName) {
                    return false;
                }
                if ((e.designation || "Staff") !== designationName) {
                    return false;
                }
                if (locationId !== null) {
                    const locId = e.locationId != null ? Number(e.locationId) : null;
                    if (locId === Number(locationId)) {
                        return true;
                    }
                    const byLocation = AppController.model.getRequiredHeadcountByLocation() || [];
                    const loc = byLocation.find((l) => l.locationId === locationId);
                    return loc ? (e.location || "") === loc.locationName : false;
                }
                return true;
            });

            if (!emps.length) {
                const emptyRow = document.createElement("tr");
                emptyRow.className = `hc-emp-of-${desigRowId}`;
                emptyRow.innerHTML = `<td colspan="4" style="padding:8px 16px 8px 56px;color:#94a3b8;font-size:13px;">No employees found</td>`;
                desigRow.after(emptyRow);
                return;
            }

            // header + employee rows (reverse insert)
            const headerTr = document.createElement("tr");
            headerTr.className = `hc-emp-of-${desigRowId}`;
            headerTr.style.background = "#e2e8f0";
            headerTr.innerHTML = `
            <td colspan="4" style="padding:6px 16px 6px 56px;font-size:11px;font-weight:600;color:#475569;letter-spacing:0.04em;">
                CODE &nbsp;&nbsp; NAME &nbsp;&nbsp; COMPANY &nbsp;&nbsp; LOCATION &nbsp;&nbsp; TEAM
                <span style="float:right;font-weight:500;">${emps.length} employee(s)</span>
            </td>
        `;

            const empTrs = emps.map((e) => {
                const tr = document.createElement("tr");
                tr.className = `hc-emp-of-${desigRowId}`;
                tr.style.background = "#fff";
                tr.innerHTML = `
                <td colspan="4" style="padding:6px 16px 6px 56px;font-size:13px;">
                    <span style="display:inline-block;min-width:90px;color:#334155;">${this._escapeAttr(e.code || "")}</span>
                    <span style="display:inline-block;min-width:160px;font-weight:500;">${this._escapeAttr(e.name || "")}</span>
                    <span style="display:inline-block;min-width:120px;color:#64748b;">${this._escapeAttr(e.company || "")}</span>
                    <span style="display:inline-block;min-width:80px;color:#64748b;">${this._escapeAttr(e.location || "")}</span>
                    <span style="display:inline-block;color:#64748b;">${this._escapeAttr(e.teamName || "")}</span>
                </td>
            `;
                return tr;
            });

            // insert header then employees after desig row
            let insertAfter = desigRow;
            insertAfter.after(headerTr);
            insertAfter = headerTr;
            empTrs.forEach((tr) => {
                insertAfter.after(tr);
                insertAfter = tr;
            });
        },

        _handleAvailableCardClick() {
            const card = this.app.querySelector('[data-headcount="available"]');
            const wasActive = card && card.classList.contains('active');

            document.querySelectorAll('.stat-card-clickable').forEach(c => c.classList.remove('active'));
            this._closeStatCardDrilldown();
            this._closeAvailableLocationCards();

            if (wasActive) {
                return;
            }
            if (card) {
                card.classList.add('active');
            }

            const scope = AppController.model.getLocationScope();

            if (!scope || scope.count <= 1) {
                const items = (AppController.model.state.dashboardData?.employees || []).map(emp => ({ log: null, emp, date: null }));
                this._fullAvailableItems = items;
                this._renderStatCardDrilldown('totalHeadcount', items, 1);
                return;
            }

            this._fullAvailableItems = (AppController.model.state.dashboardData?.employees || []).map(emp => ({ log: null, emp, date: null }));
            this._showAvailableLocationCards();
        },

        _showAvailableLocationCards() {
            const emps = AppController.model.state.dashboardData?.employees || [];
            const locations = AppController.model.sortLocations([...new Set(emps.map(e => e.location || 'Unassigned'))]);
            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const counts = {};
            locations.forEach(l => counts[l] = 0);
            emps.forEach(e => counts[e.location || 'Unassigned']++);

            const cardsHtml = locations.map((loc, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-available-location="${this._escapeAttr(loc)}" onclick="AppController.view._showAvailableLocationEmployees('${this._escapeAttr(loc)}')">
                <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(loc)}</span>
                    <span class="stat-value">${counts[loc]}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join('');

            const panel = document.getElementById('dashboard-location-drilldown');
            if (!panel) {
                return;
            }

            panel.style.display = 'block';
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                BY LOCATION AVAILABLE
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            this._addDashboardCardClose(panel);
            panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },

        _showAvailableLocationEmployees(location) {
            document.querySelectorAll('[data-available-location]').forEach(c => c.classList.remove('active'));
            const card = this.app.querySelector(`[data-available-location="${location}"]`);
            if (card) {
                card.classList.add('active');
            }

            const emps = (AppController.model.state.dashboardData?.employees || []).filter(e => (e.location || 'Unassigned') === location);
            const items = emps.map(emp => ({ log: null, emp, date: null }));

            this._renderStatCardDrilldown('availableLocation_' + location, items, 1);
        },

        _closeAvailableLocationCards() {
            const panel = document.getElementById('dashboard-location-drilldown');
            if (panel) {
                panel.style.display = 'none';
                panel.innerHTML = '';
            }
            document.querySelectorAll('[data-available-location]').forEach(c => c.classList.remove('active'));
        }
    });
})();
