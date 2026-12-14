/**
 * Late In (latein tab) module
 * Methods are attached to AttendanceModel.prototype (shared functions stay in js/model.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceModel === "undefined") {
        console.error("Late In (latein tab) model must be loaded after js/model.js");
        return;
    }

    Object.assign(AttendanceModel.prototype, {
            getLateInEmployeesGrouped() {
                const items = this.getLateInEmployees();
                const grouped = {};
                items.forEach(({ log, emp, date }) => {
                    if (!grouped[emp.id]) {
                        grouped[emp.id] = { emp, count: 0, logs: [] };
                    }
                    grouped[emp.id].count++;
                    grouped[emp.id].logs.push(log);
                });
                return Object.values(grouped).sort((a, b) => b.count - a.count);
            }
    });
})();
