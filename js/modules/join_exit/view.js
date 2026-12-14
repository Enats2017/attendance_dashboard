/**
 * Resigned / New Joined (resigned + newjoined tabs) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Resigned / New Joined (resigned + newjoined tabs) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderResignedSummaryCards(emps, stats, model, logs, empMap) {
            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE"];

            const mergeCat = (rawCat) => {
                if (!rawCat) {
                    return null;
                }
                const category = String(rawCat).toUpperCase().trim();

                if (category === "ON-ROLL" || category === "ONROLL") {
                    return "ON-ROLL";
                }
                if (category === "CC" || category === "COMPANY CONTRACT" || category === "COMPANY CONTRACT (CC)") {
                    return "CC";
                }
                if (category === "CONTRACTOR") {
                    return "CONTRACTOR";
                }
                if (category === "OUTSOURCE") {
                    return "OUTSOURCE";
                }

                return null;
            };

            const getCategoryCounts = (employees) => {
                const counts = {
                    "ON-ROLL": 0,
                    CC: 0,
                    CONTRACTOR: 0,
                    OUTSOURCE: 0,
                };

                employees.forEach((emp) => {
                    const category = mergeCat(emp.companyCategory);
                    if (category) {
                        counts[category]++;
                    }
                });

                return counts;
            };

            const downloadButton = (scope, value, title = "Download this card's employees") => `
            <button class="stat-card-download-btn" title="${this._escapeAttr(title)}" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('resigned', '${scope}', '${this._escapeAttr(value)}')">
                <i class="ph ph-download-simple"></i>
            </button>
        `;

            const resignedItems = model.getResignedEmployees ? model.getResignedEmployees() : [];
            const resEmps = resignedItems.map((item) => item.emp).filter(Boolean);

            const resignedCatCounts = {
                "ON-ROLL": 0,
                CC: 0,
                CONTRACTOR: 0,
                OUTSOURCE: 0,
            };

            resignedItems.forEach(({ emp }) => {
                const mappedEmp = empMap[emp?.id] || emp;
                const category = mergeCat(mappedEmp?.companyCategory);
                if (category && resignedCatCounts[category] !== undefined) {
                    resignedCatCounts[category]++;
                }
            });

            this._currentSummaryModel = model;
            this._currentSummaryEmpMap = empMap;
            this._currentSummaryDayLogs = dayLogs;
            this._currentResignedBreakdown = {
                emps: resEmps,
                category: null,
                location: null,
                company: null,
            };

            const topRow = `
            <div class="summary-grid summary-grid-category">
                <div class="stat-card danger stat-card-clickable" data-card-key="resigned" style="position:relative;">
                    <button class="stat-card-download-btn" title="Download all resigned employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitExcel('resigned')">
                        <i class="ph ph-download-simple"></i>
                    </button>

                    <div class="stat-card-top" style="display:flex; flex-direction:column; align-items:center;">
                        <div class="stat-card-top-left" style="display:flex; flex-direction:column; align-items:center; width:100%;">
                            <div class="stat-icon"><i class="ph ph-user-minus"></i></div>
                            <div class="stat-content" style="display:flex; flex-direction:column; align-items:center;">
                                <span class="stat-label">Resigned</span>
                                <span class="stat-value">${stats.resigned || 0}</span>
                            </div>
                        </div>
                        <span class="stat-card-hint" style="margin-top:6px;">↓ click to view</span>
                    </div>

                    <div class="stat-category-row">
                        ${categoryOrder.map((category) => `
                            <div class="stat-category-item" data-card-key="resigned" data-category="${this._escapeAttr(category)}" title="View ${this._escapeAttr(category)} only">
                                <span class="cat-label">${category}</span>
                                <span class="cat-value">${resignedCatCounts[category] || 0}</span>
                            </div>
                        `).join("")}
                    </div>
                </div>
            </div>
        `;

            const sectionLabel = (text) => `
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#9ca3af;margin:20px 0 10px;display:flex;align-items:center;gap:8px;">
                ${text}
                <span style="flex:1;height:1px;background:#e5e7eb;display:block;"></span>
            </div>
        `;

            if (!resEmps.length) {
                return `
                ${topRow}
                ${sectionLabel("Resigned Breakdown")}
                <p style="padding:16px;color:#94a3b8;">No resigned employees in selected date range.</p>
            `;
            }

            // Company category cards
            const companyCategoryLabels = {
                "ON-ROLL": "ON-ROLL",
                CC: "CC",
                CONTRACTOR: "CONTRACTOR",
                OUTSOURCE: "OUTSOURCE",
            };
            const companyCategoryColors = ["info", "success", "warning", "accent"];
            const companiesByCategory = {
                "ON-ROLL": [],
                CC: [],
                CONTRACTOR: [],
                OUTSOURCE: [],
            };

            resEmps.forEach((emp) => {
                const category = mergeCat(emp.companyCategory);
                if (category && companiesByCategory[category]) {
                    companiesByCategory[category].push(emp);
                }
            });

            const companyCards = categoryOrder.map((category, index) => {
                const categoryEmployees = companiesByCategory[category] || [];
                const companies = [...new Set(categoryEmployees.map((emp) => emp.company))];

                return `
                <div class="stat-card ${companyCategoryColors[index % companyCategoryColors.length]} stat-card-clickable" data-res-company-category="${this._escapeAttr(category)}" onclick="AppController.view._showResignedBreakdownDrilldown('company-category', '${this._escapeAttr(category)}')"
                    style="position:relative;">
                    ${downloadButton("company-category", category)}

                    <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#475569;margin-bottom:8px;">
                        ${companyCategoryLabels[category]}
                    </div>
                    <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                    <div class="stat-content">
                        ${
                            companies.length === 1
                                ? `
                                    <span class="stat-label">${this._escapeAttr(companies[0])}</span>
                                    <span class="stat-value">${categoryEmployees.length}</span>
                                `
                                : `
                                    <span class="stat-label">Total Headcount</span>
                                    <span class="stat-value">${categoryEmployees.length}</span>
                                    <span class="stat-card-sub">(${companies.length} Companies)</span>
                                `
                        }
                        <span class="stat-card-hint">↓ click to view</span>
                    </div>
                </div>
            `;
            }).join("");

            // Gender cards
            const genderCounts = { Male: 0, Female: 0 };
            const genderCategoryCounts = {
                Male: getCategoryCounts([]),
                Female: getCategoryCounts([]),
            };

            resEmps.forEach((emp) => {
                if (genderCounts[emp.gender] === undefined) {
                    return;
                }

                genderCounts[emp.gender]++;
                const category = mergeCat(emp.companyCategory);
                if (category) {
                    genderCategoryCounts[emp.gender][category]++;
                }
            });

            const genderCards = ["Male", "Female"].map((gender) => {
                const isMale = gender === "Male";
                const color = isMale ? "info" : "accent";
                const icon = isMale ? "ph-gender-male" : "ph-gender-female";

                return `
                <div class="stat-card ${color} stat-card-clickable" data-res-gender="${gender}" onclick="AppController.view._showResignedBreakdownDrilldown('gender', '${gender}')" style="position:relative;">
                    ${downloadButton("gender", gender)}

                    <div class="stat-card-top">
                        <div class="stat-card-top-left">
                            <div class="stat-icon"><i class="ph ${icon}"></i></div>
                            <div class="stat-content">
                                <span class="stat-label">${gender}</span>
                                <span class="stat-value">${genderCounts[gender]}</span>
                            </div>
                        </div>
                        <span class="stat-card-hint">↓ click to view</span>
                    </div>

                    <div class="stat-category-row">
                        ${categoryOrder.map((category) => `
                            <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showResignedBreakdownDrilldown('gender', '${gender}', '${this._escapeAttr(category)}')">
                                <span class="cat-label">${category}</span>
                                <span class="cat-value">${genderCategoryCounts[gender][category] || 0}</span>
                            </div>
                        `).join("")}
                    </div>
                </div>
            `;
            }).join("");

            // Staff and Workmen cards
            const staffEmps = resEmps.filter((emp) => [58].includes(emp.categoryId));
            const workerEmps = resEmps.filter((emp) => [51, 59, 60].includes(emp.categoryId));
            const workforceCards = [
                {
                    label: "Staff",
                    value: "Staff",
                    employees: staffEmps,
                    icon: "ph-identification-badge",
                    color: "info",
                },
                {
                    label: "Workmen",
                    value: "Workmen",
                    employees: workerEmps,
                    icon: "ph-hard-hat",
                    color: "warning",
                },
            ].map((group) => {
                const categoryCounts = getCategoryCounts(group.employees);

                return `
                <div class="stat-card ${group.color} stat-card-clickable" data-res-workforce="${group.value}" onclick="AppController.view._showResignedBreakdownDrilldown('workforce', '${group.value}')"
                    style="position:relative;">
                    ${downloadButton("workforce", group.value)}

                    <div class="stat-card-top">
                        <div class="stat-card-top-left">
                            <div class="stat-icon"><i class="ph ${group.icon}"></i></div>
                            <div class="stat-content">
                                <span class="stat-label">${group.label}</span>
                                <span class="stat-value">${group.employees.length}</span>
                            </div>
                        </div>
                        <span class="stat-card-hint">↓ click to view</span>
                    </div>

                    <div class="stat-category-row">
                        ${categoryOrder.map((category) => `
                            <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showResignedBreakdownDrilldown('workforce', '${group.value}', '${this._escapeAttr(category)}')">
                                <span class="cat-label">${category}</span>
                                <span class="cat-value">${categoryCounts[category] || 0}</span>
                            </div>
                        `).join("")}
                    </div>
                </div>
            `;
            }).join("");

            // Age group cards
            const ageGroups = ["Under 18", "Under 25", "25–34", "35–44", "45–54", "55–59", "60+"];
            const ageGroupIcons = {
                "Under 18": "ph-baby",
                "Under 25": "ph-student",
                "25–34": "ph-person-simple",
                "35–44": "ph-user-circle",
                "45–54": "ph-user-circle-gear",
                "55–59": "ph-user-focus",
                "60+": "ph-person-simple-tai-chi",
            };
            const ageGroupColors = {
                "Under 18": "",
                "Under 25": "info",
                "25–34": "success",
                "35–44": "warning",
                "45–54": "accent",
                "55–59": "danger",
                "60+": "accent",
            };

            const ageCounts = {};
            const ageCategoryCounts = {};

            ageGroups.forEach((group) => {
                ageCounts[group] = 0;
                ageCategoryCounts[group] = getCategoryCounts([]);
            });

            resEmps.forEach((emp) => {
                const group = model.getAgeGroup(emp.dob);
                if (ageCounts[group] === undefined) {
                    return;
                }

                ageCounts[group]++;
                const category = mergeCat(emp.companyCategory);
                if (category) {
                    ageCategoryCounts[group][category]++;
                }
            });

            const ageCards = ageGroups.map((group) => `
            <div class="stat-card ${ageGroupColors[group]} stat-card-clickable" data-res-age="${this._escapeAttr(group)}" onclick="AppController.view._showResignedBreakdownDrilldown('age', '${this._escapeAttr(group)}')"
                style="position:relative;">
                ${downloadButton("age", group)}

                <div class="stat-card-top">
                    <div class="stat-card-top-left">
                        <div class="stat-icon"><i class="ph ${ageGroupIcons[group]}"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">${group}</span>
                            <span class="stat-value">${ageCounts[group]}</span>
                        </div>
                    </div>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>

                <div class="stat-category-row">
                    ${categoryOrder.map((category) => `
                        <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showResignedBreakdownDrilldown('age', '${this._escapeAttr(group)}', '${this._escapeAttr(category)}')">
                            <span class="cat-label">${category}</span>
                            <span class="cat-value">${ageCategoryCounts[group][category] || 0}</span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

            // Department cards
            this._currentResignedDeptData = { resEmps };

            const departments = [...new Set(resEmps.map((emp) => emp.dept))];
            const departmentColors = ["info", "success", "warning", "accent", "danger"];
            const departmentCounts = {};
            const departmentCategoryCounts = {};

            departments.forEach((department) => {
                departmentCounts[department] = 0;
                departmentCategoryCounts[department] = getCategoryCounts([]);
            });

            resEmps.forEach((emp) => {
                if (departmentCounts[emp.dept] === undefined) {
                    return;
                }

                departmentCounts[emp.dept]++;
                const category = mergeCat(emp.companyCategory);
                if (category) {
                    departmentCategoryCounts[emp.dept][category]++;
                }
            });

            const departmentCards = departments.map((department, index) => `
            <div class="stat-card ${departmentColors[index % departmentColors.length]} stat-card-clickable" data-resigned-dept="${this._escapeAttr(department)}" onclick="AppController.view._showResignedDeptDrilldown('${this._escapeAttr(department)}')"
                style="position:relative;">
                ${downloadButton("department", department)}

                <div class="stat-card-top">
                    <div class="stat-card-top-left">
                        <div class="stat-icon"><i class="ph ph-briefcase"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">${this._escapeAttr(department)}</span>
                            <span class="stat-value">${departmentCounts[department]}</span>
                        </div>
                    </div>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>

                <div class="stat-category-row">
                    ${categoryOrder.map((category) => `
                        <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showResignedDeptDrilldown('${this._escapeAttr(department)}', '${this._escapeAttr(category)}')">
                            <span class="cat-label">${category}</span>
                            <span class="cat-value">${departmentCategoryCounts[department][category] || 0}</span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

            return `
            ${topRow}

            <div style="margin-top:8px;">
                ${sectionLabel("Resigned — By Company Category")}
                <div class="summary-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
                    ${companyCards}
                </div>

                <div id="resigned-breakdown-drilldown" style="margin-top:8px;"></div>

                ${sectionLabel("Resigned — Gender & Workforce Type")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
                    ${genderCards}
                    ${workforceCards}
                </div>

                ${sectionLabel("Resigned — By Age Group")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
                    ${ageCards}
                </div>

                ${sectionLabel("Resigned — By Department")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
                    ${departmentCards}
                </div>

                <div id="resigned-desig-drilldown" style="margin-top:8px;"></div>
                <div id="resigned-final-drilldown" style="margin-top:8px;"></div>
            </div>
        `;
        },

        _renderNewJoinedSummaryCards(emps, stats, model, logs, empMap) {
            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE"];

            const normalizeCategory = (rawCategory) => {
                if (!rawCategory) {
                    return null;
                }
                const category = String(rawCategory).toUpperCase().trim();
                if (category === "ON-ROLL" || category === "ONROLL") {
                    return "ON-ROLL";
                }
                if (category === "CC" || category === "COMPANY CONTRACT" || category === "COMPANY CONTRACT (CC)") {
                    return "CC";
                }
                if (category === "CONTRACTOR") {
                    return "CONTRACTOR";
                }
                if (category === "OUTSOURCE") {
                    return "OUTSOURCE";
                }

                return null;
            };

            const getCategoryCounts = (employees) => {
                const counts = {
                    "ON-ROLL": 0,
                    CC: 0,
                    CONTRACTOR: 0,
                    OUTSOURCE: 0,
                };

                employees.forEach((emp) => {
                    const category = normalizeCategory(emp.companyCategory);
                    if (category) {
                        counts[category]++;
                    }
                });

                return counts;
            };

            const downloadButton = (scope, value, title = "Download this card's employees") => `
            <button class="stat-card-download-btn" title="${this._escapeAttr(title)}" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('newJoined', '${scope}', '${this._escapeAttr(value)}')">
                <i class="ph ph-download-simple"></i>
            </button>
        `;

            const newJoinedItems = model.getNewJoinedEmployees ? model.getNewJoinedEmployees() : [];
            const njEmps = newJoinedItems.map((item) => item.emp).filter(Boolean);

            const newJoinedCategoryCounts = getCategoryCounts(newJoinedItems.map((item) => empMap[item.emp?.id] || item.emp).filter(Boolean));

            this._currentSummaryModel = model;
            this._currentSummaryEmpMap = empMap;
            this._currentSummaryDayLogs = dayLogs;
            this._currentNewJoinedBreakdown = {
                emps: njEmps,
                category: null,
                location: null,
                company: null,
            };

            const topRow = `
            <div class="summary-grid summary-grid-category">
                <div class="stat-card success stat-card-clickable" data-card-key="newJoined" style="position:relative;">
                    <button class="stat-card-download-btn" title="Download all new joined employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitExcel('newJoined')">
                        <i class="ph ph-download-simple"></i>
                    </button>

                    <div class="stat-card-top" style="display:flex;flex-direction:column;align-items:center;">
                        <div class="stat-card-top-left" style="display:flex;align-items:center;justify-content:center;width:100%;">
                            <div class="stat-icon"><i class="ph ph-user-plus"></i></div>
                            <div class="stat-content">
                                <span class="stat-label">New Join</span>
                                <span class="stat-value">${stats.newJoined || 0}</span>
                            </div>
                        </div>
                        <span class="stat-card-hint" style="margin-top:6px;">↓ click to view</span>
                    </div>

                    <div class="stat-category-row">
                        ${categoryOrder.map((category) => `
                            <div class="stat-category-item" data-card-key="newJoined" data-category="${this._escapeAttr(category)}" title="View ${this._escapeAttr(category)} only">
                                <span class="cat-label">${category}</span>
                                <span class="cat-value">${newJoinedCategoryCounts[category] || 0}</span>
                            </div>
                        `).join("")}
                    </div>
                </div>
            </div>
        `;

            const sectionLabel = (text) => `
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#9ca3af;margin:20px 0 10px;display:flex;align-items:center;gap:8px;">
                ${text}
                <span style="flex:1;height:1px;background:#e5e7eb;display:block;"></span>
            </div>
        `;

            if (!njEmps.length) {
                return `
                ${topRow}
                ${sectionLabel("New Joined Breakdown")}
                <p style="padding:16px;color:#94a3b8;">No new joined employees in selected date range.</p>
            `;
            }

            // Company category cards
            const companyCategoryLabels = {
                "ON-ROLL": "ON-ROLL",
                CC: "CC",
                CONTRACTOR: "CONTRACTOR",
                OUTSOURCE: "OUTSOURCE",
            };
            const companyCategoryColors = ["info", "success", "warning", "accent"];
            const companiesByCategory = {
                "ON-ROLL": [],
                CC: [],
                CONTRACTOR: [],
                OUTSOURCE: [],
            };

            njEmps.forEach((emp) => {
                const category = normalizeCategory(emp.companyCategory);
                if (category && companiesByCategory[category]) {
                    companiesByCategory[category].push(emp);
                }
            });

            const companyCards = categoryOrder.map((category, index) => {
                const categoryEmployees = companiesByCategory[category] || [];
                const companies = [...new Set(categoryEmployees.map((emp) => emp.company))];

                return `
                <div class="stat-card ${companyCategoryColors[index % companyCategoryColors.length]} stat-card-clickable" data-nj-company-category="${this._escapeAttr(category)}" onclick="AppController.view._showNewJoinedBreakdownDrilldown('company-category', '${this._escapeAttr(category)}')" style="position:relative;">
                    ${downloadButton("company-category", category)}

                    <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#475569;margin-bottom:8px;">
                        ${companyCategoryLabels[category]}
                    </div>
                    
                    <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                    
                    <div class="stat-content">
                        ${
                            companies.length === 1
                                ? `
                                    <span class="stat-label">${this._escapeAttr(companies[0])}</span>
                                    <span class="stat-value">${categoryEmployees.length}</span>
                                `
                                : `
                                    <span class="stat-label">Total Headcount</span>
                                    <span class="stat-value">${categoryEmployees.length}</span>
                                    <span class="stat-card-sub">(${companies.length} Companies)</span>
                                `
                        }
                        <span class="stat-card-hint">↓ click to view</span>
                    </div>
                </div>
            `;
            }).join("");

            // Gender cards
            const genderCounts = { Male: 0, Female: 0 };
            const genderCategoryCounts = {
                Male: getCategoryCounts([]),
                Female: getCategoryCounts([]),
            };

            njEmps.forEach((emp) => {
                if (genderCounts[emp.gender] === undefined) {
                    return;
                }

                genderCounts[emp.gender]++;
                const category = normalizeCategory(emp.companyCategory);
                if (category) {
                    genderCategoryCounts[emp.gender][category]++;
                }
            });

            const genderCards = ["Male", "Female"].map((gender) => {
                const color = gender === "Male" ? "info" : "accent";
                const icon = gender === "Male" ? "ph-gender-male" : "ph-gender-female";

                return `
                <div class="stat-card ${color} stat-card-clickable" data-nj-gender="${gender}" onclick="AppController.view._showNewJoinedBreakdownDrilldown('gender', '${gender}')"
                    style="position:relative;">
                    ${downloadButton("gender", gender)}

                    <div class="stat-card-top">
                        <div class="stat-card-top-left">
                            <div class="stat-icon"><i class="ph ${icon}"></i></div>
                            <div class="stat-content">
                                <span class="stat-label">${gender}</span>
                                <span class="stat-value">${genderCounts[gender]}</span>
                            </div>
                        </div>
                        <span class="stat-card-hint">↓ click to view</span>
                    </div>

                    <div class="stat-category-row">
                        ${categoryOrder.map((category) => `
                            <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showNewJoinedBreakdownDrilldown('gender', '${gender}', '${this._escapeAttr(category)}')">
                                <span class="cat-label">${category}</span>
                                <span class="cat-value">${genderCategoryCounts[gender][category] || 0}</span>
                            </div>
                        `).join("")}
                    </div>
                </div>
            `;
            }).join("");

            // Staff and Workmen cards
            const staffTeamId = model.state.teamConfig?.staffTeamId ?? 7;
            const workerTeamId = model.state.teamConfig?.workerTeamId ?? 6;
            const staffEmployees = njEmps.filter((emp) => emp.team === staffTeamId);
            const workerEmployees = njEmps.filter((emp) => emp.team === workerTeamId);

            const workforceCards = [
                {
                    label: "Staff",
                    value: "Staff",
                    employees: staffEmployees,
                    icon: "ph-identification-badge",
                    color: "info",
                },
                {
                    label: "Workmen",
                    value: "Workmen",
                    employees: workerEmployees,
                    icon: "ph-hard-hat",
                    color: "warning",
                },
            ].map((group) => {
                const categoryCounts = getCategoryCounts(group.employees);

                return `
                <div class="stat-card ${group.color} stat-card-clickable" data-nj-workforce="${group.value}" onclick="AppController.view._showNewJoinedBreakdownDrilldown('workforce', '${group.value}')"
                    style="position:relative;">
                    ${downloadButton("workforce", group.value)}

                    <div class="stat-card-top">
                        <div class="stat-card-top-left">
                            <div class="stat-icon"><i class="ph ${group.icon}"></i></div>
                            <div class="stat-content">
                                <span class="stat-label">${group.label}</span>
                                <span class="stat-value">${group.employees.length}</span>
                            </div>
                        </div>
                        <span class="stat-card-hint">↓ click to view</span>
                    </div>

                    <div class="stat-category-row">
                        ${categoryOrder.map((category) => `
                            <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showNewJoinedBreakdownDrilldown('workforce', '${group.value}', '${this._escapeAttr(category)}')">
                                <span class="cat-label">${category}</span>
                                <span class="cat-value">${categoryCounts[category] || 0}</span>
                            </div>
                        `).join("")}
                    </div>
                </div>
            `;
            }).join("");

            // Age group cards
            const ageGroups = ["Under 18", "Under 25", "25–34", "35–44", "45–54", "55–59", "60+"];
            const ageGroupIcons = {
                "Under 18": "ph-baby",
                "Under 25": "ph-student",
                "25–34": "ph-person-simple",
                "35–44": "ph-user-circle",
                "45–54": "ph-user-circle-gear",
                "55–59": "ph-user-focus",
                "60+": "ph-person-simple-tai-chi",
            };
            const ageGroupColors = {
                "Under 18": "",
                "Under 25": "info",
                "25–34": "success",
                "35–44": "warning",
                "45–54": "accent",
                "55–59": "danger",
                "60+": "accent",
            };

            const ageCounts = {};
            const ageCategoryCounts = {};

            ageGroups.forEach((group) => {
                ageCounts[group] = 0;
                ageCategoryCounts[group] = getCategoryCounts([]);
            });

            njEmps.forEach((emp) => {
                const group = model.getAgeGroup(emp.dob);
                if (ageCounts[group] === undefined) {
                    return;
                }

                ageCounts[group]++;
                const category = normalizeCategory(emp.companyCategory);
                if (category) {
                    ageCategoryCounts[group][category]++;
                }
            });

            const ageCards = ageGroups.map((group) => `
            <div class="stat-card ${ageGroupColors[group]} stat-card-clickable" data-nj-age="${this._escapeAttr(group)}" onclick="AppController.view._showNewJoinedBreakdownDrilldown('age', '${this._escapeAttr(group)}')"
                style="position:relative;">
                ${downloadButton("age", group)}

                <div class="stat-card-top">
                    <div class="stat-card-top-left">
                        <div class="stat-icon"><i class="ph ${ageGroupIcons[group]}"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">${group}</span>
                            <span class="stat-value">${ageCounts[group]}</span>
                        </div>
                    </div>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>

                <div class="stat-category-row">
                    ${categoryOrder.map((category) => `
                        <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showNewJoinedBreakdownDrilldown('age', '${this._escapeAttr(group)}', '${this._escapeAttr(category)}')">
                            <span class="cat-label">${category}</span>
                            <span class="cat-value">${ageCategoryCounts[group][category] || 0}</span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

            // Department cards
            this._currentNewJoinedDeptData = { njEmps };

            const departments = [...new Set(njEmps.map((emp) => emp.dept))];
            const departmentColors = ["info", "success", "warning", "accent", "danger"];
            const departmentCounts = {};
            const departmentCategoryCounts = {};

            departments.forEach((department) => {
                departmentCounts[department] = 0;
                departmentCategoryCounts[department] = getCategoryCounts([]);
            });

            njEmps.forEach((emp) => {
                if (departmentCounts[emp.dept] === undefined) {
                    return;
                }

                departmentCounts[emp.dept]++;
                const category = normalizeCategory(emp.companyCategory);
                if (category) {
                    departmentCategoryCounts[emp.dept][category]++;
                }
            });

            const departmentCards = departments.map((department, index) => `
            <div class="stat-card ${departmentColors[index % departmentColors.length]} stat-card-clickable" data-newjoined-dept="${this._escapeAttr(department)}" onclick="AppController.view._showNewJoinedDeptDrilldown('${this._escapeAttr(department)}')"
                style="position:relative;">
                ${downloadButton("department", department)}

                <div class="stat-card-top">
                    <div class="stat-card-top-left">
                        <div class="stat-icon"><i class="ph ph-briefcase"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">${this._escapeAttr(department)}</span>
                            <span class="stat-value">${departmentCounts[department]}</span>
                        </div>
                    </div>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>

                <div class="stat-category-row">
                    ${categoryOrder.map((category) => `
                        <div class="stat-category-item" title="View ${this._escapeAttr(category)} only" onclick="event.stopPropagation(); AppController.view._showNewJoinedDeptDrilldown('${this._escapeAttr(department)}', '${this._escapeAttr(category)}')">
                            <span class="cat-label">${category}</span>
                            <span class="cat-value">${departmentCategoryCounts[department][category] || 0}</span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

            return `
            ${topRow}

            <div style="margin-top:8px;">
                ${sectionLabel("New Joined — By Company Category")}
                <div class="summary-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
                    ${companyCards}
                </div>

                <div id="newjoined-breakdown-drilldown" style="margin-top:8px;"></div>

                ${sectionLabel("New Joined — Gender & Workforce Type")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
                    ${genderCards}
                    ${workforceCards}
                </div>

                ${sectionLabel("New Joined — By Age Group")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr));">
                    ${ageCards}
                </div>

                ${sectionLabel("New Joined — By Department")}
                <div class="summary-grid summary-grid-category" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr));">
                    ${departmentCards}
                </div>

                <div id="newjoined-desig-drilldown" style="margin-top:8px;"></div>
                <div id="newjoined-final-drilldown" style="margin-top:8px;"></div>
                <div id="newjoined-company-employee-drilldown" style="margin-top:8px;"></div>
            </div>
        `;
        },

        _showNewJoinedBreakdownDrilldown(type, value, category = null) {
            const isNavStep = type === "location" || type === "company";
            this._resetJoinExitPanels(isNavStep ? "breakdown" : null);

            const attrMap = {
                company: "data-nj-company",
                "company-category": "data-nj-company-category",
                location: "data-nj-location",
                gender: "data-nj-gender",
                workforce: "data-nj-workforce",
                age: "data-nj-age",
            };
        
            const attr = attrMap[type];
            if (attr) {
                document.querySelectorAll(`[${attr}]`).forEach((c) => c.classList.remove("active"));
                const card = this.app.querySelector(`[${attr}="${this._escapeAttr(value)}"]`);
                if (card) {
                    card.classList.add("active");
                }
            }

            const data = this._currentNewJoinedBreakdown;
            if (!data || !Array.isArray(data.emps)) {
                return;
            }
            const { emps } = data;
            const normalizeCategory = (c) => this._normalizeJoinExitCategory(c);

            // ── CATEGORY → LOCATION CARDS ──
            if (type === "company-category") {
                const filtered = emps.filter((e) => normalizeCategory(e.companyCategory) === value);

                data.category = value;
                data.location = null;
                data.company = null;

                const locations = {};
                filtered.forEach((emp) => {
                    const location = emp.location || "Unassigned";
                    if (!locations[location]) {
                        locations[location] = [];
                    }
                    locations[location].push(emp);
                });

                const colorCls = ["info", "success", "warning", "accent", "danger"];
                const locationCards = AppController.model.sortLocations(Object.keys(locations)).map((location, i) => `
                <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-nj-location="${this._escapeAttr(location)}" onclick="AppController.view._showNewJoinedBreakdownDrilldown('location', '${this._escapeAttr(location)}')" style="position:relative;">
                    <button class="stat-card-download-btn" title="Download this card's employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('newJoined', 'location', '${this._escapeAttr(location)}')">
                        <i class="ph ph-download-simple"></i>
                    </button>

                    <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                    
                    <div class="stat-content">
                        <span class="stat-label">${this._escapeAttr(location)}</span>
                        <span class="stat-value">${locations[location].length}</span>
                        <span class="stat-card-sub">Employees</span>
                        <span class="stat-card-hint">↓ click to view companies</span>
                    </div>
                </div>
            `).join("");

                const container = this.app.querySelector("#newjoined-breakdown-drilldown");
                if (!container) {
                    return;
                }

                container.innerHTML = `
                <div id="nj-location-drilldown" style="margin-top:12px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                        <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.05em; color:#475569;">
                            ${this._escapeAttr(value)} — By Location
                        </div>
                    </div>
                    <div class="summary-grid" style="grid-template-columns: repeat(auto-fit,minmax(160px,1fr));">
                        ${locationCards}
                    </div>
                </div>
                <div id="nj-company-drilldown"></div>
            `;
                return;
            }

            // ── LOCATION → COMPANY CARDS (or straight to table if only 1 company) ──
            if (type === "location") {
                const cat = data.category;
                if (!cat) {
                    return;
                }

                const filtered = emps.filter((e) =>
                    normalizeCategory(e.companyCategory) === cat && (e.location || "Unassigned") === value
                );

                data.location = value;
                data.company = null;

                const companies = {};
                filtered.forEach((emp) => {
                    const company = emp.company || "Unassigned";
                    if (!companies[company]) {
                        companies[company] = [];
                    }
                    companies[company].push(emp);
                });

                const categoryCompanies = new Set();
                emps.forEach((emp) => {
                    if (normalizeCategory(emp.companyCategory) === cat) {
                        categoryCompanies.add(emp.company || "Unassigned");
                    }
                });

                const companyContainer = this.app.querySelector("#nj-company-drilldown");

                if (categoryCompanies.size === 1) {
                    data.company = [...categoryCompanies][0];
                    if (companyContainer) {
                        companyContainer.innerHTML = "";
                    }
                    const items = filtered.map((emp) => ({ log: null, emp, date: null }));
                    this._renderStatCardDrilldown(`njBreakdown_company_${data.company}`, items, 1);
                    return;
                }

                if (!companyContainer) {
                    return;
                }

                const colorCls = ["info", "success", "warning", "accent", "danger"];
                const companyCards = Object.keys(companies).map((company, i) => `
                <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-nj-company="${this._escapeAttr(company)}" onclick="AppController.view._showNewJoinedBreakdownDrilldown('company', '${this._escapeAttr(company)}')" style="position:relative;">
                    <button class="stat-card-download-btn" title="Download this card's employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('newJoined', 'company', '${this._escapeAttr(company)}')">
                        <i class="ph ph-download-simple"></i>
                    </button>

                    <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                    <div class="stat-content">
                        <span class="stat-label">${this._escapeAttr(company)}</span>
                        <span class="stat-value">${companies[company].length}</span>
                        <span class="stat-card-sub">Employees</span>
                        <span class="stat-card-hint">↓ click to view employees</span>
                    </div>
                </div>
            `).join("");

                companyContainer.innerHTML = `
                <div style="margin-top:12px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                        <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.05em; color:#475569;">
                            ${this._escapeAttr(value)} — By Company
                        </div>
                    </div>
                    <div class="summary-grid" style="grid-template-columns: repeat(auto-fit,minmax(180px,1fr));">
                        ${companyCards}
                    </div>
                </div>
            `;
                return;
            }

            // ── COMPANY → TABLE ──
            if (type === "company") {
                const cat = data.category;
                const location = data.location;
                if (!cat || !location) {
                    return;
                }

                const filtered = emps.filter((e) =>
                    normalizeCategory(e.companyCategory) === cat &&
                    (e.location || "Unassigned") === location &&
                    e.company === value
                );

                data.company = value;

                const items = filtered.map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`njBreakdown_${type}_${value}`, items, 1);
                return;
            }

            // ── GENDER ──
            if (type === "gender") {
                const items = emps
                    .filter((e) => e.gender === value && (!category || normalizeCategory(e.companyCategory) === category))
                    .map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`njBreakdown_${type}_${value}`, items, 1);
                return;
            }

            // ── WORKFORCE ──
            if (type === "workforce") {
                const staffTeamId = AppController.model.state.teamConfig?.staffTeamId ?? 7;
                const workerTeamId = AppController.model.state.teamConfig?.workerTeamId ?? 6;

                const items = emps
                    .filter((e) => {
                        const isMatch = value === "Staff" ? e.team === staffTeamId : e.team === workerTeamId;
                        return isMatch && (!category || normalizeCategory(e.companyCategory) === category);
                    })
                    .map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`njBreakdown_${type}_${value}`, items, 1);
                return;
            }

            // ── AGE ──
            if (type === "age") {
                const items = emps
                    .filter((e) =>
                        AppController.model.getAgeGroup(e.dob) === value &&
                        (!category || normalizeCategory(e.companyCategory) === category)
                    )
                    .map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`njBreakdown_${type}_${value}`, items, 1);
                return;
            }
        },


        _showNewJoinedDeptDrilldown(dept, category = null) {
            this._resetJoinExitPanels();

            const card = this.app.querySelector(`.stat-card-clickable[data-newjoined-dept="${this._escapeAttr(dept)}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentNewJoinedDeptData;
            if (!data) {
                return;
            }

            const normalizeCategory = (c) => this._normalizeJoinExitCategory(c);

            const deptEmps = data.njEmps.filter((e) =>
                e.dept === dept && (!category || normalizeCategory(e.companyCategory) === category)
            );

            // chip click → table directly
            if (category) {
                const items = deptEmps.map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`njDept_${dept}_${category}`, items, 1);
                return;
            }

            // main click → designation cards
            const desigMap = {};
            deptEmps.forEach((e) => {
                const name = e.designation || "Staff";
                const order = e.designationSortOrder || 0;
                if (!desigMap[name] || order < desigMap[name].order) {
                    desigMap[name] = { name, order };
                }
            });

            const desigs = Object.values(desigMap)
                .sort((a, b) => a.order !== b.order ? a.order - b.order : a.name.localeCompare(b.name))
                .map((d) => d.name);

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE"];
            const desigCounts = {};
            const desigCategoryCounts = {};

            desigs.forEach((d) => {
                desigCounts[d] = 0;
                desigCategoryCounts[d] = { "ON-ROLL": 0, "CC": 0, "CONTRACTOR": 0, "OUTSOURCE": 0 };
            });

            deptEmps.forEach((e) => {
                const name = e.designation || "Staff";
                if (desigCounts[name] !== undefined) {
                    desigCounts[name]++;
                    const cat = normalizeCategory(e.companyCategory);
                    if (cat) {
                        desigCategoryCounts[name][cat]++;
                    }
                }
            });

            this._currentNewJoinedDesigData = { dept, deptEmps };

            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const desigCardsHtml = desigs.map((d, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" style="flex: 0 1 220px;" data-newjoined-desig="${this._escapeAttr(d)}" onclick="AppController.view._showNewJoinedDesigDrilldown('${this._escapeAttr(d)}')">
                <button class="stat-card-download-btn" title="Download this card's employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('newJoined', 'designation', '${this._escapeAttr(d)}')">
                    <i class="ph ph-download-simple"></i>
                </button>

                <div class="stat-card-top">
                    <div class="stat-card-top-left">
                        <div class="stat-icon"><i class="ph ph-identification-badge"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">${d}</span>
                            <span class="stat-value">${desigCounts[d]}</span>
                        </div>
                    </div>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
                <div class="stat-category-row">
                    ${categoryOrder.map((cat) => `
                        <div class="stat-category-item" title="View ${cat} only" onclick="event.stopPropagation(); AppController.view._showNewJoinedDesigDrilldown('${this._escapeAttr(d)}', '${this._escapeAttr(cat)}')">
                            <span class="cat-label">${cat}</span>
                            <span class="cat-value">${desigCategoryCounts[d][cat] || 0}</span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("newjoined-desig-drilldown");
            if (!panel) {
                return;
            }

            panel.innerHTML = `
            <div style="font-size:10px;font-weight:700;text-transform:uppercase; letter-spacing:0.08em;color:#9ca3af;margin:20px 0 10px; display:flex;align-items:center;gap:8px;">
                BY ${dept.toUpperCase()} DEPARTMENT DESIGNATIONS
                <span style="flex:1;height:1px;background:#e5e7eb;display:block;"></span>
            </div>
            <div class="summary-grid summary-grid-category" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                ${desigCardsHtml || '<p style="padding:16px;color:#94a3b8;">No designations found.</p>'}
            </div>
        `;
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showNewJoinedDesigDrilldown(designation, category = null) {
            this._resetJoinExitPanels("desig");
            document.querySelectorAll("[data-newjoined-desig]").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-newjoined-desig="${this._escapeAttr(designation)}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentNewJoinedDesigData;
            if (!data) {
                return;
            }

            const items = data.deptEmps
                .filter((e) =>
                    (e.designation || "Staff") === designation &&
                    (!category || this._normalizeJoinExitCategory(e.companyCategory) === category)
                )
                .map((emp) => ({ log: null, emp, date: null }));

            this._renderStatCardDrilldown("newjoinedDesig_" + designation, items, 1);
        },


        // ─────────────────────────────────────────────────────────────
        // RESIGNED
        // ─────────────────────────────────────────────────────────────
        _showResignedBreakdownDrilldown(type, value, category = null) {
            const isNavStep = type === "location" || type === "company";
            this._resetJoinExitPanels(isNavStep ? "breakdown" : null);

            const attrMap = {
                company: "data-res-company",
                "company-category": "data-res-company-category",
                location: "data-res-location",
                gender: "data-res-gender",
                workforce: "data-res-workforce",
                age: "data-res-age",
            };
            const attr = attrMap[type];
            if (attr) {
                document.querySelectorAll(`[${attr}]`).forEach((c) => c.classList.remove("active"));
                const card = this.app.querySelector(`[${attr}="${this._escapeAttr(value)}"]`);
                if (card) {
                    card.classList.add("active");
                }
            }

            const data = this._currentResignedBreakdown;
            if (!data || !Array.isArray(data.emps)) {
                return;
            }
            const { emps } = data;

            if (data.category === undefined) {
                data.category = null;
                data.location = null;
                data.company = null;
            }

            const normalizeCategory = (c) => this._normalizeJoinExitCategory(c);

            // ── CATEGORY → LOCATION CARDS ──
            if (type === "company-category") {
                const filtered = emps.filter((e) => normalizeCategory(e.companyCategory) === value);

                data.category = value;
                data.location = null;
                data.company = null;

                const locations = {};
                filtered.forEach((emp) => {
                    const location = emp.location || "Unassigned";
                    if (!locations[location]) {
                        locations[location] = [];
                    }
                    locations[location].push(emp);
                });

                const colorCls = ["info", "success", "warning", "accent", "danger"];
                const locationCards = AppController.model.sortLocations(Object.keys(locations)).map((location, i) => `
                <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-res-location="${this._escapeAttr(location)}" onclick="AppController.view._showResignedBreakdownDrilldown('location', '${this._escapeAttr(location)}')" style="position:relative;">
                    <button class="stat-card-download-btn" title="Download this card's employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('resigned', 'location', '${this._escapeAttr(location)}')">
                        <i class="ph ph-download-simple"></i>
                    </button>

                    <div class="stat-icon"><i class="ph ph-map-pin"></i></div>
                    <div class="stat-content">
                        <span class="stat-label">${this._escapeAttr(location)}</span>
                        <span class="stat-value">${locations[location].length}</span>
                        <span class="stat-card-sub">Employees</span>
                        <span class="stat-card-hint">↓ click to view companies</span>
                    </div>
                </div>
            `).join("");

                const container = this.app.querySelector("#resigned-breakdown-drilldown");
                if (!container) {
                    return;
                }

                container.innerHTML = `
                <div id="res-location-drilldown" style="margin-top:12px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                        <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.05em; color:#475569;">
                            ${this._escapeAttr(value)} — By Location
                        </div>
                    </div>
                    <div class="summary-grid" style="grid-template-columns: repeat(auto-fit,minmax(160px,1fr));">
                        ${locationCards}
                    </div>
                </div>
                <div id="res-company-drilldown"></div>
            `;
                return;
            }

            // ── LOCATION → COMPANY CARDS (or straight to table if only 1 company) ──
            if (type === "location") {
                const cat = data.category;
                if (!cat) {
                    return;
                }

                const filtered = emps.filter((e) =>
                    normalizeCategory(e.companyCategory) === cat && (e.location || "Unassigned") === value
                );

                data.location = value;
                data.company = null;

                const companies = {};
                filtered.forEach((emp) => {
                    const company = emp.company || "Unassigned";
                    if (!companies[company]) {
                        companies[company] = [];
                    }
                    companies[company].push(emp);
                });

                const categoryCompanies = new Set();
                emps.forEach((emp) => {
                    if (normalizeCategory(emp.companyCategory) === cat) {
                        categoryCompanies.add(emp.company || "Unassigned");
                    }
                });

                const companyContainer = this.app.querySelector("#res-company-drilldown");

                if (categoryCompanies.size === 1) {
                    data.company = [...categoryCompanies][0];
                    if (companyContainer) {
                        companyContainer.innerHTML = "";
                    }
                    const items = filtered.map((emp) => ({ log: null, emp, date: null }));
                    this._renderStatCardDrilldown(`resBreakdown_company_${data.company}`, items, 1);
                    return;
                }

                if (!companyContainer) {
                    return;
                }

                const colorCls = ["info", "success", "warning", "accent", "danger"];
                const companyCards = Object.keys(companies).map((company, i) => `
                <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-res-company="${this._escapeAttr(company)}" onclick="AppController.view._showResignedBreakdownDrilldown('company', '${this._escapeAttr(company)}')" style="position:relative;">
                    <button class="stat-card-download-btn" title="Download this card's employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('resigned', 'company', '${this._escapeAttr(company)}')">
                        <i class="ph ph-download-simple"></i>
                    </button>

                    <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                    <div class="stat-content">
                        <span class="stat-label">${this._escapeAttr(company)}</span>
                        <span class="stat-value">${companies[company].length}</span>
                        <span class="stat-card-sub">Employees</span>
                        <span class="stat-card-hint">↓ click to view employees</span>
                    </div>
                </div>
            `).join("");

                companyContainer.innerHTML = `
                <div style="margin-top:12px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                        <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.05em; color:#475569;">
                            ${this._escapeAttr(value)} — By Company
                        </div>
                    </div>
                    <div class="summary-grid" style="grid-template-columns: repeat(auto-fit,minmax(180px,1fr));">
                        ${companyCards}
                    </div>
                </div>
            `;
                return;
            }

            // ── COMPANY → TABLE ──
            if (type === "company") {
                const cat = data.category;
                const location = data.location;
                if (!cat || !location) {
                    return;
                }

                const filtered = emps.filter((e) =>
                    normalizeCategory(e.companyCategory) === cat &&
                    (e.location || "Unassigned") === location &&
                    e.company === value
                );

                data.company = value;

                const items = filtered.map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`resBreakdown_${type}_${value}`, items, 1);
                return;
            }

            // ── GENDER ──
            if (type === "gender") {
                const items = emps.filter((e) => e.gender === value && (!category || normalizeCategory(e.companyCategory) === category)).map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`resBreakdown_${type}_${value}`, items, 1);
                return;
            }

            // ── WORKFORCE ──
            if (type === "workforce") {
                const items = emps.filter((e) => {
                    const isMatch = value === "Staff" ? [58].includes(e.categoryId) : [51, 59, 60].includes(e.categoryId);
                    return isMatch && (!category || normalizeCategory(e.companyCategory) === category);
                }).map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`resBreakdown_${type}_${value}`, items, 1);
                return;
            }

            // ── AGE ──
            if (type === "age") {
                const items = emps.filter((e) =>
                    AppController.model.getAgeGroup(e.dob) === value &&
                    (!category || normalizeCategory(e.companyCategory) === category)
                ).map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`resBreakdown_${type}_${value}`, items, 1);
                return;
            }
        },


        _showResignedDeptDrilldown(dept, category = null) {
            this._resetJoinExitPanels();

            const card = this.app.querySelector(`.stat-card-clickable[data-resigned-dept="${this._escapeAttr(dept)}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentResignedDeptData;
            if (!data) {
                return;
            }

            const normalizeCategory = (c) => this._normalizeJoinExitCategory(c);

            const deptEmps = data.resEmps.filter((e) => e.dept === dept && (!category || normalizeCategory(e.companyCategory) === category));

            // chip click → table directly
            if (category) {
                const items = deptEmps.map((emp) => ({ log: null, emp, date: null }));
                this._renderStatCardDrilldown(`resDept_${dept}_${category}`, items, 1);
                return;
            }

            // main click → designation cards
            const desigMap = {};
            deptEmps.forEach((e) => {
                const name = e.designation || "Staff";
                const order = e.designationSortOrder || 0;
                if (!desigMap[name] || order < desigMap[name].order) {
                    desigMap[name] = { name, order };
                }
            });

            const desigs = Object.values(desigMap).sort((a, b) => a.order !== b.order ? a.order - b.order : a.name.localeCompare(b.name)).map((d) => d.name);

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE"];
            const desigCounts = {};
            const desigCategoryCounts = {};

            desigs.forEach((d) => {
                desigCounts[d] = 0;
                desigCategoryCounts[d] = { "ON-ROLL": 0, "CC": 0, "CONTRACTOR": 0, "OUTSOURCE": 0 };
            });

            deptEmps.forEach((e) => {
                const name = e.designation || "Staff";
                if (desigCounts[name] !== undefined) {
                    desigCounts[name]++;
                    const cat = normalizeCategory(e.companyCategory);
                    if (cat) {
                        desigCategoryCounts[name][cat]++;
                    }
                }
            });

            this._currentResignedDesigData = { dept, deptEmps };

            const colorCls = ["info", "success", "warning", "accent", "danger"];
            const desigCardsHtml = desigs.map((d, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" style="flex: 0 1 220px;" data-resigned-desig="${this._escapeAttr(d)}" onclick="AppController.view._showResignedDesigDrilldown('${this._escapeAttr(d)}')">
                <button class="stat-card-download-btn" title="Download this card's employees" onclick="event.stopPropagation(); AppController.view._downloadJoinExitCardExcel('resigned', 'designation', '${this._escapeAttr(d)}')">
                    <i class="ph ph-download-simple"></i>
                </button>

                <div class="stat-card-top">
                    <div class="stat-card-top-left">
                        <div class="stat-icon"><i class="ph ph-identification-badge"></i></div>
                        <div class="stat-content">
                            <span class="stat-label">${d}</span>
                            <span class="stat-value">${desigCounts[d]}</span>
                        </div>
                    </div>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
                <div class="stat-category-row">
                    ${categoryOrder.map((cat) => `
                        <div class="stat-category-item" title="View ${cat} only" onclick="event.stopPropagation(); AppController.view._showResignedDesigDrilldown('${this._escapeAttr(d)}', '${this._escapeAttr(cat)}')">
                            <span class="cat-label">${cat}</span>
                            <span class="cat-value">${desigCategoryCounts[d][cat] || 0}</span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("resigned-desig-drilldown");
            if (!panel) {
                return;
            }

            panel.innerHTML = `
            <div style="font-size:10px;font-weight:700;text-transform:uppercase; letter-spacing:0.08em;color:#9ca3af;margin:20px 0 10px; display:flex;align-items:center;gap:8px;">
                BY ${dept.toUpperCase()} DEPARTMENT DESIGNATIONS
                <span style="flex:1;height:1px;background:#e5e7eb;display:block;"></span>
            </div>
            <div class="summary-grid summary-grid-category" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                ${desigCardsHtml || '<p style="padding:16px;color:#94a3b8;">No designations found.</p>'}
            </div>
        `;
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showResignedDesigDrilldown(designation, category = null) {
            this._resetJoinExitPanels("desig");
            document.querySelectorAll("[data-resigned-desig]").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-resigned-desig="${this._escapeAttr(designation)}"]`);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentResignedDesigData;
            if (!data) {
                return;
            }

            const items = data.deptEmps.filter((e) =>
                (e.designation || "Staff") === designation &&
                (!category || this._normalizeJoinExitCategory(e.companyCategory) === category)
            ).map((emp) => ({ log: null, emp, date: null }));

            this._renderStatCardDrilldown(`resignedDesig_${designation}`, items, 1);
        },


        _downloadJoinExitExcel(type) {
            const model = this._currentSummaryModel;
            if (!model) {
                return;
            }

            const isResigned = type === "resigned";
            const items = isResigned ? model.getResignedEmployees() : model.getNewJoinedEmployees();

            if (!items || !items.length) {
                this.showToast(`No ${isResigned ? "resigned" : "new joined"} employees to download.`, "error");
                return;
            }

            const exportData = items.map(({ emp }) => ({
                ...this._commonCols(emp),
                TeamName: emp?.teamName || "",
                ShiftGroup: emp?.shiftGroupName || "",
                Status: emp?.status || "",
            }));

            this.exportExcel(
                exportData,
                isResigned ? "resigned-employees-all" : "new-joined-employees-all"
            );
        },


        _downloadJoinExitCardExcel(type, scope, value) {
            const model = AppController.model;
            const isResigned = type === "resigned";
            const items = isResigned ? model.getResignedEmployees() : model.getNewJoinedEmployees();

            let employees = (items || []).map(({ emp }) => emp).filter(Boolean);

            const categoryMatches = (emp, category) => this._normalizeJoinExitCategory(emp.companyCategory) === category;

            const breakdown = isResigned ? this._currentResignedBreakdown : this._currentNewJoinedBreakdown;

            switch (scope) {
                case "company-category":
                    employees = employees.filter((emp) => categoryMatches(emp, value));
                    break;

                case "gender":
                    employees = employees.filter((emp) => emp.gender === value);
                    break;

                case "workforce": {
                    if (isResigned) {
                        employees = employees.filter((emp) => value === "Staff" ? [58].includes(emp.categoryId) : [51, 59, 60].includes(emp.categoryId));
                    } else {
                        const staffTeamId = model.state.teamConfig?.staffTeamId ?? 7;
                        const workerTeamId = model.state.teamConfig?.workerTeamId ?? 6;
                        employees = employees.filter((emp) => value === "Staff" ? emp.team === staffTeamId : emp.team === workerTeamId);
                    }
                    break;
                }

                case "age":
                    employees = employees.filter((emp) => model.getAgeGroup(emp.dob) === value);
                    break;

                case "department":
                    employees = employees.filter((emp) => emp.dept === value);
                    break;

                case "location":
                    employees = employees.filter((emp) => (!breakdown?.category || categoryMatches(emp, breakdown.category)) && (emp.location || "Unassigned") === value);
                    break;

                case "company":
                    employees = employees.filter((emp) => (!breakdown?.category || categoryMatches(emp, breakdown.category)) && (!breakdown?.location || (emp.location || "Unassigned") === breakdown.location) && (emp.company || "Unassigned") === value);
                    break;

                case "designation": {
                    const designationData = isResigned ? this._currentResignedDesigData : this._currentNewJoinedDesigData;
                    employees = (designationData?.deptEmps || []).filter((emp) => (emp.designation || "Staff") === value);
                    break;
                }
            }

            if (!employees.length) {
                this.showToast("No employees to download for this card.", "error");
                return;
            }

            const exportData = employees.map((emp) => ({
                ...this._commonCols(emp),
                TeamName: emp.teamName || "",
                ShiftGroup: emp.shiftGroupName || "",
                Status: emp.status || "",
            }));

            const safeValue = String(value || "all").replace(/[^\w-]+/g, "_");
            this.exportExcel(
                exportData,
                `${type}-${scope}-${safeValue}`
            );
        },

    
        _renderJoinExitTab(model, mode, page = 1) {
            const isResigned = mode === "resigned";
            this._joinExitCache = this._joinExitCache || {};

            let items, dates, dateField, empMap;

            if (model) {
                items = isResigned ? model.getResignedEmployees() : model.getNewJoinedEmployees();
                dateField = isResigned ? "dor" : "doj";
                const { dateFrom, dateTo } = model.state.filters;
                dates = this._getDateRange(dateFrom, dateTo);
                empMap = {};
                items.forEach(({ emp }) => { empMap[emp.id] = emp; });
                this._joinExitCache[mode] = { items, dates, dateField, empMap };
            } else {
                ({ items, dates, dateField, empMap } = this._joinExitCache[mode]);
            }

            const formattedDates = dates.map((d) => this._formatDate(d));
            const depts = [...new Set(items.map((it) => it.emp.dept))].sort();

            const companyCategoryColors = {
                "On-Roll": "#2563EB",
                "CC": "#7C3AED",
                "Contractor": "#DB2777",
                "Outsource": "#EA580C",
                "Other": "#DC2626",
            };

            const getJoinExitCategory = (rawCat) => {
                if (!rawCat) {
                    return "Other";
                }

                const c = String(rawCat).toUpperCase().trim();

                if (c === "ON-ROLL" || c === "ONROLL") {
                    return "On-Roll";
                }

                if (c === "CC" || c === "COMPANY CONTRACT" || c === "COMPANY CONTRACT (CC)") {
                    return "CC";
                }

                if (c === "CONTRACTOR") {
                    return "Contractor";
                }

                if (c === "OUTSOURCE") {
                    return "Outsource";
                }
                return "Other";
            };

            const companyCategories = ["On-Roll", "CC", "Contractor", "Outsource", "Other"];

            const countByCategory = {};

            companyCategories.forEach((category) => {
                countByCategory[category] = {};

                dates.forEach((date) => {
                    countByCategory[category][date] = 0;
                });
            });

            items.forEach(({ emp }) => {
                const date = emp[dateField];

                if (countByCategory["Other"] && countByCategory["Other"][date] !== undefined) {
                    const category = getJoinExitCategory(emp.companyCategory);
                    countByCategory[category][date]++;
                }
            });

            const series = companyCategories.map((category) => ({
                name: category,
                data: dates.map((date) => countByCategory[category][date] || 0),
            }));

            const summaryRows = dates.map((date) => {
                const onRoll = countByCategory["On-Roll"][date] || 0;
                const cc = countByCategory["CC"][date] || 0;
                const contractor = countByCategory["Contractor"][date] || 0;
                const outsource = countByCategory["Outsource"][date] || 0;
                const other = countByCategory["Other"][date] || 0;

                const total = onRoll + cc + contractor + outsource + other;

                return [this._formatDate(date), onRoll, cc, contractor, outsource, other, total,];
            });

            const exportKey = isResigned ? "resigned-tab" : "newjoined-tab";

            this._lastData[exportKey] = summaryRows.map((row) => ({
                Date: row[0],
                "On-Roll": row[1],
                CC: row[2],
                Contractor: row[3],
                Outsource: row[4],
                Other: row[5],
                Total: row[6],
            }));

            const headers = ["Date", "On-Roll", "CC", "Contractor", "Outsource", "Other", "Total"];

            const chartId = isResigned ? "ch-resigned-date" : "ch-newjoined-date";
            const tableId = isResigned ? "tbl-resigned" : "tbl-newjoined";
            const title = isResigned ? "Resigned Employees" : "New Joined Employees";
            const icon = isResigned ? "ph-user-minus" : "ph-user-plus";
            const chartTitle = isResigned ? "Resignations by Date (Company Category-wise)" : "New Joins by Date (Company Category-wise)";

            return {
                html: `
                <h2 class="section-title"><i class="ph-fill ${icon}"></i> ${title}</h2>
                
                <div class="charts-grid">
                    ${this._chartCard(chartId, `<i class="ph-fill ${icon}"></i>`, isResigned ? "danger" : "success", chartTitle, "Click a segment for detail")}
                </div>

                <div id="main-table-wrap">
                    ${this._tableHTML(tableId, headers, summaryRows, exportKey, 0)}
                </div>
            
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,
                renderCharts: () => {
                    if (!items || items.length === 0) {
                        const chartEl = document.getElementById(chartId);
                        if (chartEl) {
                            chartEl.innerHTML = `
                            <div style="display:flex;align-items:center;justify-content:center;
                                height:200px;flex-direction:column;gap:8px;color:#94a3b8;font-size:13px;">
                                <i class="ph ph-user-minus" style="font-size:32px;"></i>
                                No ${isResigned ? "resignations" : "new joinings"} in selected date range
                            </div>
                        `;
                        }
                        return;
                    }

                    Charts.stacked(chartId, formattedDates, series, chartTitle,
                        (category, index, seriesIndex, seriesName) => {
                            const dateVal = dates[index];
                            const filteredEmps = items.filter(({ emp }) => {
                                const empCategory = getJoinExitCategory(emp.companyCategory);
                                return (emp[dateField] === dateVal && empCategory === seriesName);
                            }).map(({ emp }) => emp);

                            this._renderJoinExitDrillDown(filteredEmps, `${isResigned ? "Resigned" : "Joined"} on ${this._formatDate(dateVal)} – ${seriesName}`, isResigned);
                        },

                        false, companyCategoryColors
                    );
                },
            };
        },

    
        _renderJoinExitDrillDown(emps, title, isResigned, page = 1) {
            if (page === 1) {
                this._resetJoinExitPanels();
            } 
            this._joinExitDrillEmps = emps;
            this._joinExitDrillTitle = title;
            this._joinExitDrillIsResigned = isResigned;

            const container = document.getElementById("drilldown-table");
            if (!container) {
                return;
            }

            const mainWrap = document.getElementById("main-table-wrap");
            if (mainWrap) {
                mainWrap.style.display = "none";
            }

            if (!emps || emps.length === 0) {
                container.innerHTML = `
                <div class="drilldown-box">
                    <div class="drilldown-header">
                        <span class="drilldown-title">🔍 ${title}</span>
                        <div class="drilldown-btn-group">
                            <button class="btn-drill btn-drill-back" onclick="AppController.view.closeDrillDown()">← Back</button>
                        </div>
                    </div>
                    <p style="padding:32px;color:#6b7280;">No records found.</p>
                </div>`;
                return;
            }

            const pageSize = 25;
            const currentPage = page;
            const totalPages = Math.max(1, Math.ceil(emps.length / pageSize));
            const pageEmps = emps.slice(
                (currentPage - 1) * pageSize,
                currentPage * pageSize,
            );

            const headers = isResigned
                ? ["Sr.No", "Code", "Name", "Dept", "Company", "Designation", "DOB", "DOJ", "DOR", "Status"]
                : ["Sr.No", "Code", "Name", "Dept", "Company", "Designation", "DOB", "DOJ", "Status"];

            const rows = pageEmps.map((emp, i) => {
                const sr = (currentPage - 1) * pageSize + i + 1;
                if (isResigned) {
                    return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(emp.dobRaw)}</td>
                        <td>${this._formatDate(emp.doj)}</td>
                        <td>${this._formatDate(emp.dor)}</td>
                        <td><span class="badge badge-danger">${emp.status || "Resigned"}</span></td>
                    </tr>
                `;
                } else {
                    return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(emp.dobRaw)}</td>
                        <td>${this._formatDate(emp.doj)}</td>
                        <td><span class="badge badge-success">${emp.status || "Working"}</span></td>
                    </tr>
                `;
                }
            }).join("");

            const exportData = emps.map((emp) => ({
                ...this._commonCols(emp),
                Status: emp.status,
            }));

            this._joinExitDrillExportData = exportData;

            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);
            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}"
                    onclick="AppController.view._renderJoinExitDrillDown(
                        AppController.view._joinExitDrillEmps,
                        AppController.view._joinExitDrillTitle,
                        AppController.view._joinExitDrillIsResigned,
                        ${i})">
                    ${i}
                </button>
            `;
            }

            container.innerHTML = `
            <div class="drilldown-box">
                <div class="drilldown-header">
                    <div class="drilldown-title">
                        🔍 ${title}
                        <small>${emps.length} records</small>
                    </div>
                    <div class="drilldown-btn-group">
                        <button class="btn-drill btn-drill-excel"
                            onclick="AppController.view.exportExcel(AppController.view._joinExitDrillExportData, 'drilldown')">
                            ↓ Excel
                        </button>
                        <button class="btn-drill btn-drill-back"
                            onclick="AppController.view.closeDrillDown()">
                            ← Back
                        </button>
                    </div>
                </div>
                <div style="overflow-x:auto;">
                    <table class="data-table">
                        <thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
                        <tbody>${rows || `<tr><td colspan="${headers.length}" style="text-align:center;padding:32px;color:#94a3b8;">No records found</td></tr>`}</tbody>
                    </table>
                </div>
                <div class="pagination-bar">
                    <div class="pagination-text">
                        Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, emps.length)} of ${emps.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                    </div>
                    <div class="pagination-buttons">
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderJoinExitDrillDown(AppController.view._joinExitDrillEmps,AppController.view._joinExitDrillTitle,AppController.view._joinExitDrillIsResigned,1)">«</button>
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderJoinExitDrillDown(AppController.view._joinExitDrillEmps,AppController.view._joinExitDrillTitle,AppController.view._joinExitDrillIsResigned,${currentPage - 1})">‹</button>
                        ${pageButtons}
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderJoinExitDrillDown(AppController.view._joinExitDrillEmps,AppController.view._joinExitDrillTitle,AppController.view._joinExitDrillIsResigned,${currentPage + 1})">›</button>
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderJoinExitDrillDown(AppController.view._joinExitDrillEmps,AppController.view._joinExitDrillTitle,AppController.view._joinExitDrillIsResigned,${totalPages})">»</button>
                    </div>
                </div>
            </div>
        `;

            container.scrollIntoView({ behavior: "smooth", block: "start" });
        },

    
        _reRenderJoinExitPage(mode, page) {
            const content = this._renderJoinExitTab(null, mode, page);
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
