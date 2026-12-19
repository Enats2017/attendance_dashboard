/**
 * Department Stats (dept tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Department Stats (dept tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _handleDeptAccordionClick(e) {
            if (e.target.closest("#overtime-module-container")) {
                return; 
            }

            const catItem = e.target.closest(".stat-category-item");
        
            if (catItem) {
                e.stopPropagation();
                const cardKey = catItem.dataset.cardKey;
                const category = catItem.dataset.category;
                this._showCategoryFilteredDrilldown(cardKey, category);
                return;
            }

            const seg = e.target.closest(".dept-acc-seg");
            if (seg) {
                e.stopPropagation();
                const data = this._currentDeptData;
                if (!data) {
                    return;
                }
                const status = seg.dataset.status;
                const { dateFrom, dateTo } = data.model.state.filters;

                const row = seg.closest(".dept-acc-row");
                const header = row ? row.querySelector(".dept-acc-header") : null;
                const dept = header ? header.dataset.dept : null;
                const subRow = seg.closest(".dept-acc-sub-row");

                let scopedEmps;
                let title;

                if (subRow) {
                    const designation = subRow.dataset.designation;
                    scopedEmps = data.emps.filter((emp) => emp.dept === dept && (emp.designation || "Staff") === designation);
                    title = `Dept: ${dept} - ${designation} - ${status}`;
                } else {
                    scopedEmps = data.emps.filter((emp) => emp.dept === dept);
                    title = `Dept: ${dept} - ${status}`;
                }

                const dayLogs = this._buildEmployeeDayLogs(scopedEmps, data.logs, dateFrom, dateTo);
                const filteredLogs = dayLogs.filter((l) => this._matchesStatus(l, status));
                this._renderDrillDown(filteredLogs, title, data.empMap);
                return;
            }

            const header = e.target.closest(".dept-acc-header");
            if (header) {
                const row = header.closest(".dept-acc-row");
                const expandEl = row ? row.querySelector(".dept-acc-expand") : null;
                if (!expandEl) {
                    return;
                }
                const dept = header.dataset.dept;
                const data = this._currentDeptData;
                if (!data) {
                    return;
                }
                this._toggleDeptAccordionEl(expandEl, dept, data.emps, data.logs, data.model);
            }
        },


        _showCategoryFilteredDrilldown(cardKey, category) {
            if (cardKey === "newJoined" || cardKey === "resigned") {
                this._resetJoinExitPanels();
            }

            // Manual Punch chips show the Manual In / Out / In-Out sub-cards for that category (not the table)
            if (cardKey === "manualPunch") {
                document.querySelectorAll(".stat-card-clickable, .stat-category-item").forEach(el => el.classList.remove("active"));
                const mpCard = this.app.querySelector(`.stat-card-clickable[data-card-key="manualPunch"]`);
                if (mpCard) {
                    mpCard.classList.add("active");
                }
                const mpChip = this.app.querySelector(`.stat-category-item[data-card-key="manualPunch"][data-category="${category}"]`);
                if (mpChip) {
                    mpChip.classList.add("active");
                }
                this._showManualPunchSubCards(category);
                return;
            }

            const dayLogs = this._currentSummaryDayLogs || [];
            const empMap = this._currentSummaryEmpMap || {};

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

            const statusMap = {
                totalHeadcount: null,
                present: "Present",
                halfPresent: "Half Present",
                absent: "Absent",
                weeklyOff: "Weekly Off",
                weeklyOffPresent: "WO Present",
                weeklyOffHalfPresent: "WO Half Present",
                singlePunch: "Single Punch",
                lateIn: "Late In",
                earlyOut: "Early Out",
                manualPunch: "Manual Punch"
            };

            const status = statusMap[cardKey];
            let items = [];

            if (cardKey === "totalHeadcount") {
                items = Object.values(empMap).filter(emp => mergeCat(emp.companyCategory) === category).map(emp => ({ log: null, emp: emp, date: null }));
            } else if (cardKey === "lateIn") {
                const lateInItems = this._currentSummaryModel ? this._currentSummaryModel.getLateInEmployees() : [];
                items = lateInItems.filter(({ emp }) => {
                    return emp && mergeCat(emp.companyCategory) === category;
                });
            } else if (cardKey === "earlyOut") {
                const earlyOutItems = this._currentSummaryModel ? this._currentSummaryModel.getEarlyOutEmployees() : [];
                items = earlyOutItems.filter(({ emp }) => {
                    return emp && mergeCat(emp.companyCategory) === category;
                });
            }  else if (cardKey === "staffList" || cardKey === "workerList" || cardKey === "contractList" || cardKey === "consultantList") {
                const summaryDataMap = {
                    staffList: this._currentStaffSummaryData,
                    workerList: this._currentWorkerSummaryData,
                    contractList: this._currentContractSummaryData,
                    consultantList: this._currentConsultantSummaryData
                };

                const data = summaryDataMap[cardKey];

                if (data) {
                    const { emps, dayLogs, empMap, model } = data;

                    const teamIdMap = {
                        staffList: model.state.teamConfig?.staffTeamId ?? 7,
                        workerList: model.state.teamConfig?.workerTeamId ?? 6,
                        contractList: model.state.teamConfig?.contractTeamId ?? 8,
                        consultantList: model.state.teamConfig?.consultantTeamId ?? 9
                    };

                    const teamId = teamIdMap[cardKey];

                    items = dayLogs.filter(l => {
                        const emp = empMap[l.empId];

                        if (!emp) {
                            return false;
                        }
                        if (emp.team !== teamId) {
                            return false;
                        }

                        const isPresent = this._matchesStatus(l, "Present") || this._matchesStatus(l, "WO Present");
                        const isHalf = this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Half Present");
                    
                        if (!isPresent && !isHalf) {
                            return false;
                        }
                        return mergeCat(emp.companyCategory) === category;
                    }).map(l => ({
                        log: l,
                        emp: empMap[l.empId],
                        date: l.date
                    }));
                }
            } else if (cardKey === "newJoined") {
                const newJoinedItems = this._currentSummaryModel ? this._currentSummaryModel.getNewJoinedEmployees() : [];
                items = newJoinedItems.filter(({ emp }) => {
                    const mappedEmp = empMap[emp?.id] || emp;
                    return mappedEmp && mergeCat(mappedEmp.companyCategory) === category;
                }).map(({ log, emp }) => ({
                    log: log || null,
                    emp: empMap[emp?.id] || emp,
                    date: null
                }));
            } else if (cardKey === "resigned") {
                const resignedItems = this._currentSummaryModel ? this._currentSummaryModel.getResignedEmployees() : [];
                items = resignedItems.filter(({ emp }) => {
                    const mappedEmp = empMap[emp?.id] || emp;
                    return mappedEmp && mergeCat(mappedEmp.companyCategory) === category;
                }).map(({ log, emp }) => ({
                    log: log || null,
                    emp: empMap[emp?.id] || emp,
                    date: null
                }));
            } else if (status) {
                items = dayLogs.filter(l => this._matchesStatus(l, status)).filter(l => {
                    const emp = empMap[l.empId];
                    return emp && mergeCat(emp.companyCategory) === category;
                }).map(l => ({
                    log: l,
                    emp: empMap[l.empId],
                    date: l.date
                }));
            } else {
                items = dayLogs.filter(l => {
                    const emp = empMap[l.empId];
                    return emp && mergeCat(emp.companyCategory) === category;
                }).map(l => ({
                    log: l,
                    emp: empMap[l.empId],
                    date: l.date
                }));
            }

            console.log("Category clicked:", cardKey, category, "→ Items:", items.length);

            document.querySelectorAll(".stat-card-clickable, .stat-category-item").forEach(el => el.classList.remove("active"));

            const card = this.app.querySelector(`[data-card-key="${cardKey}"]`);
            if (card) {
                card.classList.add("active");
            }

            const catEl = this.app.querySelector(
                `.stat-category-item[data-card-key="${cardKey}"][data-category="${category}"]`
            );
            if (catEl) {
                catEl.classList.add("active");
            }

            this._renderStatCardDrilldown(cardKey, items, 1);
        },


        _handleDeptAccordionHover(e) {
            const header = e.target.closest(".dept-acc-header");
            const subRow = e.target.closest(".dept-acc-sub-row");
            const target = header || subRow;

            if (!target) {
                this._hideDeptAccTooltip();
                return;
            }

            const stats = {
                present: target.dataset.present || 0,
                half: target.dataset.half || 0,
                woPresent: target.dataset.wopresent || 0,
                woHalfPresent: target.dataset.wohalfpresent || 0,
                weeklyOff: target.dataset.weeklyoff || 0,
                singlePunch: target.dataset.single || 0,
                absent: target.dataset.absent || 0,
                total: target.dataset.total || 0,
            };

            const label = header ? header.dataset.dept : subRow.dataset.designation;
            this._showDeptAccTooltip(e, label, stats);
        },


        _showDeptAccTooltip(e, label, stats) {
            let tip = document.getElementById("dept-acc-tooltip");
            if (!tip) {
                tip = document.createElement("div");
                tip.id = "dept-acc-tooltip";
                tip.style.position = "fixed";
                tip.style.zIndex = "9999";
                tip.style.pointerEvents = "none";
                tip.style.background = "#0f172a";
                tip.style.color = "#fff";
                tip.style.borderRadius = "10px";
                tip.style.padding = "12px 16px";
                tip.style.fontFamily = "'Plus Jakarta Sans','Inter','Segoe UI',sans-serif";
                tip.style.fontSize = "12px";
                tip.style.boxShadow = "0 8px 24px rgba(0,0,0,0.25)";
                tip.style.minWidth = "160px";
                document.body.appendChild(tip);
            }

            tip.innerHTML = `
            <div style="font-weight:700;margin-bottom:8px;">
                ${label}
            </div>

            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#10b981;display:inline-block;"></span> Present: 
                <b style="margin-left:auto;">${stats.present}</b>
            </div>
            
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#f59e0b;display:inline-block;"></span> Half Present: 
                <b style="margin-left:auto;">${stats.half}</b>
            </div>
            
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#8b5cf6;display:inline-block;"></span> WO Present: 
                <b style="margin-left:auto;">${stats.woPresent}</b>
            </div>
            
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#eab308;display:inline-block;"></span> WO Half Present: 
                <b style="margin-left:auto;">${stats.woHalfPresent}</b>
            </div>
            
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#3b82f6;display:inline-block;"></span> Weekly Off: 
                <b style="margin-left:auto;">${stats.weeklyOff}</b>
            </div>
            
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#8B4513;display:inline-block;"></span> Single Punch: 
                <b style="margin-left:auto;">${stats.singlePunch}</b>
            </div>
            
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#f43f5e;display:inline-block;"></span> Absent: 
                <b style="margin-left:auto;">${stats.absent}</b>
            </div>
            
            <div style="display:flex;align-items:center;gap:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.15);">
                <span style="width:8px;height:8px;border-radius:50%;background:#94a3b8;display:inline-block;"></span> Total: 
                <b style="margin-left:auto;">${stats.total}</b>
            </div>
        `;

            tip.style.display = "block";
            tip.style.left = e.clientX + 16 + "px";
            tip.style.top = e.clientY + 16 + "px";
        },


        _hideDeptAccTooltip() {
            const tip = document.getElementById("dept-acc-tooltip");
            if (tip) {
                tip.style.display = "none";
            }
        },


        _renderDeptSummaryCards(emps, stats, model, logs, empMap) {
            const { dateFrom, dateTo } = model.state.filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);
            this._currentDeptSummaryData = { emps, model, dayLogs, empMap };

            const depts = [...new Set(emps.map((e) => e.dept))];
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

            const catCountsByDept = {};
            depts.forEach((d) => {
                catCountsByDept[d] = {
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
                if (counts[e.dept] !== undefined) {
                    counts[e.dept]++;
                    const cat = mergeCat(e.companyCategory);
                    if (cat && catCountsByDept[e.dept][cat] !== undefined) {
                        catCountsByDept[e.dept][cat]++;
                    }
                    if (cat && totalCatCounts[cat] !== undefined) {
                        totalCatCounts[cat]++;
                    }
                }
            });

            // const totalPresentHalf = depts.reduce((sum, d) => sum + counts[d], 0);
            const totalPresentHalf = (stats.present || 0) + (stats.halfPresent || 0) + (stats.weeklyOffPresent || 0) + (stats.weeklyOffHalfPresent || 0) + (stats.singlePunch || 0);

            this._currentTabPresentHeadcountItems = dayLogs.filter((l) => 
                this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch")
            ).map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date
            }));

            const cards = [
                { 
                    type: "headcount", 
                    label: "Total Presentcount", 
                    val: totalPresentHalf, icon: "ph-users", 
                    cls: "", 
                    catCounts: totalCatCounts,
                },
                ...depts.map((d, i) => ({ 
                    type: "dept", 
                    label: d, 
                    val: counts[d], 
                    icon: "ph-briefcase", 
                    cls: colorCls[i % colorCls.length], 
                    dept: d, catCounts: 
                    catCountsByDept[d],    
                })),
                { 
                    type: "avgHours", 
                    label: "Avg Hours", 
                    val: stats.avgHours + "h", 
                    icon: "ph-timer", 
                    cls: "", 
                },
            ];

            return `
            <div class="summary-grid summary-grid-category">
                ${cards.map((c) => {
                    if (c.type === "dept") {
                        return `
                            <div class="stat-card ${c.cls} stat-card-clickable" data-dept="${this._escapeAttr(c.dept)}" 
                                onclick="AppController.view._showDeptSummaryDrilldown('${this._escapeAttr(c.dept)}')"
                            >
                                <div class="stat-card-top">
                                    <div class="stat-card-top-left">
                                        <div class="stat-icon">
                                            <i class="ph ${c.icon}"></i>
                                        </div>

                                        <div class="stat-content" style="align-items:center; text-align:center;">
                                            <span class="stat-label">${c.label}</span>
                                            <span class="stat-value">${c.val}</span>
                                        </div>
                                    </div>

                                    <span class="stat-card-hint">↓ click to view</span>
                                </div>

                                <div class="stat-category-row">
                                    ${categoryOrder.map((cat) => `
                                        <div class="stat-category-item" data-category="${cat}" data-dept="${this._escapeAttr(c.dept)}" title="View ${cat} only"
                                            onclick="event.stopPropagation(); AppController.view._showDeptSummaryDrilldown('${this._escapeAttr(c.dept)}', '${cat}')"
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
                                </div>
                            </div>
                        `;
                    }
                    // headcount
                    return `
                        <div class="stat-card ${c.cls} stat-card-clickable" data-card-key="presentHeadcount" 
                            onclick="AppController.view._showPresentHeadcountDrilldown()"
                        >
                            <div class="stat-card-top">
                                <div class="stat-card-top-left">
                                    <div class="stat-icon">
                                        <i class="ph ${c.icon}"></i>
                                    </div>

                                    <div class="stat-content" style="align-items:center; text-align:center;">
                                        <span class="stat-label">${c.label}</span>
                                        <span class="stat-value">${c.val}</span>
                                    </div>
                                    <span class="stat-card-hint">↓ click to view</span>
                                </div>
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


        _showDeptSummaryDrilldown(dept, category=null) {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-dept="${dept}"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentDeptSummaryData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap } = data;

            const deptLogs = dayLogs.filter((l) => {
                const e = empMap[l.empId];
                if (!e || e.dept !== dept) {
                    return false;
                }
                return (this._matchesStatus(l, "Present") || this._matchesStatus(l, "Half Present") || this._matchesStatus(l, "WO Present") || this._matchesStatus(l, "WO Half Present") || this._matchesStatus(l, "Single Punch"));
            });

            const items = deptLogs.map((l) => ({
                log: l,
                emp: empMap[l.empId],
                date: l.date,
            }));

            const filteredItems = category ? items.filter((item) => {
                const emp = item.emp;
                return (emp?.companyCategory?.toUpperCase().trim() === category);
            }) : items;

            this._renderStatCardDrilldown("deptSummary_" + dept, filteredItems, 1);
        },


        _showAvgHoursDeptDrilldown() {
            document.querySelectorAll(".stat-card-clickable").forEach((c) => c.classList.remove("active"));
            const card = this.app.querySelector(`.stat-card-clickable[data-card-key="avgHoursDept"]`,);
            if (card) {
                card.classList.add("active");
            }

            const data = this._currentDeptSummaryData;
            if (!data) {
                return;
            }

            const { dayLogs, empMap } = data;
            const items = dayLogs.filter((l) => (l.hoursWorked || 0) > 0).sort((a, b) => (b.hoursWorked || 0) - (a.hoursWorked || 0)).map((l) => ({ log: l, emp: empMap[l.empId], date: l.date }));

            this._renderStatCardDrilldown("avgHoursDept", items, 1);
        },


        _renderDeptAccordionChart(depts, rows) {
            const maxTotal = Math.max(1, ...rows.map((r) => r[1]));
            const { ticks, niceMax } = this._computeNiceAxis(maxTotal);
            const tickPercents = [0, 25, 50, 75, 100];
            const tickValues = tickPercents.map((p) => Math.round((p / 100) * niceMax),);

            const rowsHtml = depts.map((d, i) => {
                const r = rows[i];
                const total = r[1] || 1;
                const present = r[2], half = r[3], woPresent = r[4], woHalfPresent = r[5], wo = r[6], singlePunch = r[7], absent = r[8];
                const scale = (r[1] / niceMax) * 100;
                const pPct = (present / total) * 100;
                const hPct = (half / total) * 100;
                const wpPct = (woPresent / total) * 100;
                const whPct = (woHalfPresent / total) * 100;
                const wPct = (wo / total) * 100;
                const spPct = (singlePunch / total) * 100;
                const aPct = (absent / total) * 100;

                return `
                <div class="dept-acc-row">
                    <div class="dept-acc-header" data-dept="${this._escapeAttr(d)}" data-present="${present}" data-half="${half}" data-wopresent="${woPresent}" data-wohalfpresent="${woHalfPresent}" data-weeklyoff="${wo}" data-single="${singlePunch}" data-absent="${absent}" data-total="${total}">
                        <div class="dept-acc-label">${d}</div>
                        <div class="dept-acc-track">
                            ${ticks.map((t) => `<div class="dept-acc-gridline" style="left:${(t / niceMax) * 100}%"></div>`).join("")}
                            <div class="dept-acc-bar-wrap" style="width:${scale.toFixed(2)}%">
                                <div class="dept-acc-bar">
                                    ${present > 0 ? `<div class="dept-acc-seg present" data-status="Present" style="width:${pPct}%">${present}</div>` : ""}
                                    ${half > 0 ? `<div class="dept-acc-seg half" data-status="Half Present" style="width:${hPct}%">${half}</div>` : ""}
                                    ${woPresent > 0 ? `<div class="dept-acc-seg wopresent" data-status="WO Present" style="width:${wpPct}%">${woPresent}</div>` : ""}
                                    ${woHalfPresent > 0 ? `<div class="dept-acc-seg wohalfpresent" data-status="WO Half Present" style="width:${whPct}%">${woHalfPresent}</div>` : ""}
                                    ${wo > 0 ? `<div class="dept-acc-seg weeklyoff" data-status="Weekly Off" style="width:${wPct}%">${wo}</div>` : ""}
                                    ${singlePunch > 0 ? `<div class="dept-acc-seg single" data-status="Single Punch" style="width:${spPct}%">${singlePunch}</div>` : ""}
                                    ${absent > 0 ? `<div class="dept-acc-seg absent" data-status="Absent" style="width:${aPct}%">${absent}</div>` : ""}
                                </div>
                            </div>
                        </div>
                        <i class="ph ph-caret-down dept-acc-caret"></i>
                    </div>
                    <div class="dept-acc-expand" id="dept-acc-expand-${i}" style="display:none;"></div>
                </div>
            `;
            }).join("");

            return `
            <div class="dept-accordion">
                <div class="dept-acc-legend">
                    <span data-legend="present"><i class="dot present"></i>Present</span>
                    <span data-legend="half"><i class="dot half"></i>Half Present</span>
                    <span data-legend="wopresent"><i class="dot wopresent"></i>WO Present</span>
                    <span data-legend="wohalfpresent"><i class="dot wohalfpresent"></i>WO Half Present</span>
                    <span data-legend="weeklyoff"><i class="dot weeklyoff"></i>Weekly Off</span>
                    <span data-legend="single"><i class="dot single"></i>Single Punch</span>
                    <span data-legend="absent"><i class="dot absent"></i>Absent</span>
                </div>

                ${rowsHtml}
                <div class="dept-acc-axis">
                    ${ticks.map((t) => `<span>${t}</span>`).join("")}
                </div>
            </div>
        `;
        },


        _toggleDeptAccordionEl(expandEl, dept, emps, logs, model) {
            if (expandEl.style.display !== "none" && expandEl.innerHTML !== "") {
                expandEl.style.display = "none";
                expandEl.innerHTML = "";
                return;
            }

            document.querySelectorAll(".dept-acc-expand").forEach((el) => {
                el.style.display = "none";
                el.innerHTML = "";
            });

            const deptEmps = emps.filter((e) => e.dept === dept);
            const { dateFrom, dateTo } = model.state.filters;
            const groups = this._computeGroupedDayStats(deptEmps, logs, dateFrom, dateTo, (e) => e.designation || "Staff");
            const desigOrderMap = {};
            deptEmps.forEach((e) => {
                desigOrderMap[e.designation || "Staff"] = e.designationSortOrder || 0;
            });
            const desigs = Object.keys(groups).sort((a, b) => {
                const orderA = desigOrderMap[a] || 0;
                const orderB = desigOrderMap[b] || 0;
                if (orderA !== orderB) {
                    return orderA - orderB;
                }
                return a.localeCompare(b);
            });
            const maxTotal = Math.max(1, ...desigs.map((d) => groups[d].total));
            const { ticks, niceMax } = this._computeNiceAxis(maxTotal);
            const tickPercents = [0, 25, 50, 75, 100];
            const tickValues = tickPercents.map((p) => Math.round((p / 100) * niceMax),);

            const rowsHtml = desigs.map((d) => {
                const g = groups[d];
                const total = g.total || 1;
                const scale = (g.total / niceMax) * 100;
                const pPct = (g.present / total) * 100;
                const hPct = (g.halfPresent / total) * 100;
                const wpPct = (g.weeklyOffPresent / total) * 100;
                const whPct = (g.weeklyOffHalfPresent / total) * 100;
                const wPct = (g.weeklyOff / total) * 100;
                const spPct = (g.singlePunch / total) * 100;
                const aPct = (g.absent / total) * 100;

                return `
                <div class="dept-acc-sub-row" data-designation="${this._escapeAttr(d)}" data-present="${g.present}" data-half="${g.halfPresent}" data-wopresent="${g.weeklyOffPresent}" data-wohalfpresent="${g.weeklyOffHalfPresent}" data-weeklyoff="${g.weeklyOff}" data-single="${g.singlePunch}" data-absent="${g.absent}" data-total="${g.total}">
                    <div class="dept-acc-sub-label">${d}</div>
                    <div class="dept-acc-track">
                        ${ticks.map((t) => `<div class="dept-acc-gridline" style="left:${(t / niceMax) * 100}%"></div>`).join("")}
                        <div class="dept-acc-bar-wrap" style="width:${scale.toFixed(2)}%">
                        <div class="dept-acc-bar small">
                            ${g.present > 0 ? `<div class="dept-acc-seg present" data-status="Present" style="width:${pPct}%">${g.present}</div>` : ""}
                            ${g.halfPresent > 0 ? `<div class="dept-acc-seg half" data-status="Half Present" style="width:${hPct}%">${g.halfPresent}</div>` : ""}
                            ${g.weeklyOffPresent > 0 ? `<div class="dept-acc-seg wopresent" data-status="WO Present" style="width:${wpPct}%">${g.weeklyOffPresent}</div>` : ""}
                            ${g.weeklyOffHalfPresent > 0 ? `<div class="dept-acc-seg wohalfpresent" data-status="WO Half Present" style="width:${whPct}%">${g.weeklyOffHalfPresent}</div>` : ""}
                            ${g.weeklyOff > 0 ? `<div class="dept-acc-seg weeklyoff" data-status="Weekly Off" style="width:${wPct}%">${g.weeklyOff}</div>` : ""}
                            ${g.singlePunch > 0 ? `<div class="dept-acc-seg single" data-status="Single Punch" style="width:${spPct}%">${g.singlePunch}</div>` : ""}
                            ${g.absent > 0 ? `<div class="dept-acc-seg absent" data-status="Absent" style="width:${aPct}%">${g.absent}</div>` : ""}
                        </div>
                        </div>
                    </div>
                </div>
             `;
            }).join("");

            expandEl.innerHTML = `
            <div class="dept-acc-sub-title">🔍 ${dept} — Designation Breakdown</div>
            ${rowsHtml}
            <div class="dept-acc-sub-axis">
                ${ticks.map((t) => `<span>${t}</span>`).join("")}
            </div>
        `;
            expandEl.style.display = "block";
        },

    
        _renderDeptWise(logs, emps, empMap, model, page = 1) {
            this._currentDeptWiseLogs = logs;
            this._currentDeptWiseEmps = emps;
            this._currentDeptWiseEmpMap = empMap;
            this._currentDeptWiseModel = model;
            this._currentDeptData = { emps, logs, empMap, model };
            const depts = [...new Set(emps.map((e) => e.dept))];
            const { dateFrom, dateTo } = model.state.filters;
            const groups = this._computeGroupedDayStats(emps, logs, dateFrom, dateTo, (e) => e.dept);
            const lBD = model.groupBy(logs, (l) => (empMap[l.empId] || {}).dept);

            const rows = depts.map((d) => {
                const g = groups[d] || { total: 0, present: 0, halfPresent: 0, weeklyOffPresent: 0, weeklyOffHalfPresent: 0, weeklyOff: 0, singlePunch: 0, absent: 0, };
                const ls = lBD[d] || [];
                const avg = ls.length ? (ls.reduce((s, l) => s + (l.hoursWorked || 0), 0) / ls.length).toFixed(1) : 0;
                const rate = g.total ? Math.round((g.present / g.total) * 100) + "%" : "0%";
                return [d, g.total, g.present, g.halfPresent, g.weeklyOffPresent, g.weeklyOffHalfPresent, g.weeklyOff, g.singlePunch || 0, g.absent, avg, rate];
            });

            this._lastData["dept-wise"] = rows.map((r) => ({
                Dept: r[0],
                Total: r[1],
                Present: r[2],
                HalfPresent: r[3],
                WOPresent: r[4],
                WOHalfPresent: r[5],
                WeeklyOff: r[6],
                SinglePunch: r[7],
                Absent: r[8],
                AvgHours: r[9],
                Rate: r[10],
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
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderDeptWisePage(${i})">
                    ${i}
                </button>
            `;
            }
            return {
                html: `
                <h2 class="section-title">
                    <i class="ph-fill ph-briefcase-metal"></i> Department Statistics
                </h2>
                <div class="charts-grid">
                    <div class="chart-card">
                        <div class="chart-card-header">
                            <div class="chart-card-title">
                                <div class="chart-card-icon violet"><i class="ph-fill ph-chart-bar"></i></div>
                                <h3>Present by Dept</h3>
                            </div>
                            <span class="chart-card-drill">🖱 Naam pe click = Designation breakdown · Bar pe click = Detail</span>
                        </div>
                        <div class="chart-body">
                            ${this._renderDeptAccordionChart(depts, rows)}
                        </div>
                    </div>
                </div>

         <div id="main-table-wrap">
                    ${this._tableHTML("tbl-dept", ["Dept", "Total", "Present", "Half Present", "WO Present", "WO Half Present", "Weekly Off", "Single Punch", "Absent", "Avg Hours", "Rate"], pageRows, "dept-wise", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${rows.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, rows.length)} of ${rows.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderDeptWisePage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderDeptWisePage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderDeptWisePage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderDeptWisePage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,

                renderCharts: () => {
                    const legendItems = document.querySelectorAll(".dept-accordion .dept-acc-legend span",);
                    const accordion = document.querySelector(".dept-accordion");

                    legendItems.forEach((item) => {
                        item.addEventListener("mouseenter", () => {
                            const status = item.dataset.legend;
                            accordion.classList.add("dimmed");
                            document.querySelectorAll(".dept-acc-seg." + status).forEach((seg) => {
                                seg.classList.add("active-highlight");
                            });
                        });

                        item.addEventListener("mouseleave", () => {
                            accordion.classList.remove("dimmed");
                            document.querySelectorAll(".dept-acc-seg").forEach((seg) => {
                                seg.classList.remove("active-highlight");
                            });
                        });
                    });
                },
            };
        },
    
    
        _reRenderDeptWisePage(page) {
            const content = this._renderDeptWise(
                this._currentDeptWiseLogs,
                this._currentDeptWiseEmps,
                this._currentDeptWiseEmpMap,
                this._currentDeptWiseModel,
                page
            );
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        },

    
        _renderDeptDesignationDrilldown(dept, emps, logs, model, anchorEl) {
            const deptEmps = emps.filter((e) => e.dept === dept);
            const { dateFrom, dateTo } = model.state.filters;
            const groups = this._computeGroupedDayStats(deptEmps, logs, dateFrom, dateTo, (e) => e.designation || "Staff");
            const desigs = [...new Map(
                deptEmps.map(e => [
                    e.designation,
                    { name: e.designation || "Staff", sortOrder: e.designationSortOrder ?? 9999 }
                ])
            ).values()].sort((a, b) => {
                if (a.sortOrder !== b.sortOrder) {
                    return a.sortOrder - b.sortOrder;
                }
                return a.name.localeCompare(b.name);
            }).map(x => x.name);

            const old = document.getElementById("dept-desig-popover");
            if (old) {
                old.remove();
            }


            const chartEl = document.getElementById("ch-dept-bar");
            const chartCard = chartEl ? chartEl.closest(".chart-card") : null;

            if (!chartCard) {
                return;
            }

            chartCard.style.position = "relative";

            const cardRect = chartCard.getBoundingClientRect();
            const anchorRect = anchorEl.getBoundingClientRect();
            const topOffset = anchorRect.bottom - cardRect.top + 6;

            const popover = document.createElement("div");
            popover.id = "dept-desig-popover";
            popover.style.position = "absolute";
            popover.style.left = "60px";
            popover.style.right = "12px";
            popover.style.top = topOffset + "px";
            popover.style.background = "#fff";
            popover.style.border = "1px solid #e2e8f0";
            popover.style.borderRadius = "12px";
            popover.style.boxShadow = "0 12px 32px rgba(0,0,0,0.18)";
            popover.style.padding = "16px";
            popover.style.zIndex = "50";

            popover.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <strong>🔍 Dept: ${dept} - Designation Breakdown</strong>
                <button class="btn-drill btn-drill-back" id="dept-desig-popover-close">✕ Close</button>
            </div>
            <div id="ch-dept-desig-drill" style="min-height:200px;"></div>
        `;

            chartCard.appendChild(popover);

            document
                .getElementById("dept-desig-popover-close")
                .addEventListener("click", () => popover.remove());

            setTimeout(() => {
                Charts.stacked(
                    "ch-dept-desig-drill",
                    desigs,
                    [
                        { name: "Present", data: desigs.map((d) => groups[d].present), },
                        { name: "Half Present", data: desigs.map((d) => groups[d].halfPresent), },
                        { name: "Weekly Off", data: desigs.map((d) => groups[d].weeklyOff), },
                        { name: "Absent", data: desigs.map((d) => groups[d].absent), },
                    ],
                    `${dept} - Designation Attendance`,
                    null,
                    true,
                );
            }, 50);
        }
    });
})();
