(function () {
    if (typeof AttendanceModel === "undefined") {
        console.error("Designation Parent Mapping model must be loaded after js/model.js");
        return;
    }

    const apiUrl = (action) => {
        const url = new URL(window.APP_CONFIG.API_URL, window.location.origin);
        url.searchParams.set("action", action);
        return url.toString();
    };

    Object.assign(AttendanceModel.prototype, {
        async fetchDesignationParentMapping() {
            try {
                const response = await fetch(apiUrl("get_designation_parent_mapping"), {
                    credentials: "include",
                });
                return await response.json();
            } catch (error) {
                console.error("Fetch Designation Parent Mapping Error:", error);
                return { success: false, message: error.message };
            }
        },

        async saveDesignationParentMapping(designationId, parentDesignationId) {
            try {
                const response = await fetch(apiUrl("save_designation_parent_mapping"), {
                    method: "POST",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: "save_designation_parent_mapping",
                        designationId,
                        parentDesignationId,
                    }),
                });
                return await response.json();
            } catch (error) {
                console.error("Save Designation Parent Mapping Error:", error);
                return { success: false, message: error.message };
            }
        },
    });
})();
