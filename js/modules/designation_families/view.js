/**
 * Designation Families (designation_families tab) module
 * Methods are attached to AttendanceView.prototype (shared helpers stay in js/view.js).
 */
(function () {
    "use strict";

    if (typeof AttendanceView === "undefined") {
        console.error("Designation Families (designation_families tab) view must be loaded after js/view.js");
        return;
    }

    Object.assign(AttendanceView.prototype, {
        async _initDesignationFamiliesTab(model, selectedUserId = null) {
            const contentEl = document.getElementById("designation-families-content");
            if (!contentEl) {
                return;
            }

            const [famRes, unmappedRes] = await Promise.all([
                model.fetchDesignationFamilies(),
                model.fetchUnmappedDesignations()
            ]);

            if (!famRes || !famRes.success) {
                contentEl.innerHTML = `
                <div class="alert-error-panel" style="padding:24px;background:rgba(244,63,94,0.05);border:1px solid rgba(244,63,94,0.2);color:#f43f5e;border-radius:var(--radius-md);display:flex;align-items:center;gap:12px;font-weight:500;">
                    <i class="ph-fill ph-warning-circle" style="font-size:24px;"></i>
                    <span><strong>Error loading families:</strong> ${famRes ? famRes.message : "Unknown error"}</span>
                </div>
            `;
                return;
            }

            const families = famRes.data || [];
            const unmapped = (unmappedRes && unmappedRes.success) ? (unmappedRes.data || []) : [];

            this._currentDesigFamiliesData = { families, unmapped };

            const colorCls = ["info", "success", "warning", "accent", "danger"];

            contentEl.innerHTML = `
            <style>
                .desig-fam-header{ display:flex; justify-content:space-between; align-items:center; gap:12px; padding:24px; margin-bottom:24px; background:#fff; border:1px solid #e2e8f0; border-radius:16px; box-shadow:0 6px 18px rgba(15,23,42,.06);}
                .desig-fam-new-input{ width:250px; height:35px;  padding:0 14px; border:1px solid var(--border-color); border-radius:10px; font-size:12px; outline:none; box-sizing:border-box;}
                .desig-fam-unmapped-banner{ display:flex; align-items:center; gap:12px; padding:16px 20px; margin-bottom:20px; border-radius:14px; background:#fffbeb; border:1px solid #fde68a; color:#92400e; font-weight:600;}
                .desig-fam-card{ background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:20px; margin-bottom:16px; transition:.25s; box-shadow:0 3px 10px rgba(15,23,42,.05);}
                .desig-fam-card:hover{ transform:translateY(-2px); box-shadow:0 10px 25px rgba(15,23,42,.10);}
                .desig-fam-card-top{ display:flex; justify-content:space-between; align-items:center; gap:20px;}
                .desig-fam-card-title{ display:flex; align-items:center; gap:12px; font-size:16px; font-weight:700; color:#1e293b;}
                .desig-fam-count-badge{ background:#eef2ff; color:#4f46e5; padding:5px 12px; border-radius:999px; font-size:12px; font-weight:700;}
                .desig-fam-card-actions{ display:flex; align-items:center; justify-content:center; gap:10px;}
                .desig-fam-btn-icon{ width:36px; height:36px; display:flex; align-items:center; justify-content:center; border-radius:10px; border:1px solid #e2e8f0; background:#fff; cursor:pointer; transition:.2s;}
                .desig-fam-btn-icon:hover{ background:#fef2f2; color:#dc2626; border-color:#fecaca;}
                .desig-fam-toggle-btn:hover{ background:#eef2ff; color:#4f46e5; border-color:#c7d2fe;}
                .desig-fam-detail{ margin-top:18px; padding-top:18px; border-top:1px solid #edf2f7;}
                .desig-fam-chip-list { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px; }
                .desig-fam-chip{ display:flex; align-items:center; gap:8px; padding:8px 14px; background:#eef2ff; color:#4338ca; border-radius:999px; font-size:13px; font-weight:600;}
                .desig-fam-chip button{ width:18px; height:18px; border:none; border-radius:50%; background:#4338ca; color:#fff; cursor:pointer;}
                .desig-fam-add-panel{ margin-top:18px; padding:18px 18px 10px 18px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px;}
                .desig-fam-add-panel-title { font-size:12px; font-weight:700; color:#64748b; margin-bottom:10px; text-transform:uppercase; letter-spacing:0.05em; }
                .desig-fam-search-input{ width:100%; height:42px; padding:0 14px; border:1px solid #dbe4ee; border-radius:10px; margin-bottom:16px; transition:.2s;}
                .desig-fam-search-input:focus{ border-color:#6366f1; box-shadow:0 0 0 4px rgba(99,102,241,.10);}
                .desig-fam-checkbox-grid{ display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:10px; max-height:220px; overflow:auto; padding-right:4px;}
                .desig-fam-checkbox-item{ display:flex; align-items:center; gap:10px; padding:10px 12px; background:#fff; border:1px solid #e2e8f0; border-radius:10px; transition:.2s; cursor:pointer;}
                .desig-fam-checkbox-item:hover{ background:#eef2ff; border-color:#6366f1;}
                .desig-fam-add-btn{ display:inline-flex; align-items:center; justify-content:center; flex-direction:row; gap:6px; white-space:nowrap; height:35px; padding:0 18px; margin-top:10px; background:#4f46e5; color:#fff; border:none; border-radius:10px; font-size:14px; font-weight:600; cursor:pointer; line-height:1; transition:.25s;}
                .desig-fam-add-btn i{ display:flex; align-items:center; justify-content:center; font-size:16px; line-height:1; flex-shrink:0;}
                .desig-fam-add-btn:hover{ background:#4338ca;}
                .desig-fam-no-results { color:#94a3b8; font-size:13px; padding:8px 0; display:none; }
            </style>

            <div class="desig-fam-header">
                    <div style="flex:1;">
                    <h3 style="font-size:16px;font-weight:700;color:var(--text-main);margin-bottom:4px;">Family Cards</h3>
                    <p style="font-size:13px;color:var(--text-muted);">Create family groups (e.g. Top Management, Workmen Family) and assign designations to each.</p>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;height:35px;">
                    <input type="text" id="new-family-name-input" class="desig-fam-new-input" placeholder="New family name (e.g. Top Management)">
                    <button class="btn-order-save desig-fam-add-btn" id="btn-create-family">
                        <i class="ph-bold ph-plus"></i> Create
                    </button>
                </div>
            </div>

            ${unmapped.length > 0 ? `
                <div class="desig-fam-unmapped-banner">
                    <i class="ph-fill ph-warning-circle" style="font-size:18px;"></i>
                    ${unmapped.length} designation${unmapped.length === 1 ? "" : "s"} not yet assigned to any family.
                </div>
            ` : ""}

            <div id="desig-fam-list">
                ${families.length === 0 ? `
                    <div class="empty-state-panel" style="padding:48px;text-align:center;color:var(--text-muted);background:var(--white);border-radius:var(--radius-md);box-shadow:var(--shadow-sm);">
                        <i class="ph ph-cards" style="font-size:40px;color:#cbd5e1;margin-bottom:10px;display:block;"></i>
                        <span>No families created yet. Create one above.</span>
                    </div>
                ` : families.map((fam, i) => `
                    <div class="desig-fam-card" data-family-id="${fam.id}">
                        <div class="desig-fam-card-top" onclick="AppController.view._toggleDesigFamilyDetail(${fam.id})">
                            <div class="desig-fam-card-title">
                                <i class="ph ph-cards" style="color:#6366f1;"></i>
                                ${this._escapeAttr(fam.name)}
                                <span class="desig-fam-count-badge">${fam.designations.length} designations</span>
                            </div>
                          <div class="desig-fam-card-actions">
                            <button class="desig-fam-btn-icon"
                                onclick="event.stopPropagation(); AppController.view._deleteDesigFamilyConfirm(${fam.id})"
                                title="Delete family">
                                <i class="ph ph-trash"></i>
                            </button>

                            <button class="desig-fam-btn-icon desig-fam-toggle-btn"
                                onclick="event.stopPropagation(); AppController.view._toggleDesigFamilyDetail(${fam.id})">
                                <i class="ph ph-caret-down"></i>
                            </button>
                        </div>
                        </div>
                        <div class="desig-fam-detail" id="desig-fam-detail-${fam.id}">
                            <div class="desig-fam-chip-list">
                                ${fam.designations.length === 0
                                    ? '<span style="color:#94a3b8;font-size:13px;">No designations assigned yet.</span>'
                                    : fam.designations.map(d => `
                                        <div class="desig-fam-chip">
                                            ${this._escapeAttr(d.name)}
                                            <button onclick="AppController.view._removeDesigFromFamily(${fam.id}, ${d.id})" title="Remove">✕</button>
                                        </div>
                                    `).join("")
                                }
                            </div>
                            <div class="desig-fam-add-panel">
                                <div class="desig-fam-add-panel-title">Add designations to this family</div>
                                ${unmapped.length === 0
                                    ? '<span style="color:#94a3b8;font-size:13px;">No unmapped designations available.</span>'
                                    : `
                                        <input type="text"
                                               class="desig-fam-search-input"
                                               data-family-id="${fam.id}"
                                               placeholder="Search designations..."
                                               oninput="AppController.view._filterDesigFamilyCheckboxes(${fam.id}, this.value)">
                                        <div class="desig-fam-checkbox-grid" id="desig-fam-checkbox-grid-${fam.id}">
                                            ${unmapped.map(d => `
                                                <label class="desig-fam-checkbox-item" data-search-text="${this._escapeAttr(d.name.toLowerCase())}">
                                                    <input type="checkbox" class="desig-fam-add-checkbox" data-family-id="${fam.id}" value="${d.id}">
                                                    ${this._escapeAttr(d.name)}
                                                </label>
                                            `).join("")}
                                        </div>
                                        <div class="desig-fam-no-results" id="desig-fam-no-results-${fam.id}">
                                            No matching designations.
                                        </div>
                                     <button class="btn-order-save desig-fam-add-btn" onclick="AppController.view._addDesigsToFamily(${fam.id})">
                                            <i class="ph-bold ph-plus"></i> Add Selected
                                    </button>
                                    `
                                }
                            </div>
                        </div>
                    </div>
                `).join("")}
            </div>
        `;

            const createBtn = document.getElementById("btn-create-family");
            const nameInput = document.getElementById("new-family-name-input");
            createBtn.addEventListener("click", () => this._createNewDesigFamily(nameInput.value));
            nameInput.addEventListener("keypress", (e) => {
                if (e.key === "Enter") {
                    this._createNewDesigFamily(nameInput.value);
                }
            });
        },

    
        _toggleDesigFamilyDetail(familyId) {
            const el = document.getElementById(`desig-fam-detail-${familyId}`);
            if (!el) {
                return;
            }
            const isOpen = el.style.display === "block";
            document.querySelectorAll(".desig-fam-detail").forEach(d => (d.style.display = "none"));
            el.style.display = isOpen ? "none" : "block";
        },

    
        _filterDesigFamilyCheckboxes(familyId, query) {
            const grid = document.getElementById(`desig-fam-checkbox-grid-${familyId}`);
            const noResultsEl = document.getElementById(`desig-fam-no-results-${familyId}`);
            if (!grid) {
                return;
            }

            const q = (query || "").trim().toLowerCase();
            const items = grid.querySelectorAll(".desig-fam-checkbox-item");
            let visibleCount = 0;

            items.forEach(item => {
                const text = item.getAttribute("data-search-text") || "";
                const matches = text.includes(q);
                item.style.display = matches ? "flex" : "none";
                if (matches) {
                    visibleCount++;
                }
            });

            if (noResultsEl) {
                noResultsEl.style.display = (visibleCount === 0 && q !== "") ? "block" : "none";
            }
        },

    
        async _createNewDesigFamily(name) {
            const trimmed = (name || "").trim();
            if (!trimmed) {
                alert("Please enter a family name.");
                return;
            }
            this.showOverlay("Creating family...");
            const res = await AppController.model.saveDesignationFamily(trimmed);
            this.hideOverlay();

            if (res && res.success) {
                await this._initDesignationFamiliesTab(AppController.model);
            } else {
                alert("Failed to create family: " + (res ? res.message : "Unknown error"));
            }
        },

    
        async _deleteDesigFamilyConfirm(familyId) {
            if (!confirm("Delete this family? Its designations will become unmapped.")) {
                return;
            }

            this.showOverlay("Deleting family...");
            const res = await AppController.model.deleteDesignationFamily(familyId);
            this.hideOverlay();

            if (res && res.success) {
                await this._initDesignationFamiliesTab(AppController.model);
            } else {
                alert("Failed to delete family: " + (res ? res.message : "Unknown error"));
            }
        },

    
        async _addDesigsToFamily(familyId) {
            const data = this._currentDesigFamiliesData;
            if (!data) {
                return;
            }

            const fam = data.families.find(f => f.id === familyId);
            if (!fam) {
                return;
            }

            const checked = Array.from(
                document.querySelectorAll(`.desig-fam-add-checkbox[data-family-id="${familyId}"]:checked`)
            ).map(cb => parseInt(cb.value));

            if (checked.length === 0) {
                alert("Please select at least one designation to add.");
                return;
            }

            const existingIds = fam.designations.map(d => d.id);
            const newIds = [...existingIds, ...checked];

            this.showOverlay("Saving...");
            const res = await AppController.model.saveDesignationFamilyMapping(familyId, newIds);
            this.hideOverlay();

            if (res && res.success) {
                await this._initDesignationFamiliesTab(AppController.model);
            } else {
                alert("Failed to save: " + (res ? res.message : "Unknown error"));
            }
        },

    
        async _removeDesigFromFamily(familyId, designationId) {
            const data = this._currentDesigFamiliesData;
            if (!data) {
                return;
            }

            const fam = data.families.find(f => f.id === familyId);
            if (!fam) {
                return;
            }

            const remainingIds = fam.designations.filter(d => d.id !== designationId).map(d => d.id);

            this.showOverlay("Removing...");
            const res = await AppController.model.saveDesignationFamilyMapping(familyId, remainingIds);
            this.hideOverlay();

            if (res && res.success) {
                await this._initDesignationFamiliesTab(AppController.model);
            } else {
                alert("Failed to remove: " + (res ? res.message : "Unknown error"));
            }
        }
    });
})();
