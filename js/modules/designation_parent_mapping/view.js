(function () {
    if (typeof AttendanceView === "undefined") {
        console.error("Designation Parent Mapping view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        _renderDesignationParentMapping() {
            return {
                html: `
                    <div class="designation-order-container">
                        <h2 class="section-title"><i class="ph-fill ph-tree-structure"></i> Designation Parent Mapping</h2>
                        <div id="designation-parent-mapping-content">
                            <div style="display:flex; align-items:center; gap:12px; padding:32px; color:#64748b;">
                                <div class="auth-spinner" style="width:24px; height:24px; border-width:2px; border-top-color:#6366f1;"></div>
                                <span>Loading designations...</span>
                            </div>
                        </div>
                    </div>
                `,
            };
        },

        async _initDesignationParentMappingTab(model) {
            const contentEl = document.getElementById("designation-parent-mapping-content");
            if (!contentEl) {
                return;
            }

            const result = await model.fetchDesignationParentMapping();
            if (!document.body.contains(contentEl)) {
                return;
            }
            if (!result || !result.success) {
                contentEl.innerHTML = `
                    <div style="padding:18px; color:#dc2626; background:#fff1f2; border:1px solid #fecdd3; border-radius:10px;">
                        ${this._escapeAttr((result && result.message) || "Unable to load designations")}
                    </div>
                `;
                return;
            }

            const designations = Array.isArray(result.data) ? result.data : [];
            contentEl.innerHTML = `
                <div style="background:#fff; border:1px solid #e5e7eb; border-radius:14px; overflow:hidden;">
                    <div style="padding:22px 25px; border-bottom:1px solid #e5e7eb;">
                        <h2 style="margin:0; font-size:24px; font-weight:700; color:#111827;">Designation Parent Mapping</h2>
                        <p style="margin:6px 0 0; color:#6b7280; font-size:14px;">Choose a parent designation for each designation. Select “No parent” for a top-level designation.</p>
                    </div>
                    <div style="padding:18px 20px; border-bottom:1px solid #e5e7eb;">
                        <input id="designation-parent-search" type="search" placeholder="Search designation..." aria-label="Search designation" style="width:min(100%, 340px); padding:10px 14px; border:1px solid #d1d5db; border-radius:8px;">
                    </div>
                    <div style="overflow:auto;">
                        <table style="width:100%; border-collapse:collapse; min-width:600px;">
                            <thead>
                                <tr style="background:#f8fafc; border-bottom:1px solid #e5e7eb;">
                                    <th style="padding:16px; text-align:left; color:#374151;">Designation</th>
                                    <th style="padding:16px; text-align:left; color:#374151;">Parent Designation</th>
                                    <th style="padding:16px; text-align:center; color:#374151; width:140px;">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${designations.length ? designations.map((designation) => `
                                    <tr class="dpm-row" data-name="${this._escapeAttr(designation.name).toLowerCase()}" style="border-bottom:1px solid #f1f5f9;">
                                        <td style="padding:16px; font-weight:600; color:#1f2937;">${this._escapeAttr(designation.name)}</td>
                                        <td style="padding:12px 16px;">
                                            <select class="dpm-parent-select" data-id="${Number(designation.id)}" style="width:100%; max-width:360px; padding:10px; border:1px solid #d1d5db; border-radius:8px; background:#fff;">
                                                <option value="">No parent</option>
                                                ${designations.filter((parent) => Number(parent.id) !== Number(designation.id)).map((parent) => `
                                                    <option value="${Number(parent.id)}" ${Number(designation.parentDesignationId) === Number(parent.id) ? "selected" : ""}>${this._escapeAttr(parent.name)}</option>
                                                `).join("")}
                                            </select>
                                        </td>
                                        <td style="padding:12px 16px; text-align:center;">
                                            <button class="dpm-save-btn" type="button" data-id="${Number(designation.id)}" style="background:#4f46e5; color:#fff; border:0; border-radius:8px; padding:9px 16px; cursor:pointer;">Save</button>
                                        </td>
                                    </tr>
                                `).join("") : `
                                    <tr><td colspan="3" style="padding:30px; text-align:center; color:#64748b;">No designations found.</td></tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;

            contentEl.querySelector("#designation-parent-search").addEventListener("input", (event) => {
                const search = event.target.value.trim().toLowerCase();
                contentEl.querySelectorAll(".dpm-row").forEach((row) => {
                    row.style.display = row.dataset.name.includes(search) ? "" : "none";
                });
            });

            contentEl.querySelectorAll(".dpm-save-btn").forEach((button) => {
                button.addEventListener("click", async () => {
                    const designationId = Number(button.dataset.id);
                    const parentValue = contentEl.querySelector(`.dpm-parent-select[data-id="${designationId}"]`).value;
                    button.disabled = true;
                    button.textContent = "Saving...";

                    const saveResult = await model.saveDesignationParentMapping(
                        designationId,
                        parentValue ? Number(parentValue) : null
                    );

                    button.disabled = false;
                    button.textContent = "Save";
                    if (saveResult && saveResult.success) {
                        this.showToast(saveResult.message || "Parent designation saved successfully", "success");
                    } else {
                        this.showToast((saveResult && saveResult.message) || "Unable to save parent designation", "error");
                    }
                });
            });
        },
    });
})();
