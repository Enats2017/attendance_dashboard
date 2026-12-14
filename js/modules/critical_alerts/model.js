/**
 * Critical Alerts (special tab) module
 * Methods are attached to AttendanceModel.prototype (shared functions stay in js/model.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceModel === "undefined") {
        console.error("Critical Alerts (special tab) model must be loaded after js/model.js");
        return;
    }

    Object.assign(AttendanceModel.prototype, {
            findNoPunchEmployees() {
                const { filters } = this.state;
                const { logs, emps } = this.getFilteredData();
                const statusKeyMap = this._buildStatusKeyMap(logs);

                const result = [];
                emps.forEach(emp => {
                    const doj = emp.doj ? String(emp.doj).slice(0, 10) : null;
                    const dor = emp.dor ? String(emp.dor).slice(0, 10) : null;
                    const effectiveStartDate = doj && doj > filters.dateFrom ? doj : filters.dateFrom;
                    const effectiveEndDate = dor && dor < filters.dateTo ? dor : filters.dateTo;

                    if (effectiveStartDate > effectiveEndDate) {
                        return;
                    }

                    const allDates = this._getDateRangeUTC(effectiveStartDate, effectiveEndDate);

                    let noPunchDays = 0;
                    const noPunchLogs = [];
                    allDates.forEach((dt, index) => {
                        const key = `${emp.id}_${dt}`;
                        const status = statusKeyMap[key] || "absent";

                        if (status === "absent") {
                            noPunchDays++;
                            noPunchLogs.push({
                                date: dt,
                                status: status
                            });
                            return;
                        }

                        if (status === "weeklyOff") {
                            const previousDate = allDates[index - 1];
                            const nextDate = allDates[index + 1];
                            const previousStatus = previousDate ? statusKeyMap[`${emp.id}_${previousDate}`] || "absent" : null;
                            const nextStatus = nextDate ? statusKeyMap[`${emp.id}_${nextDate}`] || "absent" : null;
                            const isSandwich = previousStatus === "absent" && nextStatus === "absent";
                            if (isSandwich) {
                                noPunchDays++;
                                noPunchLogs.push({
                                    date: dt,
                                    status: status
                                });
                            }
                        }
                    });

                    if (noPunchDays >= 5) {
                        result.push({
                            emp: emp,
                            count: noPunchDays,
                            noPunchDays: noPunchDays,
                            logs: noPunchLogs
                        });
                    }
                });

                result.sort((a, b) => b.count - a.count);
                return result;
            },


            getSinglePunchEmployeesGrouped() {
                const items = this.getSinglePunchEmployees();
                const grouped = {};
                items.forEach(({ log, emp, date }) => {
                    if (!grouped[emp.id]) {
                        grouped[emp.id] = {
                            emp,
                            count: 0,
                            logs: [],
                        };
                    }
                    grouped[emp.id].count++;
                    grouped[emp.id].logs.push({
                        log,
                        date,
                    });
                });

                return Object.values(grouped).sort((a, b) => {
                    return b.count - a.count;
                });
            },        

            getPunchFrequency() {
                return this.state.data.punchFrequency || {
                    zeroPunches: 0,
                    punches1to5: 0,
                    punches6to10: 0
                };
            },

            getZeroPunchEmployees() {
                const ids = this.state.data.punchFrequencyEmpIds?.zero || [];
                const empMap = this.getEmpMap();
                return ids.map(id => ({ log: null, emp: empMap[id], date: null })).filter(item => item.emp);
            },

            get1to5PunchEmployees() {
                const details = this.state.data.punchFrequencyDetails?.oneToFive || [];
                const empMap = this.getEmpMap();
                const logMap = this._buildLogMap(this.state.data.attendanceLogs || []);

                const result = [];
                details.forEach(item => {
                    const emp = empMap[item.empId];
                    if (!emp) {
                        return;
                    }
                
                    const dates = item.dates || [];

                    dates.forEach(d => {
                        const date = d.date;
                        const key = `${item.empId}_${date}`;
                        const attendanceLog = logMap[key] || null;
                        const punchInfo = this.state.data.singlePunchData?.[key];

                        const log = punchInfo ? {
                            ...(attendanceLog || {}),
                            empId: emp.id,
                            date,
                            inTime: punchInfo.direction === 'in' ? punchInfo.time : (attendanceLog?.inTime || null),
                            outTime: punchInfo.direction === 'out' ? punchInfo.time : (attendanceLog?.outTime || null),
                            status: 'Single Punch',
                            detailedStatus: 'Single Punch',
                            detailedStatusCode: 'SP',
                            shiftStart: punchInfo.shiftStart || attendanceLog?.shiftStart || null,
                            shiftEnd: punchInfo.shiftEnd || attendanceLog?.shiftEnd || null,
                            shiftName: punchInfo.shiftName || attendanceLog?.shiftName || emp.shift || 'No Shift',
                            shiftGroupId: punchInfo.shiftGroupId ?? attendanceLog?.shiftGroupId ?? emp.shiftGroupId ?? null,
                            shiftGroupName: punchInfo.shiftGroupName || attendanceLog?.shiftGroupName || emp.shiftGroupName || 'No Shift Group',
                            source: punchInfo.source || 'attendanceLogPunch'
                        } : attendanceLog;

                        result.push({ emp, log, date });
                    });
                });

                return result;
            },

            get6to10PunchEmployees() {
                const details = this.state.data.punchFrequencyDetails?.sixToTen || [];
                const empMap = this.getEmpMap();
                const logMap = this._buildLogMap(this.state.data.attendanceLogs || []);

                const result = [];
                details.forEach(item => {
                    const emp = empMap[item.empId];
                    if (!emp) {
                        return;
                    }

                    const dates = item.dates || [];

                    dates.forEach(d => {
                        const date = d.date;
                        const key = `${item.empId}_${date}`;
                        const attendanceLog = logMap[key] || null;
                        const punchInfo = this.state.data.singlePunchData?.[key];

                        const log = punchInfo ? {
                            ...(attendanceLog || {}),
                            empId: emp.id,
                            date,
                            inTime: punchInfo.direction === 'in' ? punchInfo.time : (attendanceLog?.inTime || null),
                            outTime: punchInfo.direction === 'out' ? punchInfo.time : (attendanceLog?.outTime || null),
                            status: 'Single Punch',
                            detailedStatus: 'Single Punch',
                            detailedStatusCode: 'SP',
                            shiftStart: punchInfo.shiftStart || attendanceLog?.shiftStart || null,
                            shiftEnd: punchInfo.shiftEnd || attendanceLog?.shiftEnd || null,
                            shiftName: punchInfo.shiftName || attendanceLog?.shiftName || emp.shift || 'No Shift',
                            shiftGroupId: punchInfo.shiftGroupId ?? attendanceLog?.shiftGroupId ?? emp.shiftGroupId ?? null,
                            shiftGroupName: punchInfo.shiftGroupName || attendanceLog?.shiftGroupName || emp.shiftGroupName || 'No Shift Group',
                            source: punchInfo.source || 'attendanceLogPunch'
                        } : attendanceLog;

                        result.push({ emp, log, date });
                    });
                });

                return result;
            }
    });
})();
