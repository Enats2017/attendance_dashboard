/**
 * Attendance Logs (all tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Attendance Logs (all tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderAll(logs, emps, empMap, filters, page = 1) {
            this._currentAllLogs = logs;
            this._currentAllEmps = emps;
            this._currentAllEmpMap = empMap;
            this._currentAllFilters = filters;

            const { dateFrom, dateTo } = filters;
            const dayLogs = this._buildEmployeeDayLogs(emps, logs, dateFrom, dateTo);

            const pageSize = 25;
            const currentPage = page;
            const totalPages = Math.ceil(dayLogs.length / pageSize);
            const pageLogs = dayLogs.slice((currentPage - 1) * pageSize, currentPage * pageSize,)

            const rows = pageLogs.map((l) => {
                const e = empMap[l.empId] || {};
                const displayStatus = this._getDisplayStatus(l);
                const badgeCls =
                    displayStatus === "Present" || displayStatus === "WO Present" ? "badge-success" :
                    displayStatus === "Half Present" || displayStatus === "WO Half Present" ? "badge-warning" :
                    displayStatus === "Weekly Off" ? "badge-info" :
                    displayStatus === "Single Punch" ? "badge-warning" :
                    "badge-danger";

                return [
                    e.code || "-",
                    e.name || "-",
                    e.company || "-",
                    e.dept || "-",
                    e.designation || "-",
                    this._formatDate(l.date),
                    e.shiftGroupName || "-",
                    l.shiftName || e.shift || "-",
                    l.inTime || "-",
                    l.outTime || "-",
                    `<span class="badge ${badgeCls}">${displayStatus}</span>`,
                    this._actionViewLink(l, e, l.date),
                ];
            });

            this._lastData["all-attendance"] = dayLogs.map((l) => {
                const e = empMap[l.empId] || {};
                return {
                    ...this._commonCols(e),
                    ShiftGroup: e.shiftGroupName,
                    Shift: l.shiftName || e.shift,
                    Date: this._formatDate(l.date),
                    In: l.inTime,
                    Out: l.outTime,
                    Hours: l.hoursWorked,
                    LateIn: Number(l.lateBy) > 0 ? "Yes" : "No",
                    EarlyOut: Number(l.earlyBy) > 0 ? "Yes" : "No",
                    Status: this._getDisplayStatus(l),
                    DetailedStatus: l.detailedStatus,
                };
            });

            // ── Date-wise status breakdown (Present / Half Present / Weekly Off / Absent) ──
            const dates = [...new Set(logs.map((l) => l.date))].sort();
            const formattedDates = dates.map((d) => this._formatDate(d));

            const presentByDate = {};
            const halfByDate = {};
            const woPresentByDate = {};
            const woHalfPresentByDate = {};
            const woByDate = {};
            const singlePunchByDate = {};
            const absentByDate = {};

            dates.forEach((d) => {
                presentByDate[d] = 0;
                halfByDate[d] = 0;
                woPresentByDate[d] = 0;
                woHalfPresentByDate[d] = 0;
                woByDate[d] = 0;
                singlePunchByDate[d] = 0;
                absentByDate[d] = 0;
            });

            dayLogs.forEach((l) => {
                if (this._matchesStatus(l, "Present")) {
                    presentByDate[l.date]++;
                } else if (this._matchesStatus(l, "Half Present")) {
                    halfByDate[l.date]++;
                } else if (this._matchesStatus(l, "WO Present")) {
                    woPresentByDate[l.date]++;
                } else if (this._matchesStatus(l, "WO Half Present")) {
                    woHalfPresentByDate[l.date]++;
                } else if (this._matchesStatus(l, "Weekly Off")) {
                    woByDate[l.date]++;
                } else if (this._matchesStatus(l, "Single Punch")) {
                    singlePunchByDate[l.date]++;
                } else {
                    absentByDate[l.date]++;
                }
            });

            const byDept = this._countBy(logs, (l) => (empMap[l.empId] || {}).dept || "Unknown",);

            // ── In vs Out punch counts (moved here from Dashboard tab) ──
            const summaryStats = AppController.model.getSummaryStats();

            const totalIn = summaryStats.filteredIn;
            const totalOut = summaryStats.filteredOut;

            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);
            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderAllPage(${i})">
                    ${i}
                </button>
            `;
            }

            return {
                html: `
                <h2 class="section-title"><i class="ph-fill ph-stack"></i> All Attendance Records</h2>
                <div class="charts-grid">
                    ${this._chartCard("ch-all-trend", '<i class="ph ph-trend-up"></i>', "violet", "Daily Attendance Trend", "Click a segment for detail")}
                    ${this._chartCard("ch-all-dept", '<i class="ph ph-briefcase"></i>', "teal", "By Department (Punches)", "Click for detail")}
                </div>

                <h2 class="section-title" style="margin-top:32px;"><i class="ph-fill ph-chart-bar"></i> Employee Entry/Exit Overview</h2>
                <div style="display:flex; gap:24px; margin-bottom:24px; align-items:stretch;">
                    <div style="flex:0 0 280px; display:flex; flex-direction:column; gap:16px;">
                        <div id="card-total-in" class="stat-card info stat-card-clickable" style="flex:1; cursor:pointer;" data-punch-type="in"">
                            <div class="stat-icon"><i class="ph ph-sign-in"></i></div>
                            <div class="stat-content">
                                <span class="stat-label">Total In Punches</span>
                                <span class="stat-value">${totalIn}</span>
                                <span class="stat-card-hint">↓ click to view</span>
                            </div>
                        </div>
                        <div id="card-total-out" class="stat-card accent stat-card-clickable" style="flex:1; cursor:pointer;" data-punch-type="out"">
                            <div class="stat-icon"><i class="ph ph-sign-out"></i></div>
                            <div class="stat-content">
                                <span class="stat-label">Total Out Punches</span>
                                <span class="stat-value">${totalOut}</span>
                                <span class="stat-card-hint">↓ click to view</span>
                            </div>
                        </div>
                        <!-- card-manual-punches removed — already shown in the top summary row -->
                    </div>
                    <div style="flex:1; min-width:0;">
                        ${this._chartCard("ch-all-io", '<i class="ph-fill ph-chart-pie-slice"></i>', "sky", "In vs Out Distribution")}
                    </div>
                </div>

                <div id="main-table-wrap">
                    ${this._tableHTML("tbl-all", ["Code", "Name", "Company", "Department", "Designation", "Attendance Date", "Shift Group", "Shift", "In Time", "Out Time", "Status", "Action"], rows, "all-attendance", (currentPage - 1) * pageSize)}
                    <div class="pagination-bar">
                        <div class="pagination-text">
                            Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, dayLogs.length)} of ${dayLogs.length} records &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                        </div>
                        <div class="pagination-buttons">
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderAllPage(1)">«</button>
                            <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderAllPage(${currentPage - 1})">‹</button>
                            ${pageButtons}
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderAllPage(${currentPage + 1})">›</button>
                            <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderAllPage(${totalPages})">»</button>
                        </div>
                    </div>
                </div>
                
                <div id="drilldown-table" style="margin-top:16px"></div>
            `,

                renderCharts: () => {
                    Charts.stacked(
                        "ch-all-trend",
                        formattedDates,
                        [
                            { name: "Present", data: dates.map((d) => presentByDate[d]) },
                            { name: "Half Present", data: dates.map((d) => halfByDate[d]) },
                            { name: "WO Present", data: dates.map((d) => woPresentByDate[d]) },
                            { name: "WO Half Present", data: dates.map((d) => woHalfPresentByDate[d]) },
                            { name: "Weekly Off", data: dates.map((d) => woByDate[d]) },
                            { name: "Single Punch", data: dates.map((d) => singlePunchByDate[d]) },
                            { name: "Absent", data: dates.map((d) => absentByDate[d]) },
                        ],
                        "Daily Attendance",
                        (category, index, seriesIndex, seriesName) => {
                            const dateVal = dates[index];
                            const filteredLogs = dayLogs.filter((l) => l.date === dateVal && this._matchesStatus(l, seriesName),);
                            this._renderDrillDown(filteredLogs, `Date: ${formattedDates[index]} - ${seriesName}`, empMap);
                        },
                    );
                    Charts.donut(
                        "ch-all-dept",
                        Object.keys(byDept),
                        Object.values(byDept),
                        "Dept Distribution",
                        (dept) => this._renderDrillDown(logs.filter((l) => (empMap[l.empId] || {}).dept === dept,), `Department: ${dept}`, empMap),
                    );
                    // In vs Out donut (moved here from Dashboard tab)
                    Charts.donut("ch-all-io", ["In Punches", "Out Punches"], [totalIn, totalOut], "In vs Out");

                    document.getElementById("card-total-in")?.addEventListener("click", () => {
                        const inPunchLogs = logs.filter(l => (parseFloat(l.present) > 0 || l.missedOutPunch == 1) && l.isManualPunch !== 1);
                        this._renderDrillDown(inPunchLogs, "Total In Punches", empMap);
                    });

                    document.getElementById("card-total-out")?.addEventListener("click", () => {
                        const outPunchLogs = logs.filter(l => parseFloat(l.present) > 0 && l.missedInPunch != 1 && l.isManualPunch !== 1);
                        this._renderDrillDown(outPunchLogs, "Total Out Punches", empMap);
                    });
                },
            };
        },

    
        _reRenderAllPage(page) {
            const content = this._renderAll(
                this._currentAllLogs,
                this._currentAllEmps,
                this._currentAllEmpMap,
                this._currentAllFilters,
                page
            );
            document.querySelector(".tab-pane-container").innerHTML = content.html;
            content.renderCharts();
        }
    });
})();
