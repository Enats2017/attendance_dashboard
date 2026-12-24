class AttendanceView {
    constructor() {
        this.app = document.getElementById("app");
        this.app.addEventListener("click", (e) => this._handleDeptAccordionClick(e),);
        this.app.addEventListener("mousemove", (e) => this._handleDeptAccordionHover(e),);
        this.app.addEventListener("mouseleave", () => this._hideDeptAccTooltip(),);
        this.TABS = [
            { id: "feature", label: "Dashboard", icon: "ph-house" },
            { id: "units", label: "Units List", icon: "ph-buildings", roles: ["master"] }, 
            { id: "dept_designation_mapping", label: "Dept-Designation Mapping", icon: "ph-map-trifold" },
            { id: "designation_parent_mapping", label: "Designation Parent Mapping", icon: "ph-tree-structure", roles: ["master"] },
            { id: "custom_location_groups", label: "Custom Location Groups", icon: "ph-map-pin", roles: ["master"] },
            { id: "dept_group_mapping", label: "Dept Group Mapping", icon: "ph-squares-four" },
            { id: "all", label: "Attendance Logs", icon: "ph-list-dashes" },
            { id: "overtime", label: "Overtime", icon: "ph-clock-user" },
            { id: "age", label: "Age Analysis", icon: "ph-user-circle" },
            { id: "company", label: "Company Stats", icon: "ph-buildings" },
            { id: "dept", label: "Department Stats", icon: "ph-briefcase" },
            { id: "gender", label: "Gender Split", icon: "ph-gender-intersex" },
            { id: "latein", label: "Late In", icon: "ph-clock-afternoon" },
            { id: "earlyout", label: "Early Out", icon: "ph-sign-out" },
            { id: "night", label: "Night Shift", icon: "ph-moon" },
            { id: "designation", label: "Designation Stats", icon: "ph-identification-badge", },
            { id: "shift", label: "Shift Stats", icon: "ph-clock-clockwise" },
            { id: "manual_punch", label: "Manual Punches", icon: "ph-pencil-simple" },
            { id: "staff", label: "Staff", icon: "ph-identification-badge" },
            { id: "worker", label: "Workmen", icon: "ph-hard-hat" },
            { id: "resigned", label: "Resigned Employees", icon: "ph-user-minus", },
            { id: "newjoined", label: "New Joined", icon: "ph-user-plus" },
            { id: "special", label: "Critical Alerts", icon: "ph-warning-circle", },
            { id: "data_quality", label: "Employee Data Alerts", icon: "ph-database", },
            { id: "designation_order", label: "Designations Order", icon: "ph-sliders", roles: ["master"] },
            { id: "designation_families", label: "Designation Families", icon: "ph-cards", roles: ["master"] },
            { id: "sort_order", label: "Sort Order Settings", icon: "ph-sort-ascending", roles: ["master"] },
        ];

        this._lastData = {};
        this._renderToken = 0;
        this.LATE_THRESHOLD = 3;
        this._fullAvailableItems = [];
        this.overtimeModule = new window.OvertimeView(); 
    }

    showToast(message, type = "success") {
        const oldToast = document.getElementById("attendance-toast");
        if (oldToast) {
            oldToast.remove();
        }

        const toast = document.createElement("div");
        toast.id = "attendance-toast";
        toast.innerHTML = message;

        toast.style.position = "fixed";
        toast.style.top = "20px";
        toast.style.right = "20px";
        toast.style.padding = "12px 18px";
        toast.style.borderRadius = "8px";
        toast.style.fontSize = "14px";
        toast.style.fontWeight = "600";
        toast.style.color = "#fff";
        toast.style.zIndex = "99999";
        toast.style.boxShadow = "0 8px 20px rgba(0,0,0,.2)";
        toast.style.transition = "all .3s ease";

        if (type === "success") {
            toast.style.background = "#16a34a";
        } else if (type === "error") {
            toast.style.background = "#dc2626";
        } else {
            toast.style.background = "#2563eb";
        }

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(-10px)";
        }, 2500);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    _getVisibleTabs() {
        const isMaster = !!(window.HRMS_USER && window.HRMS_USER.isMaster);
        return this.TABS.filter(tab => !tab.roles || (tab.roles.includes("master") && isMaster));
    }

    render(state, model) {
        this._renderToken++;
        const myToken = this._renderToken;

        const allowedTabs = this._getVisibleTabs().map(t => t.id);
        if (!allowedTabs.includes(state.activeTab)) {
            state.activeTab = "feature";
        }

        if (window.HRMS_USER && window.HRMS_USER.isMaster && !model.state.subAdminList) {
            model.fetchSubAdmins();
        }

        if (window.Charts && typeof Charts.destroyAll === "function") {
            Charts.destroyAll();
        }

        let stats, logs, emps, empMap;

        if (state.activeTab === "feature") {
            const dash = model.state.dashboardData || { employees: [] };
            emps = dash.employees || [];
            logs = [];
            empMap = {};
            emps.forEach((e) => { empMap[e.id] = e; });
            stats = dash.todayStats || {
                present: 0, 
                halfPresent: 0, 
                weeklyOffPresent: 0, 
                weeklyOffHalfPresent: 0,
                weeklyOff: 0, 
                absent: 0, 
                total: emps.length, 
                singlePunch: 0,
                lateIn: 0, 
                earlyOut: 0, 
                avgHours: 0, 
                resigned: 0, 
                newJoined: 0
            };
        } else if (state.activeTab === "overtime") {
            stats = {};
            logs = [];
            emps = [];
            empMap = {};
        } else {
            stats = model.getSummaryStats();
            
            if (state.activeTab === "night") {
                stats = model.getNightShiftStats();
            }

            ({ logs, emps, empMap } = model.getFilteredData());
        }

        const filterOpts = model.getFilterOptions();

        this._staffWorkerStats = { ...(state.staffWorkerStats || {}) };

        const emptySummaryTabs = ["special", "data_quality", "designation_order", "sort_order", "designation_families", "dept_designation_mapping", "designation_parent_mapping", "custom_location_groups", "dept_group_mapping", "units", "overtime"];

        let summaryCards = "";

        if (state.activeTab === "designation") {
            summaryCards = this._renderDesignationFamilySummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "age") {
            summaryCards = this._renderAgeSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "company") {
            summaryCards = this._renderCompanySummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "dept") {
            summaryCards = this._renderDeptSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "gender") {
            summaryCards = this._renderGenderSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "latein") {
            summaryCards = this._renderLateInSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "earlyout") {
            summaryCards = this._renderEarlyOutSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "shift") {
            summaryCards = this._renderShiftSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "manual_punch") {
            summaryCards = this._renderManualPunchSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "night") {
            summaryCards = this._renderNightSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "staff") {
            summaryCards = this._renderStaffSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "worker") {
            summaryCards = this._renderWorkerSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "resigned") {
            summaryCards = this._renderResignedSummaryCards(emps, stats, model, logs, empMap);
        } else if (state.activeTab === "newjoined") {
            summaryCards = this._renderNewJoinedSummaryCards(emps, stats, model, logs, empMap);
        } else if (emptySummaryTabs.includes(state.activeTab)) {
            summaryCards = "";
        } else if (state.activeTab === "feature") {
            summaryCards = this._renderDashboardSummaryCards(emps, stats, model, logs, empMap);
        } else {
            summaryCards = this._renderSummaryCards(stats, emps, logs, empMap, model);
        }

        this.app.innerHTML = `
            <div class="dashboard-layout">
                ${this._renderSidebar(state.activeTab)}
                <div class="main-content">
                    ${this._renderTopbar(state)}
                    <div class="content-body">
                        ${(state.activeTab !== "feature" && state.activeTab !== "units" && state.activeTab !== "dept_designation_mapping" && state.activeTab !== "designation_parent_mapping" && state.activeTab !== "custom_location_groups" && state.activeTab !== "dept_group_mapping") ? this._renderFilters(state.filters, filterOpts, state) : ""}

                        ${summaryCards}

                        <div id="overtime-module-container"></div>
                        <div id="stat-card-drilldown" class="stat-drilldown-panel" style="display:none;"></div>
                        <div class="tab-pane-container">
                            ${this._renderTabContent(state.activeTab, logs, emps, empMap, state.filters, state.data.counts, model)}
                        </div>
                    </div>
                </div>
            </div>
            <div id="drilldown-overlay" class="overlay hidden"></div>
        `;

        if (state.activeTab === "feature") this._bindDashboardHighlights();
        this._restoreFilterValues(state.filters);
        if (state.activeTab === "overtime") {
            const container = document.getElementById("overtime-module-container");
            if (container) {
                this.overtimeModule.render(container, state.filters);
            }
        } else {
            this._initChartRendering(state.activeTab, logs, emps, empMap, state.filters, state.data.counts, model, myToken);
        }
        this._scrollActiveSidebarItem();
    }


    _renderSidebar(activeTab) {
        return `
            <aside class="sidebar">
                <div class="sidebar-header">
                    <div class="logo-box">
                        <i class="ph-fill ph-buildings"></i>
                    </div>
                    <div class="logo-text">
                        <span>HRMS</span>
                        <small>Attendance</small>
                    </div>
                </div>
                <nav class="sidebar-nav">
                    ${this._getVisibleTabs().map((tab) => `
                        <button class="nav-item ${activeTab === tab.id ? "active" : ""}" data-tab="${tab.id}">
                            <i class="ph ${tab.icon}"></i>
                            <span>${tab.label}</span>
                        </button>
                    `,).join("")}
                    <button class="nav-item" onclick="window.open('/attendance-dashboard/login/#/dept-attendance', '_blank')">
                        <i class="ph ph-table"></i>
                        <span>Unit HC Report</span>
                    </button>
                </nav>
                <div class="sidebar-footer">
                    <button class="btn-logout-alt" onclick="doLogout()">
                        <i class="ph ph-sign-out"></i>
                        <span>Logout System</span>
                    </button>
                </div>
            </aside>
        `;
    }
    

    _scrollActiveSidebarItem() {
        const activeItem = document.querySelector(".sidebar-nav .nav-item.active");
        if (!activeItem) {
            return;
        }
        activeItem.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }

    
    _renderTopbar(state) {
        const user = window.HRMS_USER || {};
        const isMaster = !!user.isMaster;
        const displayName = user.name || user.username || "Admin User";
        const initials = displayName.split(" ").map((w) => w[0]).join("").substring(0, 2).toUpperCase();
        const currentTab = this.TABS.find((t) => t.id === state.activeTab);
        const pageTitle = currentTab ? currentTab.label : "Dashboard";

        return `
            <header class="topbar">
                <div class="topbar-left">
                    <h1 class="page-title">${pageTitle}</h1>
                    <span class="breadcrumb">Home / ${state.activeTab}</span>
                </div>
                <div class="topbar-right">
                    <div class="sync-status">
                        <i class="ph ph-clock"></i>
                        <span>Sync: ${state.lastUpdated || "Never"}</span>
                    </div>
                    <div class="user-profile">
                        <div class="user-info">
                            <span class="user-name">${displayName}</span>
                            <span class="user-role">${user.role}</span>
                        </div>
                        <div class="user-avatar">${initials}</div>
                    </div>
                </div>
            </header>
        `;
    }


    _renderFilters(filters, opts, state) {
        const selectOpts = (arr) => ('<option value="All">All</option>' + arr.map((v) => `<option value="${v}">${v}</option>`).join(""));

        const isMaster = !!(window.HRMS_USER && window.HRMS_USER.isMaster);
        const subAdminList = (state && state.subAdminList) || [];
        const selectedId = (state && state.filters.subadminUserId) || "";

        return `
            <div class="filter-panel">
                <div class="filter-grid">
                    <div class="filter-field">
                        <label>Start Date</label>
                        <input type="date" id="f-from" value="${filters.dateFrom}">
                    </div>
                    <div class="filter-field">
                        <label>End Date</label>
                        <input type="date" id="f-to" value="${filters.dateTo}">
                    </div>
                    <div class="filter-field">
                        <label>Company</label>
                        <select id="f-company">${selectOpts(opts.companies)}</select>
                    </div>
                    <div class="filter-field">
                        <label>Department</label>
                        <select id="f-dept">${selectOpts(opts.depts)}</select>
                    </div>
                    <div class="filter-field">
                        <label>Shift</label>
                        <select id="f-shift">${selectOpts(opts.shifts || [])}</select>
                    </div>
                    <div class="filter-field">
                        <label>Location</label>
                        <select id="f-location">${selectOpts(opts.locations || [])}</select>
                    </div>
                    ${isMaster ? `
                    <div class="filter-field">
                        <label>Viewing As</label>
                        <select id="f-subadmin">
                            <option value="">All (Master View)</option>
                            ${subAdminList.map((s) => {
                                const currentUserId = Number((window.HRMS_USER || {}).id || (window.HRMS_USER || {}).userId || 0);
                                const isSelf = Number(s.id) === currentUserId;
                                return `
                                    <option value="${s.id}" ${String(selectedId) === String(s.id) ? "selected" : ""}>
                                        ${isSelf ? "Me (Self)" : this._escapeAttr(s.name)}
                                    </option>
                                `;
                            }).join("")}
                        </select>
                    </div>` : ""}
                </div>
                <div class="filter-actions">
                    <button class="btn btn-primary" id="btn-apply-filters">
                        <i class="ph ph-funnel"></i> Apply
                    </button>
                    <button class="btn btn-ghost" id="btn-refresh-data">
                        <i class="ph ph-arrows-clockwise"></i> Refresh
                    </button>
                    <button class="btn btn-ghost-danger" id="btn-reset-filters">
                        <i class="ph ph-arrow-counter-clockwise"></i>
                    </button>
                </div>
            </div>
        `;
    }


    _renderSummaryCards(stats, emps, logs, empMap, model) {
        const staffWorkerStats = this._staffWorkerStats || {};
        let totalPresentHalf = stats.total;

        // ---------- category helpers ----------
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

        const { dateFrom, dateTo } = model.state.filters;
        const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

        // store for click handlers
        this._currentSummaryDayLogs = dayLogs;
        this._currentSummaryEmpMap = empMap;
        this._currentSummaryModel = model;

        // count by status + category
        const countByStatusAndCat = (statusKey) => {
            let total = 0;
            const catCounts = { "ON-ROLL": 0, "CC": 0, "CONTRACTOR": 0, "OUTSOURCE": 0 };

            dayLogs.forEach(l => {
                if (!this._matchesStatus(l, statusKey)) {
                    return;
                }
                const emp = empMap[l.empId];
                if (!emp) {
                    return;
                }
                total++;
                const cat = mergeCat(emp.companyCategory);
                if (cat && catCounts[cat] !== undefined) {
                    catCounts[cat]++;
                }
            });
            return { total, catCounts };
        };

        // total headcount categories (employee level, not dayLogs)
        const totalCatCounts = { "ON-ROLL": 0, "CC": 0, "CONTRACTOR": 0, "OUTSOURCE": 0 };
        emps.forEach(e => {
            const cat = mergeCat(e.companyCategory);
            if (cat) {
                totalCatCounts[cat]++;
            }
        });

        // ---------- category counts used by summary cards ----------
        const staffCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        const workerCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        const contractCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        const consultantCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        const manualPunchCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        const newJoinedCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        const resignedCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };
        
        if (emps && logs && empMap && model) {
            const staffTeamId = model.state.teamConfig?.staffTeamId ?? 7;
            const workerTeamId = model.state.teamConfig?.workerTeamId ?? 6;
            const contractTeamId = model.state.teamConfig?.contractTeamId ?? 8;
            const consultantTeamId = model.state.teamConfig?.consultantTeamId ?? 9;

            const staffEmps = emps.filter((e) => e.team === staffTeamId);
            const workerEmps = emps.filter((e) => e.team === workerTeamId);
            const contractEmps = emps.filter((e) => e.team === contractTeamId);
            const consultantEmps = emps.filter((e) => e.team === consultantTeamId);

            this._currentStaffSummaryData = { emps: staffEmps, model, dayLogs, empMap, isDashboard: false };
            this._currentWorkerSummaryData = { emps: workerEmps, model, dayLogs, empMap, isDashboard: false };
            this._currentContractSummaryData = { emps: contractEmps, model, dayLogs, empMap, isDashboard: false };
            this._currentConsultantSummaryData = { emps: consultantEmps, model, dayLogs, empMap, isDashboard: false };

            let staffPresent = 0, staffHalf = 0, workerPresent = 0, workerHalf = 0;
            let contractPresent = 0, contractHalf = 0, consultantPresent = 0, consultantHalf = 0;

            dayLogs.forEach((l) => {
                const e = empMap[l.empId];
                if (!e) {
                    return;
                }
                const isPresent = this._matchesStatus(l, "Present") || this._matchesStatus(l, "WO Present");
                const isHalf = this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Half Present");
                if (!isPresent && !isHalf) {
                    return;
                }

                const cat = mergeCat(e.companyCategory);

                if (e.team === staffTeamId) {
                    if (isPresent) {
                        staffPresent++;
                    }
                    if (isHalf) {
                        staffHalf++;
                    }
                    if (cat && staffCatCounts[cat] !== undefined) {
                        staffCatCounts[cat]++;
                    }
                }
                if (e.team === workerTeamId) {
                    if (isPresent) {
                        workerPresent++;
                    }
                    if (isHalf) {
                        workerHalf++;
                    }
                    if (cat && workerCatCounts[cat] !== undefined) {
                        workerCatCounts[cat]++;
                    }
                }
                if (e.team === contractTeamId) {
                    if (isPresent) {
                        contractPresent++;
                    }
                    if (isHalf) {
                        contractHalf++;
                    }
                    if (cat && contractCatCounts[cat] !== undefined) {
                        contractCatCounts[cat]++;
                    }
                }
                if (e.team === consultantTeamId) {
                    if (isPresent) {
                        consultantPresent++;
                    }
                    if (isHalf) {
                        consultantHalf++;
                    }
                    if (cat && consultantCatCounts[cat] !== undefined) {
                        consultantCatCounts[cat]++;
                    }
                }
            });

            staffWorkerStats.staffPresent = staffPresent;
            staffWorkerStats.staffHalfPresent = staffHalf;
            staffWorkerStats.workerPresent = workerPresent;
            staffWorkerStats.workerHalfPresent = workerHalf;
            staffWorkerStats.contractPresent = contractPresent;
            staffWorkerStats.contractHalfPresent = contractHalf;
            staffWorkerStats.consultantPresent = consultantPresent;
            staffWorkerStats.consultantHalfPresent = consultantHalf;
        }

        // Manual Punch — category breakdown
        const manualPunchItems = model.getManualPunchEmployees();
        manualPunchItems.forEach(({ emp }) => {
            const cat = mergeCat(emp?.companyCategory);
            if (cat && manualPunchCatCounts[cat] !== undefined) {
                manualPunchCatCounts[cat]++;
            }
        });

        // New Joined — category breakdown
        const newJoinedItemsForCat = model.getNewJoinedEmployees ? model.getNewJoinedEmployees() : [];
        newJoinedItemsForCat.forEach(({ emp }) => {
            const mappedEmp = empMap[emp?.id] || emp;
            const cat = mergeCat(mappedEmp?.companyCategory);
            if (cat && newJoinedCatCounts[cat] !== undefined) {
                newJoinedCatCounts[cat]++;
            }
        });

        // Resigned — category breakdown
        const resignedItemsForCat = model.getResignedEmployees ? model.getResignedEmployees() : [];
        resignedItemsForCat.forEach(({ emp }) => {
            const mappedEmp = empMap[emp?.id] || emp;
            const cat = mergeCat(mappedEmp?.companyCategory);
            if (cat && resignedCatCounts[cat] !== undefined) {
                resignedCatCounts[cat]++;
            }
        });

        const lateInItems = model.getLateInEmployees();
        const lateInCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        lateInItems.forEach(({ emp }) => {
            const cat = mergeCat(emp?.companyCategory);
            if (cat && lateInCatCounts[cat] !== undefined) {
                lateInCatCounts[cat]++;
            }
        });

        const earlyOutItems = model.getEarlyOutEmployees();
        const earlyOutCatCounts = {
            "ON-ROLL": 0,
            "CC": 0,
            "CONTRACTOR": 0,
            "OUTSOURCE": 0
        };

        earlyOutItems.forEach(({ emp }) => {
            const cat = mergeCat(emp?.companyCategory);
            if (cat && earlyOutCatCounts[cat] !== undefined) {
                earlyOutCatCounts[cat]++;
            }
        });

        const cards = [
            {
                key: "totalHeadcount",
                label: "Total Headcount",
                val: emps.length,
                icon: "ph-users",
                cls: "",
                catCounts: totalCatCounts
            },
            {
                key: "present",
                label: "Present",
                ...countByStatusAndCat("Present"),
                icon: "ph-check-circle",
                cls: "success"
            },
            {
                key: "halfPresent",
                label: "Half Day",
                ...countByStatusAndCat("Half Present"),
                icon: "ph-circle-half",
                cls: "warning"
            },
            {
                key: "absent",
                label: "Absent",
                ...countByStatusAndCat("Absent"),
                icon: "ph-x-circle",
                cls: "danger"
            },
            {
                key: "weeklyOff",
                label: "Weekly Off",
                ...countByStatusAndCat("Weekly Off"),
                icon: "ph-calendar-x",
                cls: "info"
            },
            {
                key: "weeklyOffPresent",
                label: "WO Present",
                ...countByStatusAndCat("WO Present"),
                icon: "ph-calendar-check",
                cls: "success"
            },
            {
                key: "weeklyOffHalfPresent",
                label: "WO Half Present",
                ...countByStatusAndCat("WO Half Present"),
                icon: "ph-calendar-check",
                cls: "warning"
            },
            {
                key: "singlePunch",
                label: "Single Punch",
                ...countByStatusAndCat("Single Punch"),
                icon: "ph-lightning",
                cls: "warning"
            },
            {
                key: "manualPunch",
                label: "Manual Punch",
                val: model.getManualPunchEmployees().length,
                icon: "ph-pencil-simple",
                cls: "warning",
                catCounts: manualPunchCatCounts
            },
            {
                key: "lateIn",
                label: "Late In",
                val: lateInItems.length,
                icon: "ph-clock-afternoon",
                cls: "info",
                catCounts: lateInCatCounts
            },
            {
                key: "earlyOut",
                label: "Early Out",
                val: earlyOutItems.length,
                icon: "ph-sign-out",
                cls: "accent",
                catCounts: earlyOutCatCounts
            },
                        {
                key: "staffList",
                label: "Staff Present",
                val: (staffWorkerStats.staffPresent || 0) + (staffWorkerStats.staffHalfPresent || 0),
                icon: "ph-identification-badge",
                cls: "info",
                catCounts: staffCatCounts
            },
            {
                key: "workerList",
                label: "Workmen Present",
                val: (staffWorkerStats.workerPresent || 0) + (staffWorkerStats.workerHalfPresent || 0),
                icon: "ph-hard-hat",
                cls: "warning",
                catCounts: workerCatCounts
            },
            {
                key: "contractList",
                label: "Contract Present",
                val: (staffWorkerStats.contractPresent || 0) + (staffWorkerStats.contractHalfPresent || 0),
                icon: "ph-handshake",
                cls: "accent",
                catCounts: contractCatCounts
            },
            {
                key: "consultantList",
                label: "Consultant Present",
                val: (staffWorkerStats.consultantPresent || 0) + (staffWorkerStats.consultantHalfPresent || 0),
                icon: "ph-briefcase-metal",
                cls: "info",
                catCounts: consultantCatCounts
            },
            {
                key: "newJoined",
                label: "New Join",
                val: stats.newJoined || 0,
                icon: "ph-user-plus",
                cls: "success",
                catCounts: newJoinedCatCounts
            },
            {
                key: "resigned",
                label: "Resigned",
                val: stats.resigned || 0,
                icon: "ph-user-minus",
                cls: "danger",
                catCounts: resignedCatCounts
            }
        ];

        // ---------- HTML ----------
        return `
            <div class="summary-grid summary-grid-category">
                ${cards.map(c => {
                    const value = c.val !== undefined ? c.val : c.total;
                    return `
                        <div class="stat-card ${c.cls} ${c.key ? "stat-card-clickable" : ""}"
                            ${c.key ? `data-card-key="${c.key}"` : ""}>
                            <div class="stat-card-top">
                                <div class="stat-card-top-left">
                                    <div class="stat-icon"><i class="ph ${c.icon}"></i></div>
                                    <div class="stat-content">
                                        <span class="stat-label">${c.label}</span>
                                        <span class="stat-value">${value}</span>
                                    </div>
                                </div>
                                ${c.key ? '<i class="ph ph-caret-right stat-card-chevron"></i>' : ""}
                            </div>

                            ${c.catCounts ? `
                                <div class="stat-category-row">
                                    ${categoryOrder.map(cat => `
                                        <div class="stat-category-item" data-card-key="${c.key}" data-category="${cat}" title="View ${cat} only">
                                            <span class="cat-label">${cat}</span>
                                            <span class="cat-value">${c.catCounts[cat] || 0}</span>
                                        </div>
                                    `).join("")}
                                </div>
                            ` : ""}
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    }

    _resetJoinExitPanels(keep = null) {
        this.closeDrillDown();
        const main = document.getElementById("stat-card-drilldown");
        if (main) {
            main.style.display = "none";
            main.innerHTML = "";
        }

        const ids = [];
        if (keep !== "desig") {
            ids.push("newjoined-desig-drilldown", "resigned-desig-drilldown");
        }
        if (keep !== "breakdown") {
            ids.push("newjoined-breakdown-drilldown", "resigned-breakdown-drilldown");
        }
        ids.forEach((id) => {
            const el = document.getElementById(id);
            if (el) {
                el.innerHTML = "";
            }
        });

        const keepSel = {
            breakdown: "[data-nj-company-category],[data-nj-location],[data-nj-company],[data-res-company-category],[data-res-location],[data-res-company]",
            desig: "[data-newjoined-dept],[data-resigned-dept],[data-newjoined-desig],[data-resigned-desig]",
        }[keep];

        document.querySelectorAll(".stat-card-clickable, .stat-category-item").forEach((el) => {
            if (keepSel && el.matches(keepSel)) {
                return;
            }
            el.classList.remove("active");
        });
    }

    _normalizeJoinExitCategory(rawCat) {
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
    }

    _renderTabContent(tabId, logs, emps, empMap, filters, counts, model) {
        let content;
        
        switch (tabId) {
            case "feature":
                content = { html: "" };
                break;
            case "units":
                content = this._renderUnitsList(model);
                break;
            case "all":
                content = this._renderAll(logs, emps, empMap, filters);
                break;
            case "age":
                content = this._renderAgeWise(logs, emps, empMap, model);
                break;
            case "company":
                content = this._renderCompanyWise(logs, emps, empMap, model);
                break;
            case "dept":
                content = this._renderDeptWise(logs, emps, empMap, model);
                break;
            case "gender":
                content = this._renderGenderWise(logs, emps, empMap, model);
                break;
            case "latein":
                content = this._renderLateIn(logs, emps, empMap, model);
                break;
            case "earlyout":
                content = this._renderEarlyOut(logs, emps, empMap, model);
                break;
            case "night":
                const nightData = model.getNightShiftData();
                content = this._renderNightShift(nightData.logs, nightData.emps, nightData.empMap, model);
                break;
            case "designation":
                content = this._renderDesignationWise(logs, emps, empMap, model);
                break;
            case "shift":
                content = this._renderShiftWise(logs, emps, empMap, model);
                break;
            case "manual_punch":                           
                content = this._renderManualPunchesTab(logs, emps, empMap, model);
                break;
            case "staff":
                content = this._renderStaff(logs, emps, empMap, model);
                break;
            case "worker":
                content = this._renderWorker(logs, emps, empMap, model);
                break;
            case "resigned":
                content = this._renderJoinExitTab(model, "resigned");
                break;
            case "newjoined":
                content = this._renderJoinExitTab(model, "newjoined");
                break;
            case "special":
                content = this._renderSpecial(logs, emps, empMap, filters, model);
                break;
            case "data_quality":
                content = this._renderDataQuality(logs, emps, empMap, filters, model);
                break;
            case "designation_order":
                content = {
                    html: `
                        <div class="designation-order-container">
                            <h2 class="section-title"><i class="ph-fill ph-sliders"></i> Designations Order Settings</h2>
                            <div id="designation-order-content">
                                <div style="display:flex; align-items:center; gap:12px; padding:32px; color:#64748b;">
                                    <div class="auth-spinner" style="width:24px; height:24px; border-width:2px; border-top-color:#6366f1;"></div>
                                    <span>Loading designations data...</span>
                                </div>
                            </div>
                        </div>
                    `,
                };
                break;
            case "sort_order":
                content = {
                    html: `
                        <div class="designation-order-container">
                            <h2 class="section-title"><i class="ph-fill ph-sort-ascending"></i> Company & Department Sort Order</h2>
                            <div id="sort-order-content">
                                <div style="display:flex; align-items:center; gap:12px; padding:32px; color:#64748b;">
                                    <div class="auth-spinner" style="width:24px; height:24px; border-width:2px; border-top-color:#6366f1;"></div>
                                    <span>Loading data...</span>
                                </div>
                            </div>
                        </div>
                    `,
                };
                break;
            case "dept_designation_mapping":
                content = this._renderDeptDesignationMapping();
                break;
            case "designation_parent_mapping":
                content = this._renderDesignationParentMapping();
                break;
            case "custom_location_groups":
                content = {
                    html: `
                        <div class="designation-order-container">
                            <h2 class="section-title">
                                <i class="ph-fill ph-map-pinned"></i>
                                Custom Location Groups
                            </h2>

                            <div id="custom-location-groups-content">
                                <div style="display:flex; align-items:center; gap:12px; padding:32px; color:#64748b;">
                                    <div class="auth-spinner" style="width:24px; height:24px; border-width:2px; border-top-color:#6366f1;"></div>
                                    <span>Loading custom location groups...</span>
                                </div>
                            </div>
                        </div>
                    `,
                };
                break;           
            case "dept_group_mapping":
                content = this._renderDeptGroupMappingPage();
                break;
            case "designation_families":
                content = {
                    html: `
                        <div class="designation-order-container">
                            <h2 class="section-title"><i class="ph-fill ph-cards"></i> Designation Families</h2>
                            <div id="designation-families-content">
                                <div style="display:flex; align-items:center; gap:12px; padding:32px; color:#64748b;">
                                    <div class="auth-spinner" style="width:24px; height:24px; border-width:2px; border-top-color:#6366f1;"></div>
                                    <span>Loading designation families...</span>
                                </div>
                            </div>
                        </div>
                    `,
                };
                break;
            default:
                content = { html: "<p></p>" };
        }

        this._lastTabContent = content;
        return typeof content === "object" ? content.html : content;
    }


    _initChartRendering(tabId, logs, emps, empMap, filters, counts, model, renderToken) {
        if (tabId === "units") {
            if (!model.state.subAdminList) {
                model.fetchSubAdmins();
            }
            return;
        }
        if (tabId === "designation_order") {
            this._initDesignationOrderTab(model);
            return;
        }
        if (tabId === "sort_order") {
            setTimeout(() => this._initSortOrderTab(model), 50);
            return;
        }
        if (tabId === "designation_families") {
            this._initDesignationFamiliesTab(model);
            return;
        }
        if (tabId === "dept_designation_mapping") {
            setTimeout(() => this._initDeptDesignationMappingTab(model), 50);
            return;
        }
        if (tabId === "designation_parent_mapping") {
            setTimeout(() => this._initDesignationParentMappingTab(model), 50);
            return;
        }
        if (tabId === "custom_location_groups") {
            setTimeout(() => this._initCustomLocationGroupsTab(model), 50);
            return;
        }
        if (tabId === "dept_group_mapping") {
            setTimeout(() => this._initDeptGroupMappingTab(model), 50);
            return;
        }

        const content = this._lastTabContent;

        if (content && typeof content.renderCharts === "function") {
            this._waitForLayout(renderToken, () => {
                console.log("Rendering Tab:", tabId);
                try {
                    content.renderCharts();
                } catch (e) {
                    console.error("Chart Error:", e);
                }
            });
        }
    }


    _waitForLayout(renderToken, callback, attempts = 0) {
        if (renderToken !== this._renderToken) {
            return;
        }

        const card = this.app.querySelector(".tab-pane-container .chart-card");

        if (!card) {
            requestAnimationFrame(callback);
            return;
        }

        const ready = card.offsetWidth > 0 && card.offsetHeight > 0;

        if (ready || attempts > 30) {
            requestAnimationFrame(() => requestAnimationFrame(callback));
            return;
        }

        setTimeout(() => {
            this._waitForLayout(renderToken, callback, attempts + 1);
        }, 30);
    }


    _restoreFilterValues(filters) {
        const fields = ["company", "dept", "shift", "location"];
        fields.forEach((f) => {
            const el = document.getElementById("f-" + f);
            if (el) {
                el.value = filters[f];
            }
        });
    }


    bindSwitchTab(handler) {
        if (this._tabClickHandler) {
            this.app.removeEventListener("click", this._tabClickHandler);
        }
        this._tabClickHandler = (event) => {
            const navItem = event.target.closest(".nav-item");
            if (navItem && navItem.dataset.tab) {
                handler(navItem.dataset.tab);
            }
        };
        this.app.addEventListener("click", this._tabClickHandler);
    }


    bindApplyFilters(handler) {
        if (this._applyFilterHandler) {
            this.app.removeEventListener("click", this._applyFilterHandler);
        }

        this._applyFilterHandler = (event) => {
            if (event.target.closest("#btn-apply-filters")) {
                const dateFrom = document.getElementById("f-from").value;
                const dateTo   = document.getElementById("f-to").value;

                if (dateFrom && dateTo) {
                    const from = new Date(dateFrom + "T00:00:00");
                    const to   = new Date(dateTo + "T00:00:00");
                    const days = Math.floor((to - from) / (1000 * 60 * 60 * 24)) + 1;

                    if (days > 31) {
                        alert("You cannot filter more than 31 days.\nA larger date range can make the website slow.");
                        return;
                    }
                }

                const subEl = document.getElementById("f-subadmin");

                handler({
                    dateFrom: dateFrom,
                    dateTo: dateTo,
                    company: document.getElementById("f-company").value,
                    dept: document.getElementById("f-dept").value,
                    shift: document.getElementById("f-shift").value,
                    location: document.getElementById("f-location").value,
                    subadminUserId: subEl ? (subEl.value || null) : null,
                });
            }
        };

        this.app.addEventListener("click", this._applyFilterHandler);
    }


    bindRefreshData(handler) {
        if (this._refreshHandler) {
            this.app.removeEventListener("click", this._refreshHandler);
        }
        this._refreshHandler = (event) => {
            if (event.target.closest("#btn-refresh-data")) {
                handler();
            }
        };
        this.app.addEventListener("click", this._refreshHandler);
    }


    bindResetFilters(handler) {
        if (this._resetHandler) {
            this.app.removeEventListener("click", this._resetHandler);
        }
        this._resetHandler = (event) => {
            if (event.target.closest("#btn-reset-filters")) {
                handler();
            }
        };
        this.app.addEventListener("click", this._resetHandler);
    }


    bindSubAdminChange(handler) {
        if (this._subAdminChangeHandler) {
            this.app.removeEventListener("change", this._subAdminChangeHandler);
        }
        this._subAdminChangeHandler = (event) => {
            if (event.target && event.target.id === "f-subadmin") {
                handler(event.target.value);
            }
        };
        this.app.addEventListener("change", this._subAdminChangeHandler);
    }


    showOverlay(message) {
        const overlay = document.getElementById("auth-check-overlay");
        if (overlay) {
            overlay.style.display = "flex";
            overlay.classList.remove("hidden");
            overlay.querySelector("p").innerText = message;
        }
    }


    hideOverlay() {
        const overlay = document.getElementById("auth-check-overlay");
        if (overlay) {
            overlay.classList.add("hidden");
            setTimeout(() => {
                overlay.style.display = "none";
            }, 400);
        }
    }

    
    _commonCols(emp) {
        const d = (v) => (v ? this._formatDate(v) : "");
        return {
            "Employee Code": emp?.code ?? "",
            "Employee Name": emp?.name ?? "",
            "Company": emp?.company ?? "",
            "Department": emp?.dept ?? "",
            "Designation": emp?.designation ?? "",
            "Location": emp?.location ?? "",
            "DOB": d(emp?.dobRaw),
            "DOJ": d(emp?.doj),
            "DOR": d(emp?.dor),
            "Age": emp?.dobRaw ? this._calculateAge(emp.dobRaw) : "",
            "Gender": emp?.gender ?? "",
        };
    }


    exportExcel(data, filename) {
        if (!window.XLSX) {
            console.error("SheetJS not loaded");
            return;
        }

        const cleanData = data.map((row) => {
            const cleaned = {};
            Object.keys(row).forEach((key) => {
                let val = row[key];
                if (typeof val === "string") {
                    val = val.replace(/\u00A0/g, "").replace(/\r/g, "").replace(/\n/g, "").replace(/\t/g, "").trim().replace(/\s+/g, " ");

                    const isCodeColumn = key.toLowerCase() === "code" || key.toLowerCase() === "employee code";
                    const isPureDigits = /^\d+$/.test(val);
                    const hasLeadingZero = val.length > 1 && val[0] === "0";

                    if (isCodeColumn && isPureDigits && !hasLeadingZero) {
                        val = Number(val);
                    }
                }
                cleaned[key] = val;
            });
            return cleaned;
        });

        const ws = XLSX.utils.json_to_sheet(cleanData);

        const wb = XLSX.utils.book_new();

        wb.Workbook = {
            CalcPr: {
                calcMode: "auto",
                fullCalcOnLoad: true,
                forceFullCalc: true
            }
        };

        XLSX.utils.book_append_sheet(wb, ws, "Report");
        XLSX.writeFile(wb, `${filename}.xlsx`);
    }


    downloadFullExcel() {
        const items = this._statCardFullItems || [];
        if (!items.length) {
            return;
        }
        const exportData = items.map(({ emp }) => ({
            ...this._commonCols(emp),
            TeamName: emp?.teamName,
            ShiftGroup: emp?.shiftGroupName,
            Shift: emp?.shift,
        }));
        this.exportExcel(exportData, this._statCardFullExportName || "full-export");
    }


    _countBy(arr, keyFn) {
        const out = {};
        arr.forEach((x) => {
            const k = keyFn(x);
            out[k] = (out[k] || 0) + 1;
        });
        return out;
    }


    _getDateRange(dateFrom, dateTo) {
        const dates = [];
        const [fy, fm, fd] = dateFrom.split("-").map(Number);
        const [ty, tm, td] = dateTo.split("-").map(Number);

        let cur = new Date(Date.UTC(fy, fm - 1, fd));
        const end = new Date(Date.UTC(ty, tm - 1, td));

        while (cur <= end) {
            dates.push(cur.toISOString().slice(0, 10));
            cur.setUTCDate(cur.getUTCDate() + 1);
        }
        return dates;
    }


    _buildEmployeeDayLogs(emps, logs, dateFrom, dateTo) {
        const logMap = {};
        logs.forEach((l) => {
            const key = l.empId + "_" + l.date;
            const existing = logMap[key];
            if (!existing || parseFloat(l.present) > parseFloat(existing.present)) {
                logMap[key] = l;
            }
        });

        const dates = this._getDateRange(dateFrom, dateTo);
        const result = [];

        const singlePunchKeys = window.AppController && AppController.model ? AppController.model.state.data.singlePunchKeys || new Set() : new Set();
        const singlePunchData = window.AppController && AppController.model ? AppController.model.state.data.singlePunchData || {} : {};

        emps.forEach((e) => {
            const doj = e.doj ? String(e.doj).slice(0, 10) : null;
            const dor = e.dor ? String(e.dor).slice(0, 10) : null;

            dates.forEach((date) => {
                if (!doj || doj > date) {
                    return;
                }     
                if (dor && dor < date) {
                    return;
                }      
                const key = e.id + "_" + date;
                const log = logMap[key];
                if (singlePunchKeys.has(key)) {
                    const punchInfo = singlePunchData[key] || {};
                    result.push({
                        empId: e.id,
                        date: date,
                        inTime: punchInfo.direction === "in" ? punchInfo.time : (log ? log.inTime : null),
                        outTime: punchInfo.direction === "out" ? punchInfo.time : (log ? log.outTime : null),
                        status: "Single Punch",
                        detailedStatus: "Single Punch",
                        detailedStatusCode: "SP",
                        present: 0,
                        absent: 0,
                        weeklyOff: 0,
                        hoursWorked: log ? (log.hoursWorked || 0) : 0,
                        lateBy: 0,
                        earlyBy: 0,
                        shiftId: (log ? log.shiftId : e.shiftId) || null,
                        shiftName: (log && log.shiftName) || e.shift || "No Shift",
                        shiftStart: punchInfo.shiftStart || (log ? log.shiftStart : null),
                        shiftEnd: punchInfo.shiftEnd || (log ? log.shiftEnd : null),
                    });
                } else if (log) {
                    result.push(log);
                } else {
                    result.push({
                        empId: e.id,
                        date: date,
                        inTime: null,
                        outTime: null,
                        status: "Absent",
                        detailedStatus: "Absent",
                        detailedStatusCode: "A",
                        present: 0,
                        absent: 1,
                        weeklyOff: 0,
                        holiday: 0,
                        isOnLeave: 0,
                        hoursWorked: 0,
                        lateBy: 0,
                        earlyBy: 0,
                        missedInPunch: 0,
                        missedOutPunch: 0,
                        shiftStart: e.shiftStart || null,
                        shiftEnd: e.shiftEnd || null,
                        shiftGroupName: e.shiftGroupName || null,
                        shiftName: e.shift || "No Shift",
                    });
                }
            });
        });

        // Check duplicate employee-date records
        const duplicateMap = {};

        result.forEach(r => {
            const key = r.empId + "_" + r.date;
            duplicateMap[key] = (duplicateMap[key] || 0) + 1;
        });

        let duplicateCount = 0;

        Object.keys(duplicateMap).forEach(key => {
            if (duplicateMap[key] > 1) {
                duplicateCount++;
            }
        });

        // Count Present/Half Present records
        const presentRecords = result.filter(r => this._matchesStatus(r, "Present") || this._matchesStatus(r, "Half Present"));


        // ===== ADD FROM HERE =====

        // Count each status separately
        const statusCounts = {};

        presentRecords.forEach(r => {
            const status = r.status || "No Status";
            statusCounts[status] = (statusCounts[status] || 0) + 1;
        });

        return result;
    }


    _buildShiftStatsLogs(emps, logs, dateFrom, dateTo) {
       const logMap = {};
        logs.forEach((l) => {
            const key = `${l.empId}_${l.date}`;
            const existing = logMap[key];

            if (!existing || Number(l.present) > Number(existing.present)) {
                logMap[key] = l;
            }
        });

        const dates = this._getDateRange(dateFrom, dateTo);
        const result = [];

        const singlePunchKeys = window.AppController?.model?.state?.data?.singlePunchKeys || new Set();
        const singlePunchData = window.AppController?.model?.state?.data?.singlePunchData || {};

        emps.forEach((emp) => {
            const doj = emp.doj ? String(emp.doj).slice(0, 10) : null;
            const dor = emp.dor ? String(emp.dor).slice(0, 10) : null;

            dates.forEach((date) => {
                if (!doj || doj > date) {
                    return;
                }
                if (dor && dor < date) {
                    return;
                }

                const key = `${emp.id}_${date}`;
                const log = logMap[key];

                if (singlePunchKeys.has(key)) {
                    const punch = singlePunchData[key] || {};
                    result.push({
                        empId: emp.id,
                        date,
                        inTime: punch.direction === "in" ? punch.time : log?.inTime || null,
                        outTime: punch.direction === "out" ? punch.time : log?.outTime || null,
                        status: "Single Punch",
                        detailedStatus: "Single Punch",
                        detailedStatusCode: "SP",
                        present: 0,
                        absent: 0,
                        weeklyOff: 0,
                        holiday: 0,
                        isOnLeave: 0,
                        hoursWorked: log?.hoursWorked || 0,
                        lateBy: 0,
                        earlyBy: 0,
                        shiftId: log?.shiftId ?? emp.shiftId ?? null,
                        shiftName: log?.shiftName ?? emp.shift ?? "No Shift",
                        shiftGroupName: log?.shiftGroupName ?? emp.shiftGroupName ?? "",
                        shiftStart: punch.shiftStart ?? log?.shiftStart ?? emp.shiftStart ?? null,
                        shiftEnd: punch.shiftEnd ?? log?.shiftEnd ?? emp.shiftEnd ?? null,
                    });

                    return;
                }

                if (log) {
                    result.push({
                        ...log,
                        shiftId: log.shiftId ?? emp.shiftId ?? null,
                        shiftName: log.shiftName ?? emp.shift ?? "No Shift",
                        shiftGroupName: log.shiftGroupName ?? emp.shiftGroupName ?? "",
                        shiftStart: log.shiftStart ?? emp.shiftStart ?? null,
                        shiftEnd: log.shiftEnd ?? emp.shiftEnd ?? null,
                    });

                    return;
                }

                result.push({
                    empId: emp.id,
                    date,
                    inTime: null,
                    outTime: null,
                    status: "Absent",
                    detailedStatus: "Absent",
                    detailedStatusCode: "A",
                    present: 0,
                    absent: 1,
                    weeklyOff: 0,
                    holiday: 0,
                    isOnLeave: 0,
                    hoursWorked: 0,
                    lateBy: 0,
                    earlyBy: 0,
                    missedInPunch: 0,
                    missedOutPunch: 0,
                    shiftId: emp.shiftId ?? null,
                    shiftName: emp.shift ?? "No Shift",
                    shiftGroupName: emp.shiftGroupName ?? "",
                    shiftStart: emp.shiftStart ?? null,
                    shiftEnd: emp.shiftEnd ?? null,
                });
            });
        });

        const duplicateMap = {};
        result.forEach((r) => {
            const key = `${r.empId}_${r.date}`;
            duplicateMap[key] = (duplicateMap[key] || 0) + 1;
        });

        const duplicateCount = Object.values(duplicateMap).filter(c => c > 1).length;

        console.log("Shift Stats Logs:", result.length);
        console.log("Duplicate Employee-Date:", duplicateCount);

        return result;
    }


    _computeGroupedDayStats(emps, logs, dateFrom, dateTo, groupKeyFn) {
        const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);
        const empGroupMap = {};
        emps.forEach((e) => { empGroupMap[e.id] = groupKeyFn(e); });

        const groups = {};
        emps.forEach((e) => {
            const g = groupKeyFn(e);
            if (!groups[g]) {
                groups[g] = {
                    total: 0, present: 0, halfPresent: 0, weeklyOffPresent: 0,
                    weeklyOffHalfPresent: 0, weeklyOff: 0, holiday: 0, leave: 0,
                    absent: 0, singlePunch: 0   // ← ADD
                };
            }
        });

        dayLogs.forEach((log) => {
            const g = empGroupMap[log.empId];
            if (g === undefined) {
                return;
            }
            groups[g].total++;

            if (log.status === "Single Punch") {
                groups[g].singlePunch++;
                return;
            }

            const code = (log.detailedStatusCode || "").toUpperCase().trim();
            const isWeeklyOff = parseInt(log.weeklyOff ?? 0) === 1;

            switch (code) {
                case "D.P":
                    groups[g].present++;
                    break;

                case "P":
                    groups[g].present++;
                    break;

                case "½PLD":
                case "L_CL":
                case "½PCL":
                case "½PLD(HO)":
                    groups[g].halfPresent++;
                    break;

                case "WO":
                    groups[g].weeklyOff++;
                    break;

                case "WOP":
                    isWeeklyOff ? groups[g].weeklyOffPresent++ : groups[g].present++;
                    break;

                case "½PLD(WO)":
                    isWeeklyOff ? groups[g].weeklyOffHalfPresent++ : groups[g].halfPresent++;
                    break;

                case "A":
                case "ALD":
                case "WOA":
                default:
                    groups[g].absent++;
                    break;
            }
        });

        return groups;
    }


    _chartCard(id, icon, iconClass, title, hint) {
        return `
            <div class="chart-card">
                <div class="chart-card-header">
                    <div class="chart-card-title">
                        <div class="chart-card-icon ${iconClass || "violet"}">${icon}</div>
                        <h3>${title}</h3>
                    </div>
                    ${hint ? `<span class="chart-card-drill">🖱 ${hint}</span>` : ""}
                </div>
                <div class="chart-body"><div id="${id}"></div></div>
            </div>
        `;
    }

    
    _tableHTML(id, headers, rows, exportName, startIndex = 0) {
        const ths = `<th class="sr-col">Sr No</th>` + headers.map((h) => `<th>${h}</th>`).join("");

        const trs = rows.map((r, index) => `
            <tr>
                <td class="sr-col">${startIndex + index + 1}</td>
                ${r.map((c) => `<td>${c}</td>`).join("")}
            </tr>
        `,).join("");

        return `
            <div id="main-table-wrap">
                <div class="table-wrap">
                    <div class="table-header">
                        <h3>📄 Detail Records</h3>
                        <div class="table-actions">
                            <button class="btn-tbl btn-tbl-excel" onclick="AppController.view.exportExcel(AppController.view._lastData['${exportName}'], '${exportName}')">
                                ↓ Excel
                            </button>
                         <button class="btn-tbl btn-tbl-pdf" onclick="AppController.view.exportPDF('${exportName}')">
                                ↓ PDF
                            </button>
                        </div>
                    </div>
                    <div style="overflow-x:auto">
                        <table class="data-table" id="${id}">
                            <thead><tr>${ths}</tr></thead>
                            <tbody>${trs}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }


    _renderDrillDown(logs, title, empMap, page = 1) {
        logs = [...logs].sort((a, b) => {
            const ageA = this._getAgeSortValue((empMap[a.empId] || {}).dobRaw);
            const ageB = this._getAgeSortValue((empMap[b.empId] || {}).dobRaw);
            return ageB - ageA;
        });

        this._currentDrillLogs = logs;
        this._currentDrillTitle = title;
        this._currentDrillEmpMap = empMap;

        const container = document.getElementById("drilldown-table");
        if (!container) {
            return;
        }

        const mainWrap = document.getElementById("main-table-wrap");
        if (mainWrap) {
            mainWrap.style.display = "none";
        }

        if (!logs || logs.length === 0) {
            container.innerHTML = `
                <div class="drilldown-box">
                    <div class="drilldown-header">
                        <span class="drilldown-title">🔍 ${title}</span>
                        <div class="drilldown-btn-group">
                            <button class="btn-drill btn-drill-back" onclick="AppController.view.closeDrillDown()">
                                ← Back
                            </button>
                        </div>
                    </div>
                    <p style="padding:32px; color:#6b7280;">No records found.</p>
                </div>
            `;
            return;
        }

        const pageSize = 25;
        const currentPage = page;
        const totalPages = Math.ceil(logs.length / pageSize);
        const pageLogs = logs.slice((currentPage - 1) * pageSize, currentPage * pageSize,);

        const rows = pageLogs.map((l, index) => {
            const e = empMap[l.empId] || {};
            return `
                <tr>
                    <td>${(currentPage - 1) * pageSize + index + 1}</td>
                    <td><b>${e.code || "–"}</b></td>
                    <td>${e.name || "–"}</td>
                    <td>${e.gender || "–"}</td>
                    <td>${e.company || "–"}</td>
                    <td>${e.dept || "–"}</td>
                    <td>${e.designation || "–"}</td>
                    <td>${this._formatDate(l.date)}</td>
                    <td>${this._calculateAge(e.dobRaw)}</td>
                    <td>${e.shiftGroupName || "–"}</td>
                    <td>${l.shiftName || e.shift || "–"}</td>
                    <td>${l.inTime || "–"}</td>
                    <td>${l.outTime || "–"}</td>
                    <td>${l.status || "–"}</td>
                    <td>${this._actionViewLink(l, e, l.date)}</td>
                </tr>
            `;
        }).join("");

        this._drillData = logs.map((l) => {
            const e = empMap[l.empId] || {};
            return {
                ...this._commonCols(e),
                TeamName: e.teamName,
                ShiftGroup: e.shiftGroupName || "",
                Shift: l.shiftName || e.shift,
                ShiftStart: l.shiftStart || "",
                ShiftEnd: l.shiftEnd || "",
                Date: this._formatDate(l.date),
                In: l.inTime,
                Out: l.outTime,
                Hours: l.hoursWorked,
                Late: (l.lateBy || 0) > 0 ? "Yes" : "No",
                Early: (l.earlyBy || 0) > 0 ? "Yes" : "No",
                Status: l.status,
                DetailedStatus: l.detailedStatus,
            };
        });

        let pageButtons = "";
        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, currentPage + 2);
        for (let i = startPage; i <= endPage; i++) {
            pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}"
                    onclick="AppController.view._renderDrillDown(
                        AppController.view._currentDrillLogs,
                        AppController.view._currentDrillTitle,
                        AppController.view._currentDrillEmpMap,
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
                        <small>${logs.length} records</small>
                    </div>
                    <div class="drilldown-btn-group">
                        <button class="btn-drill btn-drill-excel"
                            onclick="AppController.view.exportExcel(AppController.view._drillData, 'drilldown')">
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
                        <thead>
                            <tr>
                                <th>Sr.No</th>
                                <th>Code</th>
                                <th>Name</th>
                                <th>Gender</th>
                                <th>Company</th>
                                <th>Department</th>
                                <th>Designation</th>
                                <th>Attendance Date</th>
                                <th>Age</th>
                                <th>Shift Group</th>
                                <th>Shift</th>
                                <th>In Time</th>
                                <th>Out Time</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>

                <div class="pagination-bar">
                    <div class="pagination-text">
                        Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, logs.length)} of ${logs.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                    </div>
                    <div class="pagination-buttons">
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderDrillDown(AppController.view._currentDrillLogs,AppController.view._currentDrillTitle,AppController.view._currentDrillEmpMap,1)">
                            «
                        </button>
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderDrillDown(AppController.view._currentDrillLogs,AppController.view._currentDrillTitle,AppController.view._currentDrillEmpMap,${currentPage - 1})">
                            ‹
                        </button>
                        ${pageButtons}
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderDrillDown(AppController.view._currentDrillLogs,AppController.view._currentDrillTitle,AppController.view._currentDrillEmpMap,${currentPage + 1})">
                            ›
                        </button>
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderDrillDown(AppController.view._currentDrillLogs,AppController.view._currentDrillTitle,AppController.view._currentDrillEmpMap,${totalPages})">
                            »
                        </button>
                    </div>
                </div>

            </div>
        `;

        container.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    
    closeDrillDown() {
        const d = document.getElementById("drilldown-table");
        if (d) {
            d.innerHTML = "";
        }
        const m = document.getElementById("main-table-wrap");
        if (m) {
            m.style.display = "";
        }
    }

    _escapeAttr(str) {
        return String(str).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    _computeNiceAxis(maxValue, tickCount = 4) {
        if (maxValue <= 0) {
            return { ticks: [0, 1], niceMax: 1 };
        }

        const rawStep = maxValue / tickCount;
        const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
        const norm = rawStep / mag;

        let niceNorm;
        if (norm <= 1) {
            niceNorm = 1;
        } else if (norm <= 2) {
            niceNorm = 2;
        } else if (norm <= 5) {
            niceNorm = 5;
        } else {
            niceNorm = 10;
        }

        const step = niceNorm * mag;
        const niceMax = Math.ceil(maxValue / step) * step;

        const ticks = [];
        for (let v = 0; v <= niceMax + 1e-9; v += step) {
            ticks.push(Math.round(v));
        }

        return { ticks, niceMax: niceMax || 1 };
    }

    
    _matchesStatus(log, seriesName) {
        if (log.status === "Single Punch") {
            return seriesName === "Single Punch";
        }

        const bucketMap = {
            present: "Present",
            weeklyOffPresent: "WO Present",
            halfPresent: "Half Present",
            weeklyOffHalfPresent: "WO Half Present",
            weeklyOff: "Weekly Off",
            singlePunch: "Single Punch",
            absent: "Absent",
        };

        const bucket = log.displayStatus ? (bucketMap[log.displayStatus] || "Absent") : this._deriveDisplayStatusFromCode(log);

        return seriesName === bucket;
    }


    _getDisplayStatus(log) {
        if (log.status === "Single Punch") {
            return "Single Punch";
        }

        const bucketMap = {
            present: "Present",
            weeklyOffPresent: "WO Present",
            halfPresent: "Half Present",
            weeklyOffHalfPresent: "WO Half Present",
            weeklyOff: "Weekly Off",
            singlePunch: "Single Punch",
            absent: "Absent",
        };

        return log.displayStatus ? (bucketMap[log.displayStatus] || "Absent") : this._deriveDisplayStatusFromCode(log);
    }


    _deriveDisplayStatusFromCode(log) {
        const code = (log.detailedStatusCode || "").toUpperCase().trim();
        const isWeeklyOff = parseInt(log.weeklyOff ?? 0) === 1;

        switch (code) {
            case "D.P":
            case "P":
                return "Present";
            case "½PLD":
            case "L_CL":
            case "½PCL":
            case "½PLD(HO)":
                return "Half Present";
            case "WO":
                return "Weekly Off";
            case "WOP":
                return isWeeklyOff ? "WO Present" : "Present";
            case "½PLD(WO)":
                return isWeeklyOff ? "WO Half Present" : "Half Present";
            case "A":
            case "ALD":
            case "WOA":
            default:
                return "Absent";
        }
    }


    _getDisplayStatus(log) {
        if (log.status === "Single Punch") {
            return "Single Punch";
        }

        const code = (log.detailedStatusCode || "").toUpperCase().trim();
        const isWeeklyOff = parseInt(log.weeklyOff ?? 0) === 1;

        switch (code) {
            case "D.P":
                    return "Present";

            case "P":
                return "Present";

            case "½PLD":
            case "L_CL":
            case "½PCL":
            case "½PLD(HO)":
                return "Half Present";

            case "WO":
                return "Weekly Off";

            case "WOP":
                return isWeeklyOff ? "WO Present" : "Present";

            case "½PLD(WO)":
                return isWeeklyOff ? "WO Half Present" : "Half Present";

            case "A":
            case "ALD":
            case "WOA":
            default:
                return "Absent";
        }
    }

    
    _fmtMins(mins) {
        const m = parseInt(mins) || 0;
        if (m <= 0) {
            return "-";
        }
        if (m < 60) {
            return `${m}m`;
        }

        return `${Math.floor(m / 60)}h ${m % 60}m`;
    }

    
    _formatDate(dateStr) {
        if (!dateStr) {
            return "-";
        }
        try {
            const [year, month, day] = dateStr.split("-");
            const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
            const monthIndex = parseInt(month) - 1;
            if (monthIndex < 0 || monthIndex > 11) {
                return dateStr;
            }
            return `${day}-${monthNames[monthIndex]}-${year}`;
        } catch (e) {
            return dateStr;
        }
    }

    
    _calculateAge(dobStr) {                        
        if (!dobStr) {
            return "-";
        }
        const dob = new Date(dobStr);
        if (isNaN(dob.getTime())) {
            return "-";
        }
        const today = new Date();
        let age = today.getFullYear() - dob.getFullYear();
        const m = today.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
            age--;
        }
        return age;
    }

    
    _getSeverityStyle(count) {
        if (count < this.LATE_THRESHOLD) {
            return "";
        }
        const intensity = Math.min((count - this.LATE_THRESHOLD + 1) / 8, 1);
        const alpha = (0.12 + intensity * 0.6).toFixed(2);
        return `background: rgba(244,63,94,${alpha});`;
    }

    
    _buildPaginatedTable(rows, headers, page, pageSize, tableId, reRenderFnName) {
        const currentPage = page;
        const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
        const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize,);
        const colCount = headers.length;

        const trs = pageRows.map((r) => `
            <tr>${r.map((c) =>
                `<td>${c}</td>`,).join("")}
            </tr>`,).join("") || `
            <tr>
                <td colspan="${colCount}">None</td>
            </tr>
        `;

        let pageButtons = "";
        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, currentPage + 2);
        for (let i = startPage; i <= endPage; i++) {
            pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}"
                    onclick="AppController.view.${reRenderFnName}(${i})">
                    ${i}
                </button>
            `;
        }

        return `
            <table class="data-table" id="${tableId}">
                <thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
                <tbody>${trs}</tbody>
            </table>
            <div class="pagination-bar">
                <div class="pagination-text">
                    Showing ${rows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, rows.length)} of ${rows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                </div>
                <div class="pagination-buttons">
                    <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view.${reRenderFnName}(1)">«</button>
                    <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view.${reRenderFnName}(${currentPage - 1})">‹</button>
                    ${pageButtons}
                    <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view.${reRenderFnName}(${currentPage + 1})">›</button>
                    <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view.${reRenderFnName}(${totalPages})">»</button>
                </div>
            </div>
        `;
    }


    exportPDF(exportName) {
        const data = this._lastData[exportName];
        if (!data || !data.length) {
            alert("No data found");
            return;
        }
        const pdf = new jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
        const headers = ["Sr No", ...Object.keys(data[0])];
        const rows = data.map((row, index) => [
            index + 1,
            ...Object.values(row).map(value => {
                if (value === null || value === undefined) {
                    return "";
                }
                return String(value).replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ");
            })
        ]);
        pdf.autoTable({
            head: [headers], body: rows, startY: 15,
            styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
            headStyles: { fillColor: [52, 73, 94], textColor: 255 },
            theme: "grid",
            margin: { left: 5, right: 5 }
        });
        pdf.save(`${exportName}.pdf`);
    }


    bindStatCardClick(handler) {
        this.app.addEventListener("click", (event) => {
            if (event.target.closest(".stat-category-item")) {
                return;
            }
            const card = event.target.closest(".stat-card-clickable");
            if (!card) {
                return;
            }
            const key = card.dataset.cardKey;
            if (!key) {
                return;
            }

            if (key === "presentHeadcount") {
                return;
            }
            if (key === "zeroPunches") {
                return;
            }
            if (key === "punches1to5") {
                return;
            }
            if (key === "punches6to10") {
                return;
            }

            const wasActive = card.classList.contains("active");
            if (key === "newJoined" || key === "resigned") {
                this._resetJoinExitPanels();
            }
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            if (wasActive) {
                this._closeStatCardDrilldown();
            } else {
                card.classList.add("active");
                handler(key);
            }
        });
    }

    
    _renderStatCardDrilldown(key, items, page = 1, containerId = "stat-card-drilldown", closeHandler = "AppController.view._closeStatCardDrilldown()", fullItems = null, fullExportName = null, dashboardPath = null) {
        // Required and Gap render their own inline breakdown outside this employee list.
        if (containerId === "stat-card-drilldown" && this.app.querySelector(".dashboard-card-groups")) {
            this._openDashboardEmployeePopup(dashboardPath || this._dashboardEmployeeContext(key));
            containerId = "designation-popup-table";
            closeHandler = "AppController.view._closeDashboardEmployeePopup()";
        }
        const dashboardPopup = containerId === "designation-popup-table";
        this._statCardKey = key;
        this._statCardItems = items;
        this._statCardFullItems = fullItems;
        this._statCardFullExportName = fullExportName || (key + "-all-locations");

        const panel = document.getElementById(containerId);

        if (!panel) {
            return;
        }

        const titleMap = {
            totalHeadcount: "👥 All Employees",
            present: "✅ Present Employees",
            halfPresent: "½ Half Day Employees",
            weeklyOff: "📅 Weekly Off Employees",
            absent: "❌ Absent Employees",
            resigned: "👤 Resigned Employees",
            newJoined: "🆕 New Joined Employees",
            singlePunch: "⚡ Single Punch Employees",
            manualPunch: "✏️ Manual Punch Employees",
            manualIn: "✏️ Manual In Employees",
            manualOut: "✏️ Manual Out Employees",
            manualInOut: "✏️ Manual In-Out Employees",
            lateIn: "🕐 Late In Employees",
            earlyOut: "🚪 Early Out Employees",
            staffList: "👔 Staff Employees",
            workerList: "🔧 Workmen Employees",
            contractList: "🤝 Contract Employees",
            consultantList: "💼 Consultant Employees",
            avgHours: "⏱️ Avg Hours Records",
            avgHoursDept: "⏱️ Avg Hours Records",
            avgHoursGender: "⏱️ Avg Hours Records",
            avgHoursShift: "⏱️ Avg Hours Records",
            avgHoursStaff: "⏱️ Avg Hours Records",
            avgHoursWorker: "⏱️ Avg Hours Records",
            presentHeadcount: "✅ Present + Half Present Employees",
            weeklyOffPresent: "📅✅ Weekly Off Present Employees",
            weeklyOffHalfPresent: "📅½ Weekly Off Half Present Employees",
            zeroPunches: "🚫 0 Punches Employees",
            punches1to5: "1️⃣ 1-5 Punches Employees",
            punches6to10: "🔢 6-10 Punches Employees",
        };

        const isResignedOnly = key === "resigned";
        const isAgeGroup = key.startsWith("ageGroup_");
        const isCompany = key.startsWith("company_");
        const isDeptSummary = key.startsWith("deptSummary_");
        const isGenderSummary = key.startsWith("genderSummary_");
        const isShiftSummary = key.startsWith("shiftSummary_");
        const isStaffSummary = key.startsWith("staffSummary_");
        const isWorkerSummary = key.startsWith("workerSummary_");
        const isDashboardDesig = key.startsWith("dashboardDesig_");
        const isManualPunchShift = key.startsWith("manualPunchShift_");
        const isManualPunchAll = key === "manualPunchAll";
        const isCompanyLocation = key.startsWith("companyLocation_");
        const isAvailableLocation = key.startsWith("availableLocation_");
        const isAgeLocation = key.startsWith("ageLocation_");
        const isGenderLocation = key.startsWith("genderLocation_");
        const isCategoryCompany = key.startsWith("categoryCompany_");
        const isDashboardDept = key.startsWith("dashboardDept_");
        const isDashboardFamily = key.startsWith("dashboardFamily_") || key.startsWith("desigFamily_");
        const isWorkforceLocation = key.startsWith("staffList_") || key.startsWith("workerList_") || key.startsWith("contractList_") || key.startsWith("consultantList_") || key.startsWith("workforce");
        const isNewJoinedOnly = key === "newJoined";
        
        const isNewJoinedRelated = key === "newJoined" || key.startsWith("njBreakdown_") || key.startsWith("newjoinedDesig_") || key.startsWith("njDept_");
        const isResignedRelated  = key.startsWith("resBreakdown_") || key.startsWith("resignedDesig_") || key.startsWith("resDept_");
        const isJoinExitRelated = isNewJoinedRelated || isResignedRelated;
        
        const isStaffList = key === "staffList";
        const isWorkerList = key === "workerList";
        const isContractList = key === "contractList";
        const isConsultantList = key === "consultantList";
        const isTotalHeadcount = key === "totalHeadcount";
        const isHalfPresent = key === "halfPresent";
        const isWeeklyOff = key === "weeklyOff";

        const isDashboardMode = dashboardPopup || (items.length > 0 && items[0].log === null && !isResignedOnly && !isNewJoinedOnly && !isJoinExitRelated);

        if (isDashboardMode || isAgeGroup) {
            items = [...items].sort((a, b) => {
                const ageA = this._getAgeSortValue(a.emp?.dobRaw);
                const ageB = this._getAgeSortValue(b.emp?.dobRaw);
                return ageB - ageA;
            });

            this._statCardItems = items; 
        }

        const pageSize = 10;
        const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
        const currentPage = Math.min(page, totalPages);
        const pageItems = items.slice((currentPage - 1) * pageSize, currentPage * pageSize,);

        let headers, ths;

        if (isDashboardMode) {
            headers = ["Sr.No", "Code", "Name", "Dept", "Company", "Designation", "Team", "Shift Group", "Location", "DOB", "Age", "Gender"];
            if (isAgeGroup || key.startsWith("ageLocation_")) {
                headers = ["Sr.No", "Code", "Name", "Age", "DOB", "Gender", "Dept", "Company", "Designation", "Team", "Shift Group", "Location"];
            } else if (isGenderSummary || key.startsWith("genderLocation_") || key.startsWith("genderSummary_")) {
                headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "Team", "Shift Group", "Location", "DOB", "Age"];
            } else if (key === "staffList" || key === "workerList" || key === "contractList" || key === "consultantList" || key.startsWith("staffList_") || key.startsWith("workerList_") || key.startsWith("contractList_") || key.startsWith("consultantList_") || key.startsWith("workforce")) {
                headers = ["Sr.No", "Code", "Name", "Team", "Dept", "Company", "Designation", "Shift Group", "Location", "DOB", "Age", "Gender"];
            }
        } else {
            headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "Attendance Date", "Shift", "In Time", "Out Time", "Status", "Action"];
            if (isAgeGroup) {
                headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "Attendance Date", "Age", "Shift", "In Time", "Out Time", "Status", "Action"];
            } else if (key === "resigned" || isResignedRelated) {
                headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "DOJ", "DOR", "Status", "Action"];
            }
            else if (key === "newJoined" || isNewJoinedRelated) {
                headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "DOJ", "Status", "Action"];
            } else if (key === "lateIn") {
                headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "Attendance Date", "Shift", "In Time", "Late By", "Out Time", "Status", "Action"];
            } else if (key === "earlyOut") {
                headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "Attendance Date", "Shift", "In Time", "Out Time", "Early By", "Status", "Action"];
            } else if (key === "singlePunch") {
                headers = ["Sr.No", "Code", "Name", "Gender", "Dept", "Company", "Designation", "Attendance Date", "Shift", "In Time", "Out Time", "Status", "Action"];
            } else if (key === "staffList" || key === "workerList" || key === "contractList" || key === "consultantList") {
                headers = ["Sr.No", "Code", "Name", "Gender", "Team", "Dept", "Company", "Designation", "Attendance Date", "Shift", "In Time", "Out Time", "Status", "Action"];
            }
        }

        ths = headers.map((h) => `<th>${h}</th>`).join("");

        const trs = pageItems.map(({ log, emp, date }, i) => {
            if (!emp) {
                return "";
            }

            const sr = (currentPage - 1) * pageSize + i + 1;

            if (isDashboardMode) {
                if (isAgeGroup || key.startsWith("ageLocation_")) {
                    return `
                        <tr>
                            <td>${sr}</td>
                            <td><b>${emp.code || "–"}</b></td>
                            <td>${emp.name || "–"}</td>
                            <td>${this._calculateAge(emp.dobRaw)}</td>
                            <td>${this._formatDate(emp.dobRaw)}</td>
                            <td>${emp.gender || "–"}</td>
                            <td>${emp.dept || "–"}</td>
                            <td>${emp.company || "–"}</td>
                            <td>${emp.designation || "–"}</td>
                            <td>${emp.teamName || "–"}</td>
                            <td>${emp.shiftGroupName || "–"}</td>
                            <td>${emp.location || "–"}</td>
                        </tr>
                    `;
                } else if (isGenderSummary || key.startsWith("genderLocation_") || key.startsWith("genderSummary_")) {
                    return `
                        <tr>
                            <td>${sr}</td>
                            <td><b>${emp.code || "–"}</b></td>
                            <td>${emp.name || "–"}</td>
                            <td>${emp.gender || "–"}</td>
                            <td>${emp.dept || "–"}</td>
                            <td>${emp.company || "–"}</td>
                            <td>${emp.designation || "–"}</td>
                            <td>${emp.teamName || "–"}</td>
                            <td>${emp.shiftGroupName || "–"}</td>
                            <td>${emp.location || "–"}</td>
                            <td>${this._formatDate(emp.dobRaw)}</td>
                            <td>${this._calculateAge(emp.dobRaw)}</td>
                        </tr>
                    `;
                } else if (key === "staffList" || key === "workerList" || key === "contractList" || key === "consultantList" || key.startsWith("staffList_") || key.startsWith("workerList_") || key.startsWith("contractList_") || key.startsWith("consultantList_") || key.startsWith("workforce")) {
                    return `
                        <tr>
                            <td>${sr}</td>
                            <td><b>${emp.code || "–"}</b></td>
                            <td>${emp.name || "–"}</td>
                            <td>${emp.teamName || "–"}</td>
                            <td>${emp.dept || "–"}</td>
                            <td>${emp.company || "–"}</td>
                            <td>${emp.designation || "–"}</td>
                            <td>${emp.shiftGroupName || "–"}</td>
                            <td>${emp.location || "–"}</td>
                            <td>${this._formatDate(emp.dobRaw)}</td>
                            <td>${this._calculateAge(emp.dobRaw)}</td>
                            <td>${emp.gender || "–"}</td>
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
                            <td>${emp.teamName || "–"}</td>
                            <td>${emp.shiftGroupName || "–"}</td>
                            <td>${emp.location || "–"}</td>
                            <td>${this._formatDate(emp.dobRaw)}</td>
                            <td>${this._calculateAge(emp.dobRaw)}</td>
                            <td>${emp.gender || "–"}</td>
                        </tr>
                    `;
                }
            }

            let statusCell;
            if (isResignedOnly) {
                statusCell = `<span class="badge badge-danger">${emp.status || "Resigned"}</span>`;
            } else if (isNewJoinedOnly) {
                const badgeClass = emp.status === "Resigned" ? "badge-danger" : "badge-success";
                statusCell = `<span class="badge ${badgeClass}">${emp.status || "Working"}</span>`;
            } else if (key === "weeklyOff") {
                statusCell = `<span class="badge badge-info">Weekly Off</span>`;
            } else {
                statusCell = log?.status || "–";
            }

            if (isAgeGroup) {
                return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.gender || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(date || log?.date)}</td>
                        <td>${this._calculateAge(emp.dobRaw)}</td>
                        <td>${log?.shiftName || emp?.shift || "–"}</td>
                        <td>${log?.inTime || "–"}</td>
                        <td>${log?.outTime || "–"}</td>
                        <td>${statusCell}</td>
                        <td>${this._actionViewLink(log, emp, date || log?.date)}</td>
                    </tr>
                `;
            } else if (key === "lateIn") {
                return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.gender || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(date || log?.date)}</td>
                        <td>${log?.shiftName || emp?.shift || "–"}</td>
                        <td>${log?.inTime || "–"}</td>
                        <td>${log?.lateBy ? this._fmtMins(log.lateBy) : "–"}</td>
                        <td>${log?.outTime || "–"}</td>
                        <td>${statusCell}</td>
                        <td>${this._actionViewLink(log, emp, date || log?.date)}</td>
                    </tr>
                `;
            } else if (key === "earlyOut") {
                return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.gender || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(date || log?.date)}</td>
                        <td>${log?.shiftName || emp?.shift || "–"}</td>
                        <td>${log?.inTime || "–"}</td>
                        <td>${log?.outTime || "–"}</td>
                        <td>${log?.earlyBy ? this._fmtMins(log.earlyBy) : "–"}</td>
                        <td>${statusCell}</td>
                        <td>${this._actionViewLink(log, emp, date || log?.date)}</td>
                    </tr>
                `;
            } else if (key === "staffList" || key === "workerList" || key === "contractList" || key === "consultantList") {
                return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.gender || "–"}</td>
                        <td>${emp.teamName || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(date || log?.date)}</td>
                        <td>${log?.shiftName || emp?.shift || "–"}</td>
                        <td>${log?.inTime || "–"}</td>
                        <td>${log?.outTime || "–"}</td>
                        <td>${statusCell}</td>
                        <td>${this._actionViewLink(log, emp, date || log?.date)}</td>
                    </tr>
                `;
            } else if (key === "resigned" || isResignedRelated) {
                return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.gender || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(emp.doj)}</td>
                        <td>${this._formatDate(emp.dor)}</td>
                        <td><span class="badge badge-danger">${emp.status || "Resigned"}</span></td>
                        <td>${this._actionViewLink(null, emp, null)}</td>
                    </tr>
                `;
            } else if (key === "newJoined" || isNewJoinedRelated) {
                return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.gender || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(emp.doj)}</td>
                        <td><span class="badge badge-success">${emp.status || "Working"}</span></td>
                        <td>${this._actionViewLink(null, emp, null)}</td>
                    </tr>
                `;
            } else {
                return `
                    <tr>
                        <td>${sr}</td>
                        <td><b>${emp.code || "–"}</b></td>
                        <td>${emp.name || "–"}</td>
                        <td>${emp.gender || "–"}</td>
                        <td>${emp.dept || "–"}</td>
                        <td>${emp.company || "–"}</td>
                        <td>${emp.designation || "–"}</td>
                        <td>${this._formatDate(date || log?.date)}</td>
                        <td>${log?.shiftName || emp?.shift || "–"}</td>
                        <td>${log?.inTime || "–"}</td>
                        <td>${log?.outTime || "–"}</td>
                        <td>${statusCell}</td>
                        <td>${this._actionViewLink(log, emp, date || log?.date)}</td>
                    </tr>
                `;
            }
        }).join("");

        let pageButtons = "";
        const startP = Math.max(1, currentPage - 2);
        const endP = Math.min(totalPages, currentPage + 2);
        for (let i = startP; i <= endP; i++) {
            pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._renderStatCardDrilldown(AppController.view._statCardKey, AppController.view._statCardItems, ${i}, '${containerId}', '${closeHandler}', AppController.view._statCardFullItems, AppController.view._statCardFullExportName)">
                    ${i}
                </button>
            `;
        }

        this._statCardExportData = items.map(({ log, emp, date }) => {
            const base = this._commonCols(emp);
            const dt = this._formatDate(date || log?.date);

            if (isDashboardMode) {
                return { ...base,
                        TeamName: emp?.teamName, ShiftGroup: emp?.shiftGroupName || "" };
            }
            if (key === "resigned" || isResignedRelated) {
                return { ...base, TeamName: emp?.teamName,
                        ShiftGroup: emp?.shiftGroupName, Status: emp?.status };
            }
            if (key === "newJoined" || isNewJoinedRelated) {
                return { ...base, TeamName: emp?.teamName,
                        ShiftGroup: emp?.shiftGroupName, Status: emp?.status };
            }
            if (key === "totalHeadcount") {
                return { ...base, TeamName: emp?.teamName,
                        ShiftGroup: emp?.shiftGroupName, Shift: emp?.shift,
                        ShiftStart: emp?.shiftStart || "", ShiftEnd: emp?.shiftEnd || "" };
            }
            if (key === "lateIn") {
                return { ...base, Shift: log?.shiftName || emp?.shift || "",
                        Date: dt, InTime: log?.inTime || "",
                        LateBy: log?.lateBy ? this._fmtMins(log.lateBy) : "",
                        OutTime: log?.outTime || "", Status: log?.status || "" };
            }
            if (key === "earlyOut") {
                return { ...base, Shift: log?.shiftName || emp?.shift || "",
                        Date: dt, InTime: log?.inTime || "", OutTime: log?.outTime || "",
                        EarlyBy: log?.earlyBy ? this._fmtMins(log.earlyBy) : "",
                        Status: log?.status || "" };
            }
            if (key === "staffList" || key === "workerList" || key === "contractList" || key === "consultantList") {
                return { ...base, TeamName: emp?.teamName,
                        Shift: log?.shiftName || emp?.shift || "", Date: dt,
                        InTime: log?.inTime || "", OutTime: log?.outTime || "",
                        Status: log?.status || "" };
            }
            // default: present, absent, weeklyOff, singlePunch, dept/gender/age/shift summaries, etc.
            return { ...base, TeamName: emp?.teamName,
                    ShiftGroup: emp?.shiftGroupName, Shift: emp?.shift,
                    ShiftStart: log?.shiftStart || emp?.shiftStart || "",
                    ShiftEnd: log?.shiftEnd || emp?.shiftEnd || "",
                    Date: dt, In: log?.inTime || "", Out: log?.outTime || "",
                    Hours: log?.hoursWorked ?? "", LateBy: log?.lateBy ?? "",
                    EarlyBy: log?.earlyBy ?? "",
                    Status: key === "weeklyOff" ? "Weekly Off" : log?.status || "",
                    DetailedStatus: log?.detailedStatus || "",
            };
        });

        panel.style.display = "block";
        panel.innerHTML = `
            <div class="drilldown-box">
                <div class="drilldown-header">
                    <div class="drilldown-title">
                        ${(() => {
                            if (dashboardPopup) return "Employees";
                            if (titleMap[key]) {
                                return titleMap[key];
                            }
                            if (key.startsWith("dashCat_")) {
                                return "🏷️ " + key.replace("dashCat_", "").replace(/_/g, " — ");
                            }
                            if (isAgeGroup) {
                                return "🎂 Age Group: " + key.replace("ageGroup_", "");
                            }
                            if (isAgeLocation) {
                                const rest = key.replace("ageLocation_", "");
                                const i = rest.lastIndexOf("_");
                                const group = i > -1 ? rest.slice(0, i) : rest;
                                const loc = i > -1 ? rest.slice(i + 1) : "";
                                return "🎂 Age Group: " + group + (loc ? " — Location: " + loc : "");
                            }
                            if (isCompany) {
                                return "🏢 Company: " + key.replace("company_", "");
                            }
                            if (isCompanyLocation) {
                                const rest = key.replace("companyLocation_", "");
                                const i = rest.lastIndexOf("_");
                                const company = i > -1 ? rest.slice(0, i) : rest;
                                const loc = i > -1 ? rest.slice(i + 1) : "";
                                return "🏢 Company: " + company + (loc ? " — Location: " + loc : "");
                            }
                            if (isCategoryCompany) {
                                return "🏢 " + key.replace("categoryCompany_", "").replace(/_/g, " / ");
                            }
                            if (isAvailableLocation) {
                                return "👥 Available — Location: " + key.replace("availableLocation_", "");
                            }
                            if (isGenderSummary) {
                                return "⚧ Gender: " + key.replace("genderSummary_", "");
                            }
                            if (isGenderLocation) {
                                const rest = key.replace("genderLocation_", "");
                                const i = rest.lastIndexOf("_");
                                const gender = i > -1 ? rest.slice(0, i) : rest;
                                const loc = i > -1 ? rest.slice(i + 1) : "";
                                return "⚧ Gender: " + gender + (loc ? " — Location: " + loc : "");
                            }
                            if (isDeptSummary) {
                                return "💼 Dept: " + key.replace("deptSummary_", "");
                            }
                            if (isDashboardDept) {
                                return "💼 Dept: " + key.replace("dashboardDept_", "");
                            }
                            if (isShiftSummary) {
                                return "🕐 Shift: " + key.replace("shiftSummary_", "");
                            }
                            if (isStaffSummary) {
                                return "👔 Staff Dept: " + key.replace("staffSummary_", "");
                            }
                            if (isWorkerSummary) {
                                return "🔧 Workmen Dept: " + key.replace("workerSummary_", "");
                            }
                            if (isDashboardDesig) {
                                return "🏷️ Designation: " + key.replace("dashboardDesig_", "");
                            }
                            if (isDashboardFamily) {
                                return "🃏 Family: " + key.replace(/^(dashboardFamily_|desigFamily_)/, "");
                            }
                            if (isManualPunchShift) {
                                return "✏️ Manual Punch — Shift: " + key.replace("manualPunchShift_", "");
                            }
                            const manualSub = key.match(/^(manualIn|manualOut|manualInOut)_(.+)$/);
                            if (manualSub) {
                                return titleMap[manualSub[1]] + " — " + manualSub[2];
                            }
                            if (isManualPunchAll) {
                                return "✏️ All Manual Punches";
                            }
                            if (isWorkforceLocation) {
                                return "👥 " + key.replace(/_/g, " — ");
                            }
                            return key.replace(/_/g, " — ");
                        })()}
                        <small>${items.length} records</small>
                    </div>
                    <div class="drilldown-btn-group">
                        <button class="btn-drill btn-drill-excel" onclick="AppController.view.exportExcel(AppController.view._statCardExportData, ${dashboardPopup ? "AppController.view._statCardKey + '-employees'" : `'${key}-employees'`})">
                            ↓ Excel
                        </button>
                        ${this._statCardFullItems && this._statCardFullItems.length ? `
                            <button class="btn-drill btn-drill-excel" onclick="AppController.view.downloadFullExcel()">
                                ↓ Full Excel
                            </button>
                        ` : ""}
                        <button class="btn-drill btn-drill-back" onclick="${closeHandler}">
                            ✕ Close
                        </button>
                    </div>
                </div>

                <div style="overflow-x:auto;">
                    <table class="data-table">
                        <thead><tr>${ths}</tr></thead>
                        <tbody>
                            ${trs || `<tr><td colspan="${headers.length}" style="text-align:center;padding:32px;color:#94a3b8;">No records found</td></tr>`}
                        </tbody>
                    </table>
                </div>

                <div class="pagination-bar">
                    <div class="pagination-text">
                        Showing ${dashboardPopup && !items.length ? 0 : (currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, items.length)}
                        of ${items.length} &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                    </div>
                    <div class="pagination-buttons">
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderStatCardDrilldown(AppController.view._statCardKey, AppController.view._statCardItems, 1, '${containerId}', '${closeHandler}', AppController.view._statCardFullItems, AppController.view._statCardFullExportName)">«</button>
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""}
                            onclick="AppController.view._renderStatCardDrilldown(AppController.view._statCardKey, AppController.view._statCardItems, ${currentPage - 1}, '${containerId}', '${closeHandler}', AppController.view._statCardFullItems, AppController.view._statCardFullExportName)">‹</button>
                        ${pageButtons}
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderStatCardDrilldown(AppController.view._statCardKey, AppController.view._statCardItems, ${currentPage + 1}, '${containerId}', '${closeHandler}', AppController.view._statCardFullItems, AppController.view._statCardFullExportName)">›</button>
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""}
                            onclick="AppController.view._renderStatCardDrilldown(AppController.view._statCardKey, AppController.view._statCardItems, ${totalPages}, '${containerId}', '${closeHandler}', AppController.view._statCardFullItems, AppController.view._statCardFullExportName)">»</button>
                    </div>
                </div>
            </div>
        `;
        if (dashboardPopup) panel.scrollTop = 0;
        else panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    
    _closeStatCardDrilldown() {
        const panel = document.getElementById("stat-card-drilldown");
        if (panel) {
            panel.style.display = "none";
            panel.innerHTML = "";
        }
        document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
    }

    
    _showPresentHeadcountDrilldown(category = null) {
        document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));

        const card = this.app.querySelector('.stat-card-clickable[data-card-key="presentHeadcount"]');
        if (card) {
            card.classList.add("active");
        }

        const items = this._currentTabPresentHeadcountItems;
        if (!items) {
            return;
        }

        const filteredItems = category ? items.filter(item => {
            const emp = item.emp;
            return emp?.companyCategory?.toUpperCase().trim() === category;
        }) : items;

        this._renderStatCardDrilldown("presentHeadcount", filteredItems, 1);
    }


    _storeRecordDetail(log, emp, date) {
        if (!this._recordDetailStore) {
            this._recordDetailStore = [];
        }
        const id = this._recordDetailStore.length;
        this._recordDetailStore.push({ log, emp, date });
        return id;
    }


    _showRecordDetailModal(id) {
        const rec = this._recordDetailStore[id];
        if (!rec) {
            return;
        }

        const { log, emp, date } = rec;
        let overlay = document.getElementById("record-detail-overlay");
        
        if (!overlay) {
            overlay = document.createElement("div");
            overlay.id = "record-detail-overlay";
            document.body.appendChild(overlay);
        }

        const statusClass = (() => {
            const s = (log?.status || "").toLowerCase();
            if (s.includes("half")) {
                return "half";
            }
            if (s.includes("wo") || s.includes("weekly")) {
                return "wo";
            }
            if (s.includes("absent")) {
                return "absent";
            }
            if (s.includes("present")) {
                return "present";
            }
            return "default";
        })();

        const row = (label, value, full = false) => `
            <div class="rd-row ${full ? "rd-row-full" : ""}">
                <div class="rd-label">${label}</div>
                <div class="rd-value">${value ?? "-"}</div>
            </div>
        `;

        const isManualIn = log?.inDeviceId === 5;
        const isManualOut = log?.outDeviceId === 5;
        const hasManualEntry = isManualIn || isManualOut;

        const manualEntryHtml = hasManualEntry ? `
            <div class="rd-section">
                <div class="rd-section-title">
                    Manual Entry
                </div>
                <div class="rd-grid-3col">
                    ${isManualIn ? row("In", log?.inTime) : ""}
                    ${isManualOut ? row("Out", log?.outTime) : ""}
                </div>
            </div>
        ` : "";

        overlay.innerHTML = `
            <div class="rd-modal">
                <div class="rd-header">
                    <div class="rd-title">Employee Details</div>
                    <button class="rd-close"
                        onclick="AppController.view._closeRecordDetailModal()">
                        <i class="ph ph-x"></i>
                    </button>
                </div>

                <div class="rd-body">
                    <div class="rd-section">
                        <div class="rd-section-title">
                            Employee Information
                        </div>
                        <div class="rd-grid">
                            ${row("Employee Code", emp?.code)}    
                            ${row("Employee Name", emp?.name)}
                            ${row("Gender", emp?.gender)}
                            ${row("Company", emp?.company)}
                            ${row("Department", emp?.dept)}
                            ${row("Designation", emp?.designation)}
                            ${row("Location", emp?.location)}
                            ${row("Team", emp?.teamName)}
                            ${row("Shift Group", emp?.shiftGroupName)}
                        </div>
                    </div>

                    <div class="rd-section">
                        <div class="rd-section-title">
                            Shift Information
                        </div>

                        <div class="rd-grid-3col">
                            ${row("Shift", log?.shiftName || emp?.shift)}
                            ${row("Shift Start", log?.shiftStart || emp?.shiftStart)}
                            ${row("Shift End", log?.shiftEnd || emp?.shiftEnd)}
                        </div>

                        <div class="rd-grid-3col" style="margin-top:8px;">
                            ${row("In Time", log?.inTime)}
                            ${row("Out Time", log?.outTime)}
                            ${row("Hours Worked", log?.hoursWorked)}
                        </div>

                        <div class="rd-grid" style="margin-top:8px;">
                            ${row("Late By", (log?.lateBy || 0) > 0 ? this._fmtMins(log.lateBy) : "-")}
                            ${row("Early By", (log?.earlyBy || 0) > 0 ? this._fmtMins(log.earlyBy) : "-")}
                        </div>
                    </div>

                    ${manualEntryHtml}

                    <div class="rd-section">
                        <div class="rd-section-title">
                            Attendance
                        </div>

                        <div class="rd-grid">
                            ${row("Attendance Date", this._formatDate(date || log?.date))}
                            <div class="rd-row">
                                <div class="rd-label">
                                    Status
                                </div>

                                <div class="rd-value">
                                    <span class="rd-badge ${statusClass}">
                                        ${log?.status || "-"}
                                    </span>
                                </div>
                            </div>

                            ${row("Detailed Status", log?.detailedStatus, true)}
                        </div>
                    </div>

                    <div class="rd-section">
                        <div class="rd-section-title">
                            Employment
                        </div>

                        <div class="rd-grid">
                            ${row("Date of Birth", this._formatDate(emp?.dobRaw))}
                            ${row("Age", this._calculateAge(emp?.dobRaw))}
                            ${row("Joining Date", this._formatDate(emp?.doj))}
                            ${row("Relieving Date", this._formatDate(emp?.dor))}
                        </div>
                    </div>
                </div>
            </div>
        `;

        overlay.classList.add("active");
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                this._closeRecordDetailModal();
            }
        };
    }


    _closeRecordDetailModal() {
        const overlay = document.getElementById("record-detail-overlay");
        if (overlay) {
            overlay.classList.remove("active");
        }
    }


    _actionViewLink(log, emp, date) {
        const id = this._storeRecordDetail(log, emp, date);
        return `<a href="javascript:void(0)" class="rd-view-link" onclick="AppController.view._showRecordDetailModal(${id})">View</a>`;
    }

    _getAgeSortValue(dobRaw) {
        const age = this._calculateAge(dobRaw);
        return typeof age === "number" ? age : -Infinity; 
    }

    _normalizeShiftName(name) {
        if (!name) {
            return "No Shift";
        }
 
        const trimmed = String(name).trim();
 
        if (trimmed.toLowerCase().replace(/\s+/g, '') === 'noshift') {
            return "No Shift";
        }
        return trimmed;
    }
}

window.AttendanceView = AttendanceView;
