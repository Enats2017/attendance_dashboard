/**
 * Critical Alerts (special tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Critical Alerts (special tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderSpecial(logs, emps, empMap, filters, model, npPage = 1, spPage = 1) {
            const noPunchGroups = model.findNoPunchEmployees();
            const singlePunchGroups = model.getSinglePunchEmployeesGrouped();

            const punchFreq = model.getPunchFrequency();
            const punchFreqDayCount = {
                zeroPunches: new Set(),
                punches1to5: new Set(),
                punches6to10: new Set()
            };

            const punchFreqItems = {
                zeroPunches: model.getZeroPunchEmployees(),
                punches1to5: model.get1to5PunchEmployees(),
                punches6to10: model.get6to10PunchEmployees()
            };

            Object.keys(punchFreqItems).forEach((bucketKey) => {
                const bucketItems = punchFreqItems[bucketKey] || [];

                bucketItems.forEach(({ emp, date, log }) => {
                    if (!emp) {
                        return;
                    }
                    const punchDate = date || log?.date;
                    if (punchDate) {
                        punchFreqDayCount[bucketKey].add(`${emp.id}_${punchDate}`);
                    }
                });
            });

            const punchFreqCardsHtml = `
            <div class="stat-card punch-frequency-card danger stat-card-clickable" data-punch-freq="zeroPunches" onclick="AppController.view._showPunchFrequencyBreakdown('zeroPunches')" style="position:relative;">
                <button class="stat-card-download-btn" title="Download 0 Punches Excel" onclick="event.stopPropagation(); AppController.view._downloadPunchFrequencyExcel('zeroPunches')">
                    <i class="ph ph-download-simple"></i>
                </button>

                <div class="stat-icon">
                    <i class="ph ph-prohibit"></i>
                </div>

                <div class="stat-content">
                    <span class="stat-label">
                        0 Punches
                    </span>

                    <span class="stat-label">
                        Employees:
                    </span>

                    <span class="stat-value">
                        ${punchFreq.zeroPunches}
                    </span>

                    <span class="stat-label">
                        Days:
                    </span>

                    <span class="stat-value">
                        ${punchFreqDayCount.zeroPunches.size}
                    </span>

                    <span class="stat-card-hint">
                        ↓ click to view
                    </span>

                </div>
            </div>


            <div class="stat-card punch-frequency-card warning stat-card-clickable" data-punch-freq="punches1to5" onclick="AppController.view._showPunchFrequencyBreakdown('punches1to5')" style="position:relative;">
                <button class="stat-card-download-btn" title="Download 1-5 Punches Excel" onclick="event.stopPropagation(); AppController.view._downloadPunchFrequencyExcel('punches1to5')">
                    <i class="ph ph-download-simple"></i>
                </button>

                <div class="stat-icon">
                    <i class="ph ph-hash"></i>
                </div>

                <div class="stat-content">
                    <span class="stat-label">
                        1-5 Punches
                    </span>

                    <span class="stat-label">
                        Employees:
                    </span>

                    <span class="stat-value">
                        ${punchFreq.punches1to5}
                    </span>

                    <span class="stat-label">
                        Days:
                    </span>

                    <span class="stat-value">
                        ${punchFreqDayCount.punches1to5.size}
                    </span>

                    <span class="stat-card-hint">
                        ↓ click to view
                    </span>
                </div>
            </div>

            <div class="stat-card punch-frequency-card info stat-card-clickable" data-punch-freq="punches6to10" onclick="AppController.view._showPunchFrequencyBreakdown('punches6to10')" style="position:relative;">
                <button class="stat-card-download-btn" title="Download 6-10 Punches Excel" onclick="event.stopPropagation(); AppController.view._downloadPunchFrequencyExcel('punches6to10')">
                    <i class="ph ph-download-simple"></i>
                </button>

                <div class="stat-icon">
                    <i class="ph ph-hash"></i>
                </div>

                <div class="stat-content">
                    <span class="stat-label">
                        6-10 Punches
                    </span>

                    <span class="stat-label">
                        Employees:
                    </span>

                    <span class="stat-value">
                        ${punchFreq.punches6to10}
                    </span>

                    <span class="stat-label">
                        Days:
                    </span>

                    <span class="stat-value">
                        ${punchFreqDayCount.punches6to10.size}
                    </span>

                    <span class="stat-card-hint">
                        ↓ click to view
                    </span>
                </div>
            </div>
        `;

            const noPunchPageSize = 10;
            const noPunchCurrentPage = npPage;
            const totalNoPunchPages = Math.max(1, Math.ceil(noPunchGroups.length / noPunchPageSize));
            const noPunchPageGroups = noPunchGroups.slice((noPunchCurrentPage - 1) * noPunchPageSize, noPunchCurrentPage * noPunchPageSize);

            const noPunchRowsHtml = noPunchPageGroups.map((g) => {
                const severityStyle = this._getSeverityStyle(g.count);
                return `
                <tr style="cursor:pointer;${severityStyle}" onclick="AppController.view._showNoPunchEmployeeDrilldown('${g.emp.id}')">
                    <td><b>${g.emp.code || "-"}</b></td>
                    <td>${g.emp.name || "-"}</td>
                    <td>${g.emp.dept || "-"}</td>
                    <td>${g.emp.designation || "-"}</td>
                    <td>${g.emp.shift || "-"}</td>
                    <td>${g.emp.company || "-"}</td>
                    <td>
                        <span class="badge ${g.count >= 5 ? "badge-danger" : "badge-info"}">
                            ${g.count}
                            No Punch Day${g.count > 1 ? "s" : ""}
                        </span>
                    </td>
                </tr>
            `;
            }).join("");

            this._currentNoPunchGroups = noPunchGroups;
            this._currentNoPunchPage = noPunchCurrentPage;

            let noPunchPageButtons = "";
            const npStartPage = Math.max(1, noPunchCurrentPage - 2);
            const npEndPage = Math.min(totalNoPunchPages, noPunchCurrentPage + 2);

            for (let i = npStartPage; i <= npEndPage; i++) {
                noPunchPageButtons += `
                <button class="btn-page ${i === noPunchCurrentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderNoPunchPage(${i})">
                    ${i}
                </button>
            `;
            }

            const singlePunchPageSize = 10;
            const singlePunchCurrentPage = spPage;
            const totalSinglePunchPages = Math.max(1, Math.ceil(singlePunchGroups.length / singlePunchPageSize));
            const singlePunchPageGroups = singlePunchGroups.slice((singlePunchCurrentPage - 1) * singlePunchPageSize, singlePunchCurrentPage * singlePunchPageSize);

            const singlePunchRowsHtml = singlePunchPageGroups.map((g) => {
                const severityStyle = this._getSeverityStyle(g.count);
                return `
                <tr style="cursor:pointer;${severityStyle}" onclick="AppController.view._showSinglePunchEmployeeDrilldown('${g.emp.id}')">
                    <td><b>${g.emp.code || "-"}</b></td>
                    <td>${g.emp.name || "-"}</td>
                    <td>${g.emp.dept || "-"}</td>
                    <td>${g.emp.designation || "-"}</td>
                    <td>${g.emp.shift || "-"}</td>
                    <td>${g.emp.company || "-"}</td>
                    <td>
                        <span class="badge ${g.count >= 3 ? "badge-danger" : "badge-info"}">
                            ${g.count}
                            Single Punch Day${g.count > 1 ? "s" : ""}
                        </span>
                    </td>
                </tr>
            `;
            }).join("");

            this._currentSinglePunchGroups = singlePunchGroups;
            this._currentSinglePunchPage = singlePunchCurrentPage;

            let singlePunchPageButtons = "";
            const spStartPage = Math.max(1, singlePunchCurrentPage - 2);
            const spEndPage = Math.min(totalSinglePunchPages, singlePunchCurrentPage + 2);

            for (let i = spStartPage; i <= spEndPage; i++) {
                singlePunchPageButtons += `
                <button class="btn-page ${i === singlePunchCurrentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderSinglePunchPage(${i})">
                    ${i}
                </button>
            `;
            }

            return {
                html: `
                <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:0 0 12px;display:flex;align-items:center;gap:8px;">
                    Punch Frequency Alerts
                    <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
                </div>
                <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); margin-bottom:20px;">
                    ${punchFreqCardsHtml}
                </div>
                <div id="punch-freq-category-drilldown" style="margin-bottom:8px;"></div>
                <div id="punch-freq-final-drilldown" style="margin-bottom:20px;"></div>

                <h2 class="section-title">
                    <i class="ph-fill ph-warning-circle"></i>
                    Critical Alerts
                </h2>

                <div class="table-wrap" id="special-np-section" style="margin-bottom:20px">
                    <div class="table-header">
                        <h3>🚩 No Punch ≥ 5 Days</h3>
                    </div>
                    <div id="special-np-table-wrap">
                        <div style="overflow-x:auto">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>Code</th>
                                        <th>Name</th>
                                        <th>Dept</th>
                                        <th>Designation</th>
                                        <th>Shift</th>
                                        <th>Company</th>
                                        <th>No Punch Days</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${noPunchRowsHtml}
                                </tbody>
                            </table>
                        </div>

                        <div class="pagination-bar">
                            <div class="pagination-text">
                                Showing ${(noPunchCurrentPage - 1) * noPunchPageSize + 1} – ${Math.min(noPunchCurrentPage * noPunchPageSize, noPunchGroups.length)} of ${noPunchGroups.length} employees &nbsp;·&nbsp; Page ${noPunchCurrentPage} of ${totalNoPunchPages}
                            </div>
                            <div class="pagination-buttons">
                                <button class="btn-page" ${noPunchCurrentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(1)">
                                    «
                                </button>
                                <button class="btn-page" ${noPunchCurrentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(${noPunchCurrentPage - 1})">
                                    ‹
                                </button>

                                ${noPunchPageButtons}

                                <button class="btn-page" ${noPunchCurrentPage === totalNoPunchPages ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(${noPunchCurrentPage + 1})">
                                    ›
                                </button>

                                <button class="btn-page" ${noPunchCurrentPage === totalNoPunchPages ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(${totalNoPunchPages})">
                                    »
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="table-wrap" id="special-sp-section">
                    <div class="table-header">
                        <h3>⚡ Single Punch</h3>
                    </div>
                    <div id="special-sp-table-wrap">
                        <div style="overflow-x:auto">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>Code</th>
                                        <th>Name</th>
                                        <th>Dept</th>
                                        <th>Designation</th>
                                        <th>Shift</th>
                                        <th>Company</th>
                                        <th>Single Punch Days</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${singlePunchRowsHtml}
                                </tbody>
                            </table>
                        </div>

                        <div class="pagination-bar">
                            <div class="pagination-text">
                                Showing ${(singlePunchCurrentPage - 1) * singlePunchPageSize + 1} – ${Math.min(singlePunchCurrentPage * singlePunchPageSize, singlePunchGroups.length)} of ${singlePunchGroups.length} employees &nbsp;·&nbsp; Page ${singlePunchCurrentPage} of ${totalSinglePunchPages}
                            </div>
                            <div class="pagination-buttons">
                                <button class="btn-page" ${singlePunchCurrentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(1)">
                                    «
                                </button>
                                <button class="btn-page" ${singlePunchCurrentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(${singlePunchCurrentPage - 1})">
                                    ‹
                                </button>

                                ${singlePunchPageButtons}
                                <button class="btn-page" ${singlePunchCurrentPage === totalSinglePunchPages ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(${singlePunchCurrentPage + 1})">
                                    ›
                                </button>
                                <button class="btn-page" ${singlePunchCurrentPage === totalSinglePunchPages ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(${totalSinglePunchPages})">
                                    »
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `,

                renderCharts: () => {},
            };
        },


        _showNoPunchEmployeeDrilldown(empId) {
            const groups = this._currentNoPunchGroups || [];

            const group = groups.find((g) => String(g.emp.id) === String(empId));

            if (!group) {
                return;
            }

            const rows = group.logs.map(({ date, status }) => [
                group.emp.code || "-",
                group.emp.name || "-",
                group.emp.company || "-",
                group.emp.dept || "-",
                group.emp.designation || "-",
                group.emp.shift || "-",
                this._formatDate(date),
                status === "weeklyOff" ? "Weekly Off" : "Absent",
            ]);

            const headers = ["Code", "Name", "Company", "Department", "Designation", "Shift", "Date", "Status",]; 
            const wrap = document.getElementById("special-np-section");

            if (!wrap) {
                return;
            }

            this._currentNoPunchDetailRows = rows;
            this._currentNoPunchDetailHeaders = headers;

            wrap.innerHTML = `
            <div class="table-header no-punch-detail-header">
                <h3>🚩 No Punch Details</h3>
                <button class="single-punch-detail-back" onclick="AppController.view._restoreNoPunchGroups()">
                    ← Back
                </button>
            </div>

            <div class="no-punch-detail-table-wrap">
                ${this._buildPaginatedTable(rows, headers, 1, 10, "tbl-no-punch-detail", "_reRenderNoPunchDetailPage")}
            </div>
        `;
        },


        _restoreNoPunchGroups() {
            const groups = this._currentNoPunchGroups || [];
            const pageSize = 10;
            const currentPage = this._currentNoPunchPage || 1;
            const totalPages = Math.max(1, Math.ceil(groups.length / pageSize));
            const pageGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            const rowsHtml = pageGroups.map((g) => {
                const severityStyle = this._getSeverityStyle(g.count);
                return `
                <tr style="cursor:pointer;${severityStyle}" onclick="AppController.view._showNoPunchEmployeeDrilldown('${g.emp.id}')">
                    <td><b>${g.emp.code || "-"}</b></td>
                    <td>${g.emp.name || "-"}</td>
                    <td>${g.emp.dept || "-"}</td>
                    <td>${g.emp.designation || "-"}</td>
                    <td>${g.emp.shift || "-"}</td>
                    <td>${g.emp.company || "-"}</td>
                    <td>
                        <span class="badge ${g.count >= 5 ? "badge-danger" : "badge-info"}">${g.count}No Punch Day${g.count > 1 ? "s" : ""}</span>
                    </td>
                </tr>
            `;
            }).join("");


            let pageButtons = "";
            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);

            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderNoPunchPage(${i})">
                    ${i}
                </button>
            `;
            }

            const wrap = document.getElementById("special-np-section");

            if (!wrap) {
                return;
            }


            wrap.innerHTML = `
            <div class="table-header">
                <h3>🚩 No Punch ≥ 5 Days</h3>
            </div>

            <div id="special-np-table-wrap">
                <div style="overflow-x:auto">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Code</th>
                                <th>Name</th>
                                <th>Dept</th>
                                <th>Designation</th>
                                <th>Shift</th>
                                <th>Company</th>
                                <th>No Punch Days</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </div>

                <div class="pagination-bar">
                    <div class="pagination-text">
                        Showing ${(currentPage - 1) * pageSize + 1} – ${Math.min(currentPage * pageSize, groups.length)} of ${groups.length} employees &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                    </div>
                    <div class="pagination-buttons">
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(1)">
                            «
                        </button>
                        <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(${currentPage - 1})">
                            ‹
                        </button>

                        ${pageButtons}

                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(${currentPage + 1})">
                            ›
                        </button>
                        <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderNoPunchPage(${totalPages})">
                            »
                        </button>
                    </div>
                </div>
            </div>
        `;
        },


        _showSinglePunchEmployeeDrilldown(empId) {
            const groups = this._currentSinglePunchGroups || [];
            const group = groups.find((g) => String(g.emp.id) === String(empId));
            if (!group) {
                return;
            }

            const rows = group.logs.map(({ log, date }) => [
                group.emp.code || "-",
                group.emp.name || "-",
                group.emp.company || "-",
                group.emp.dept || "-",
                group.emp.designation || "-",
                group.emp.shift || "-",
                this._formatDate(date),
                log?.inTime || "-",
                log?.outTime || "-",
                log?.inTime ? "OUT Punch Missing" : "IN Punch Missing",
            ]);

            const headers = ["Code", "Name", "Company", "Department", "Designation", "Shift", "Date", "In Time", "Out Time", "Missing Punch"];

            const wrap = document.getElementById("special-sp-section");

            if (!wrap) {
                return;
            }

            this._currentSinglePunchDetailRows = rows;
            this._currentSinglePunchDetailHeaders = headers;

            wrap.innerHTML = `
            <div class="table-header single-punch-detail-header">
                <h3>⚡ Single Punch Details</h3>
                <button class="single-punch-detail-back" onclick="AppController.view._restoreSinglePunchGroups()">← Back</button>
            </div>
            <div class="single-punch-detail-table-wrap">
                ${this._buildPaginatedTable(rows, headers, 1, 10, "tbl-single-punch-detail", "_reRenderSinglePunchDetailPage")}
            </div>
        `;
        },


        _reRenderNoPunchDetailPage(page) {
            const rows = this._currentNoPunchDetailRows || [];
            const headers = this._currentNoPunchDetailHeaders || ["Code", "Name", "Company", "Department", "Designation", "Shift", "Date", "Status"];
            const wrap = document.querySelector("#special-np-section .no-punch-detail-table-wrap");

            if (!wrap) {
                return;
            }

            wrap.innerHTML = this._buildPaginatedTable(rows, headers, page, 10, "tbl-no-punch-detail", "_reRenderNoPunchDetailPage");
        },

    
        _restoreSinglePunchGroups() {
            const groups = this._currentSinglePunchGroups || [];
            const pageSize = 10;
            const currentPage = this._currentSinglePunchPage || 1;
            const totalPages = Math.max(1, Math.ceil(groups.length / pageSize));
            const pageGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            const rowsHtml = pageGroups.map((g) => {
                const isRepeat = g.count >= 3;
                const severityStyle = this._getSeverityStyle(g.count);

                return `
                <tr style="cursor:pointer;${severityStyle}" onclick="AppController.view._showSinglePunchEmployeeDrilldown('${g.emp.id}')">
                    <td><b>${g.emp.code || "-"}</b></td>
                    <td>${g.emp.name || "-"}</td>
                    <td>${g.emp.dept || "-"}</td>
                    <td>${g.emp.designation || "-"}</td>
                    <td>${g.emp.shift || "-"}</td>
                    <td>${g.emp.company || "-"}</td>
                    <td>
                        <span class="badge ${isRepeat ? "badge-danger" : "badge-info"}">
                            ${g.count}
                            Single Punch Day${g.count > 1 ? "s" : ""}
                        </span>
                    </td>
                </tr>
            `;
            }).join("");

            let pageButtons = "";

            const startPage = Math.max(1, currentPage - 2);
            const endPage = Math.min(totalPages, currentPage + 2);

            for (let i = startPage; i <= endPage; i++) {
                pageButtons += `
                <button class="btn-page ${i === currentPage ? "btn-page-active" : ""}" onclick="AppController.view._reRenderSinglePunchPage(${i})">
                    ${i}
                </button>
            `;
            }

            const wrap = document.getElementById("special-sp-section");

            if (!wrap) {
                return;
            }

            wrap.innerHTML = `
            <div class="table-header">
                <h3>⚡ Single Punch</h3>
            </div>
            <div style="overflow-x:auto">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Code</th>
                            <th>Name</th>
                            <th>Dept</th>
                            <th>Designation</th>
                            <th>Shift</th>
                            <th>Company</th>
                            <th>Single Punch Days</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>

            <div class="pagination-bar">
                <div class="pagination-text">
                    Showing ${(currentPage - 1) * pageSize + 1}– ${Math.min(currentPage * pageSize, groups.length)} of ${groups.length} employees &nbsp;·&nbsp; Page ${currentPage} of ${totalPages}
                </div>

                <div class="pagination-buttons">
                    <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(1)">
                        «
                    </button>

                    <button class="btn-page" ${currentPage === 1 ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(${currentPage - 1})">
                        ‹
                    </button>

                    ${pageButtons}

                    <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(${currentPage + 1})">
                        ›
                    </button>

                    <button class="btn-page" ${currentPage === totalPages ? "disabled" : ""} onclick="AppController.view._reRenderSinglePunchPage(${totalPages})">
                        »
                    </button>
                </div>
            </div>
        `;
        },


        _reRenderSinglePunchDetailPage(page) {
            const rows = this._currentSinglePunchDetailRows || [];
            const headers = this._currentSinglePunchDetailHeaders || ["Code", "Name", "Company", "Department", "Designation", "Shift", "Date", "In Time", "Out Time", "Missing Punch"];
            const wrap = document.querySelector("#special-sp-section .single-punch-detail-table-wrap");

            if (!wrap) {
                return;
            }

            wrap.innerHTML = this._buildPaginatedTable(rows, headers, page, 10, "tbl-single-punch-detail", "_reRenderSinglePunchDetailPage");
        },

    
        _reRenderNoPunchPage(page) {
            this._currentNoPunchPage = page;
            this._restoreNoPunchGroups();
        },


        _reRenderSinglePunchPage(page) {
            this._currentSinglePunchPage = page;
            this._restoreSinglePunchGroups();
        },


        _showPunchFrequencyBreakdown(bucketKey) {
            document.querySelectorAll('[data-punch-freq]').forEach(c => c.classList.remove('active'));

            const card = this.app.querySelector(`[data-punch-freq="${bucketKey}"]`);
            if (card) {
                card.classList.add('active');
            }

            this._closeStatCardDrilldown();
            this._closePunchFreqCompanyCards();

            const getterMap = {
                zeroPunches: 'getZeroPunchEmployees',
                punches1to5: 'get1to5PunchEmployees',
                punches6to10: 'get6to10PunchEmployees',
            };

            const items = AppController.model[getterMap[bucketKey]]();

            this._currentPunchFreqData = { bucketKey, items };

            const labelMap = {
                zeroPunches: '0 Punches',
                punches1to5: '1-5 Punches',
                punches6to10: '6-10 Punches',
            };

            const mergeCat = (rawCat) => rawCat || "OTHER";

            const categoryOrder = ["ON-ROLL", "CC", "CONTRACTOR", "OUTSOURCE", "OTHER"];

            const categoryLabels = {
                "ON-ROLL": "ON-ROLL",
                "CC": "COMPANY CONTRACT (CC)",
                "CONTRACTOR": "CONTRACTOR",
                "OUTSOURCE": "OUTSOURCE",
                "OTHER": "UNASSIGNED",
            };

            const colorCls = ["info", "success", "warning", "accent", "danger"];

            const catEmpIds = {};
            const catCompanies = {};
            const catPunchDays = {};

            items.forEach(({ emp, date, log }) => {
                if (!emp) {
                    return;
                }

                const cat = mergeCat(emp.companyCategory);

                if (!catEmpIds[cat]) {
                    catEmpIds[cat] = new Set();
                }

                if (!catCompanies[cat]) {
                    catCompanies[cat] = new Set();
                }

                if (!catPunchDays[cat]) {
                    catPunchDays[cat] = new Set();
                }

                catEmpIds[cat].add(emp.id);

                if (emp.company) {
                    catCompanies[cat].add(emp.company);
                }

                const punchDate = date || log?.date;

                if (punchDate) {
                    catPunchDays[cat].add(`${emp.id}_${punchDate}`);
                }
            });

            const cardsHtml = categoryOrder.filter((cat) => {
                return catEmpIds[cat] && catEmpIds[cat].size > 0;
            }).map((cat, i) => {
                const companyNames = catCompanies[cat] ? [...catCompanies[cat]] : [];
                const companyCount = companyNames.length;
                const employeeCount = catEmpIds[cat].size;
                const punchDayCount = catPunchDays[cat] ? catPunchDays[cat].size : 0;
                const catLabel = categoryLabels[cat] || cat;
                const bottomText = companyCount > 1 ? `(${companyCount} Companies)` : "↓ click to view";

                const topLabel = `
                <div class="punch-frequency-category-title">
                    ${this._escapeAttr(catLabel)}
                </div>
            `;

                if (companyCount === 1) {
                    return `
                    <div class="stat-card punch-frequency-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-punch-freq-category="${this._escapeAttr(cat)}" onclick="AppController.view._showPunchFrequencyCategorySelected('${this._escapeAttr(cat)}')">
                        ${topLabel}

                        <div class="stat-icon">
                            <i class="ph ph-buildings"></i>
                        </div>

                        <div class="stat-content">
                            <span class="stat-label">
                                ${this._escapeAttr(companyNames[0])}
                            </span>

                            <span class="stat-label" style="font-weight:400;">
                                Employees:
                            </span>

                            <span class="stat-value">
                                ${employeeCount}
                            </span>

                            <span class="stat-label" style="font-weight:400;">
                                Days:
                            </span>

                            <span class="stat-value">
                                ${punchDayCount}
                            </span>

                            <span class="stat-card-hint">
                                ${bottomText}
                            </span>
                        </div>
                    </div>
                `;
                }

                return `
                <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-punch-freq-category="${this._escapeAttr(cat)}" onclick="AppController.view._showPunchFrequencyCategorySelected('${this._escapeAttr(cat)}')">
                    ${topLabel}

                    <div class="stat-icon">
                        <i class="ph ph-buildings"></i>
                    </div>

                    <div class="stat-content">
                        <span class="stat-label" style="font-weight:400;">
                            Employees:
                        </span>

                        <span class="stat-value">
                            ${employeeCount}
                        </span>

                        <span class="stat-label" style="font-weight:400;">
                            Days:
                        </span>

                        <span class="stat-value">
                            ${punchDayCount}
                        </span>

                        <span class="stat-card-sub">
                            (${companyCount} Companies)
                        </span>
                    </div>
                </div>
            `;
            }).join("");

            const panel = document.getElementById("punch-freq-category-drilldown");

            if (!panel) {
                return;
            }

            panel.innerHTML = `
            <div style="font-size:13px; font-weight:600; text-transform:uppercase; letter-spacing:0.06em; color:#334155; margin:0 0 12px; display:flex; align-items:center; gap:8px;">
                ${labelMap[bucketKey]} — BY COMPANY CATEGORY
                <span style="flex:1; height:1px; background:#64748b; display:block; border-radius:2px;"></span>
            </div>

            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${
                    cardsHtml || '<p style="padding:16px;color:#94a3b8;">No records found.</p>'
                }
            </div>

            <div id="punch-freq-company-drilldown" style="margin-top:8px;"></div>
        `;

            panel.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        },


        _showPunchFrequencyCategorySelected(category) {
            document.querySelectorAll('[data-punch-freq-category]').forEach(c => c.classList.remove('active'));
            const card = this.app.querySelector(`[data-punch-freq-category="${category}"]`);
            if (card) {
                card.classList.add('active');
            }
            this._closeStatCardDrilldown();

            const data = this._currentPunchFreqData;
            if (!data) {
                return;
            }
            const { bucketKey, items } = data;

            const mergeCat = (rawCat) => rawCat || "OTHER";
            // IMPORTANT: filter the original items — do NOT remap to {log:null},
            // otherwise punch dates for 1-5 / 6-10 get lost.
            const catItems = items.filter(({ emp }) => mergeCat(emp.companyCategory) === category);

            const companyEmpIds = {};
            catItems.forEach(({ emp }) => {
                if (!companyEmpIds[emp.company]) {
                    companyEmpIds[emp.company] = new Set();
                }
                companyEmpIds[emp.company].add(emp.id);
            });
            const companies = Object.keys(companyEmpIds);
            const colorCls = ["info", "success", "warning", "accent", "danger"];

            this._currentPunchFreqCategoryData = { bucketKey, category, catItems };

            if (companies.length === 1) {
                this._showPunchFrequencyCompanyDrilldown(companies[0]);
                return;
            }

            const cardsHtml = companies.map((c, i) => `
            <div class="stat-card ${colorCls[i % colorCls.length]} stat-card-clickable" data-punch-freq-company="${this._escapeAttr(c)}" onclick="AppController.view._showPunchFrequencyCompanyDrilldown('${this._escapeAttr(c)}')">
                <div class="stat-icon"><i class="ph ph-buildings"></i></div>
                <div class="stat-content">
                    <span class="stat-label">${this._escapeAttr(c)}</span>
                    <span class="stat-value">${companyEmpIds[c].size}</span>
                    <span class="stat-card-hint">↓ click to view</span>
                </div>
            </div>
        `).join("");

            const panel = document.getElementById("punch-freq-company-drilldown");
            if (!panel) {
                return;
            }
            panel.style.display = "block";
            panel.innerHTML = `
            <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#334155;margin:24px 0 12px;display:flex;align-items:center;gap:8px;">
                ${category} — COMPANIES
                <span style="flex:1;height:1px;background:#64748b;display:block;border-radius:2px;"></span>
            </div>
            <div class="summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
                ${cardsHtml}
            </div>
        `;
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
        },


        _showPunchFrequencyCompanyDrilldown(company) {
            document.querySelectorAll('[data-punch-freq-company]').forEach(c => c.classList.remove('active'));

            const card = this.app.querySelector(`[data-punch-freq-company="${company}"]`);

            if (card) {
                card.classList.add('active');
            }

            const data = this._currentPunchFreqCategoryData;

            if (!data) {
                return;
            }

            const { bucketKey, category, catItems } = data;

            const companyItems = catItems.filter(({ emp }) => emp && emp.company === company);

            const items = companyItems;

            this._renderStatCardDrilldown(bucketKey + "_" + category + "_" + company, items, 1, "punch-freq-final-drilldown", "AppController.view._closePunchFreqFinalDrilldown()");
        },


        _closePunchFreqCompanyCards() {
            const panel = document.getElementById("punch-freq-company-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll('[data-punch-freq-company]').forEach(c => c.classList.remove('active'));
            this._closePunchFreqFinalDrilldown();
        },

        _closePunchFreqFinalDrilldown() {
            const panel = document.getElementById("punch-freq-final-drilldown");
            if (panel) {
                panel.style.display = "none";
                panel.innerHTML = "";
            }
            document.querySelectorAll('[data-punch-freq-company]').forEach(c => c.classList.remove('active'));
        },


        _downloadPunchFrequencyExcel(bucketKey) {
            const getterMap = {
                zeroPunches: 'getZeroPunchEmployees',
                punches1to5: 'get1to5PunchEmployees',
                punches6to10: 'get6to10PunchEmployees',
            };
            const items = AppController.model[getterMap[bucketKey]]();
            if (!items || !items.length) {
                return;
            }

            const hasDates = items.some((it) => it.log && (it.date || it.log.date));

            const exportData = items.map(({ log, emp, date }) => {
                const base = {
                    ...this._commonCols(emp),
                    TeamName: emp?.teamName,
                    ShiftGroup: emp?.shiftGroupName,
                };
                if (hasDates) {
                    base.Date = this._formatDate(date || log?.date);
                    base.In = log?.inTime || "";
                    base.Out = log?.outTime || "";
                    base.Status = log?.status || "";
                }
                return base;
            });

            const labelMap = { zeroPunches: "0-punches", punches1to5: "1-5-punches", punches6to10: "6-10-punches" };
            this.exportExcel(exportData, (labelMap[bucketKey] || bucketKey) + "-all");
        }
    });
})();
