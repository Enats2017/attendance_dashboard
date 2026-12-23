/**
 * Dashboard (feature tab) module
 * Methods are attached to AttendanceModel.prototype (shared functions stay in js/model.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceModel === "undefined") {
        console.error("Dashboard (feature tab) model must be loaded after js/model.js");
        return;
    }

    Object.assign(AttendanceModel.prototype, {
            async fetchDashboardDesignationParents() {
                const url = new URL(window.APP_CONFIG.API_URL, window.location.origin);
                url.searchParams.set("action", "dashboard_designation_parents");
                const response = await fetch(url, { credentials: "include", cache: "no-store" });
                const result = await response.json();
                if (!result.success) throw new Error(result.message);
                return result.data;
            },

            getRequiredHeadcount() {
                const val = this.state.dashboardData?.requiredHeadcount;
                return (val === undefined || val === null) ? null : val;
            },

            getTotalMachines() {
                const total = this.state.dashboardData?.totalMachines;
                if (total === undefined || total === null) {
                    return 0;
                }
                return total;
            },

            getGapHeadcount() {
                return (this.state.dashboardData?.gapHeadcount) || 0;
            },

            getRequiredHeadcountByLocation() {
                // 1. Get the raw list
                let locations = (this.state.dashboardData?.requiredHeadcountByLocation || []).slice();

                // 2. Filter out any location where 'required' is null
                locations = locations.filter(loc => loc.required !== null && loc.required !== undefined);

                // 3. Sort the remaining locations
                const orderById = new Map((this.state.locationOrder || []).map((location, index) => [Number(location.id), index]));

                return locations.sort((a, b) => {
                    const indexA = orderById.get(Number(a.locationId)) ?? Infinity;
                    const indexB = orderById.get(Number(b.locationId)) ?? Infinity;

                    if (indexA !== indexB) {
                        return indexA - indexB;
                    }

                    return String(a.locationName || "").localeCompare(
                        String(b.locationName || ""),
                        undefined,
                        { 
                            numeric: true, 
                            sensitivity: "base" 
                        }
                    );
                });
            }
    });
})();
