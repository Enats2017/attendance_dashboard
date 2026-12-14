/**
 * Employee Data Alerts (data_quality tab) module
 * Methods are attached to AttendanceModel.prototype (shared functions stay in js/model.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceModel === "undefined") {
        console.error("Employee Data Alerts (data_quality tab) model must be loaded after js/model.js");
        return;
    }

    Object.assign(AttendanceModel.prototype, {
            findMissingDataEmployees() {
                const { emps } = this.getFilteredData();
                const result = [];

                const staffTeamId = this.state.teamConfig?.staffTeamId ?? 7;
                const workerTeamId = this.state.teamConfig?.workerTeamId ?? 6;
                const contractTeamId = this.state.teamConfig?.contractTeamId ?? 8;
                const consultantTeamId = this.state.teamConfig?.consultantTeamId ?? 9;
                const placeholderIds = this.state.placeholderIds || {
                    designation: [], department: [], company: [], shiftGroup: [], location: []
                };

                emps.forEach(emp => {
                    const issues = [];
                    const addIssue = (field, reason, rawValue) => {
                        issues.push({ field, reason, rawValue: rawValue ?? null });
                    };

                    if (!emp.code) {
                        addIssue('Employee Code', 'missing', emp.code);
                    }
                    if (!emp.name) {
                        addIssue('Name', 'missing', emp.name);
                    }
                    if (!emp.dobRaw) {
                        addIssue('DOB', 'missing', emp.dobRaw);
                    }
                    if (!emp.genderRaw) {
                        addIssue('Gender', 'missing', emp.genderRaw);
                    }

                    if (emp.categoryIdRaw === null || emp.categoryIdRaw === undefined || emp.categoryIdRaw === '') {
                        addIssue('Category', 'missing', emp.categoryIdRaw);
                    }
                    const validTeamIds = [staffTeamId, workerTeamId, contractTeamId, consultantTeamId];
                    if (emp.team === null || emp.team === undefined || !validTeamIds.includes(emp.team)) {
                        addIssue('Team', 'unassigned/invalid', emp.team);
                    }
                    if (!emp.designationRaw) {
                        addIssue('Designation', 'missing id', emp.designationRaw);
                    } else if (!emp.designationNameRaw) {
                        addIssue('Designation', 'invalid link (id has no matching name)', emp.designationId);
                    } else if (this._isPlaceholderValue(emp.designationNameRaw) || (placeholderIds.designation || []).includes(emp.designationId)) {
                        addIssue('Designation', 'placeholder value', emp.designationId);
                    }
                    if (!emp.shiftGroupId || (placeholderIds.shiftGroup || []).includes(emp.shiftGroupId)) {
                        addIssue('Shift Group', 'not set', emp.shiftGroupId);
                    }
                    if (!emp.doj) {
                        addIssue('DOJ', 'missing', emp.doj);
                    }
                    if (emp.dobRaw && emp.dobRaw.slice(0, 4) === '1900') {
                        addIssue('DOB', 'invalid placeholder year (1900)', emp.dobRaw);
                    } else if (emp.dobRaw && emp.doj && emp.dobRaw.slice(0, 10) === emp.doj.slice(0, 10)) {
                        addIssue('DOB', 'same as DOJ', emp.dobRaw);
                        addIssue('DOJ', 'same as DOB', emp.doj);
                    }
                    if (this._isPlaceholderValue(emp.company) || (placeholderIds.company || []).includes(emp.companyId)) {
                        addIssue('Company', 'not set', emp.companyId);
                    }
                    if (this._isPlaceholderValue(emp.dept) || (placeholderIds.department || []).includes(emp.deptId)) {
                        addIssue('Department', 'not set', emp.deptId);
                    }
                    if (this._isPlaceholderValue(emp.location) || (placeholderIds.location || []).includes(emp.locationId)) {
                        addIssue('Location', 'not set', emp.locationId);
                    }

                    if (issues.length > 0) {
                        result.push({ emp, issues, missingFields: issues.map(i => i.field) });
                    }
                });

                return result;
            }
    });
})();
