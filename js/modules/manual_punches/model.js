/**
 * Manual Punches (manual_punch tab) module
 * Methods are attached to AttendanceModel.prototype (shared functions stay in js/model.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceModel === "undefined") {
        console.error("Manual Punches (manual_punch tab) model must be loaded after js/model.js");
        return;
    }

    Object.assign(AttendanceModel.prototype, {
            getManualPunchByShift() {
                const items = this.getManualPunchEmployees(); 
                const groups = {};
                items.forEach(({ log, emp }) => {
                    const shiftName = log.shiftName || emp.shift || 'No Shift';
                    if (!groups[shiftName]) {
                        groups[shiftName] = { shiftName, count: 0, empSet: new Set() };
                    }
                    groups[shiftName].count++;
                    groups[shiftName].empSet.add(emp.id);
                });
                return Object.values(groups)
                    .map(g => ({ shiftName: g.shiftName, count: g.count, empCount: g.empSet.size }))
                    .sort((a, b) => b.count - a.count);
            }
    });
})();
