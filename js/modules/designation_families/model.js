/**
 * Designation Families (designation_families tab) module
 * Methods are attached to AttendanceModel.prototype (shared functions stay in js/model.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceModel === "undefined") {
        console.error("Designation Families (designation_families tab) model must be loaded after js/model.js");
        return;
    }

    Object.assign(AttendanceModel.prototype, {
            async saveDesignationFamily(familyName, sortOrder = 0, id = 0) {
                try {
                    const url = new URL(window.APP_CONFIG.API_URL, window.location.origin);
                    url.searchParams.set('action', 'save_designation_family');
                    const response = await fetch(url.toString(), {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'save_designation_family', id, familyName, sortOrder })
                    });
                    return await response.json();
                } catch (error) {
                    console.error('Save Designation Family Error:', error);
                    return { success: false, error: error.message };
                }
            },


            async deleteDesignationFamily(id) {
                try {
                    const url = new URL(window.APP_CONFIG.API_URL, window.location.origin);
                    url.searchParams.set('action', 'delete_designation_family');
                    const response = await fetch(url.toString(), {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'delete_designation_family', id })
                    });
                    return await response.json();
                } catch (error) {
                    console.error('Delete Designation Family Error:', error);
                    return { success: false, error: error.message };
                }
            },


            async saveDesignationFamilyMapping(familyId, designationIds) {
                try {
                    const url = new URL(window.APP_CONFIG.API_URL, window.location.origin);
                    url.searchParams.set('action', 'save_designation_family_mapping');
                    const response = await fetch(url.toString(), {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'save_designation_family_mapping', familyId, designationIds })
                    });
                    return await response.json();
                } catch (error) {
                    console.error('Save Designation Family Mapping Error:', error);
                    return { success: false, error: error.message };
                }
            },


            async fetchUnmappedDesignations() {
                try {
                    const url = new URL(window.APP_CONFIG.API_URL, window.location.origin);
                    url.searchParams.set('action', 'get_unmapped_designations');
                    const response = await fetch(url.toString(), { credentials: 'include' });
                    return await response.json();
                } catch (error) {
                    console.error('Fetch Unmapped Designations Error:', error);
                    return { success: false, error: error.message };
                }
            }
    });
})();
