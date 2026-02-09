"""
Permission Management Admin Page

This module provides a Streamlit UI for SUPER_TL users to manage role permissions
dynamically without code changes.
"""

import streamlit as st
import pandas as pd
from typing import Dict, Any

# Role and action display names
ROLE_DISPLAY = {
    "MAKER": "🔧 Maker",
    "CHECKER": "✅ Checker", 
    "TEAM_LEAD": "👔 Team Lead",
    "SUPER_TL": "⭐ Super TL",
    "PARTNER": "🤝 Partner",
}

ACTION_DISPLAY = {
    "CREATE": "➕ Create",
    "READ": "👁️ Read",
    "UPDATE": "✏️ Update",
    "DELETE": "🗑️ Delete",
    "APPROVE": "✓ Approve",
    "REJECT": "✗ Reject",
    "SUBMIT": "📤 Submit",
    "EMAIL_SEND": "📧 Email",
    "JSON_UPLOAD": "📁 Upload",
}


def fetch_permissions(api_client) -> Dict[str, Any]:
    """Fetch all permissions from the API."""
    try:
        response = api_client.get("/admin/permissions")
        if response.status_code == 200:
            return response.json().get("data", {})
        else:
            st.error(f"Failed to fetch permissions: {response.status_code}")
            return {}
    except Exception as e:
        st.error(f"Error fetching permissions: {e}")
        return {}


def update_permission(api_client, role: str, module: str, action: str, is_allowed: bool) -> bool:
    """Update a single permission via API."""
    try:
        response = api_client.put(
            f"/admin/permissions/roles/{role}/{module}/{action}",
            json={"isAllowed": is_allowed}
        )
        return response.status_code == 200
    except Exception as e:
        st.error(f"Error updating permission: {e}")
        return False


def render_permission_matrix(api_client, data: Dict[str, Any]):
    """Render the permission matrix as an editable table."""
    matrix = data.get("matrix", {})
    modules = data.get("modules", [])
    roles = data.get("roles", [])
    
    if not matrix:
        st.warning("No permissions found in the database.")
        return
    
    # Role filter
    selected_role = st.selectbox(
        "Filter by Role",
        ["All Roles"] + roles,
        key="role_filter"
    )
    
    # Module filter
    selected_module = st.selectbox(
        "Filter by Module",
        ["All Modules"] + modules,
        key="module_filter"
    )
    
    st.markdown("---")
    
    # Build dataframe for display
    rows = []
    for role in roles:
        if selected_role != "All Roles" and role != selected_role:
            continue
            
        role_perms = matrix.get(role, {})
        for module in modules:
            if selected_module != "All Modules" and module != selected_module:
                continue
                
            module_perms = role_perms.get(module, {})
            for action, is_allowed in module_perms.items():
                rows.append({
                    "Role": ROLE_DISPLAY.get(role, role),
                    "Module": module,
                    "Action": ACTION_DISPLAY.get(action, action),
                    "Allowed": is_allowed,
                    "_role": role,
                    "_action": action,
                })
    
    if not rows:
        st.info("No permissions match the current filters.")
        return
    
    df = pd.DataFrame(rows)
    
    # Display with editable checkboxes
    st.markdown(f"### Permission Matrix ({len(rows)} entries)")
    
    # Group by module for better organization
    for module in sorted(df["Module"].unique()):
        with st.expander(f"📦 {module}", expanded=True):
            module_df = df[df["Module"] == module]
            
            cols = st.columns([2, 2, 1, 1])
            cols[0].markdown("**Role**")
            cols[1].markdown("**Action**")
            cols[2].markdown("**Status**")
            cols[3].markdown("**Toggle**")
            
            for idx, row in module_df.iterrows():
                cols = st.columns([2, 2, 1, 1])
                cols[0].write(row["Role"])
                cols[1].write(row["Action"])
                
                if row["Allowed"]:
                    cols[2].success("✓ Allowed")
                else:
                    cols[2].error("✗ Denied")
                
                # Toggle button
                new_value = not row["Allowed"]
                btn_label = "Deny" if row["Allowed"] else "Allow"
                btn_type = "secondary" if row["Allowed"] else "primary"
                
                if cols[3].button(
                    btn_label, 
                    key=f"toggle_{row['_role']}_{module}_{row['_action']}",
                    type=btn_type
                ):
                    with st.spinner("Updating..."):
                        if update_permission(api_client, row["_role"], module, row["_action"], new_value):
                            st.success(f"Updated {row['_role']}:{module}:{row['_action']} = {new_value}")
                            st.rerun()
                        else:
                            st.error("Failed to update permission")


def render_bulk_update(api_client, data: Dict[str, Any]):
    """Render bulk update form."""
    roles = data.get("roles", [])
    modules = data.get("modules", [])
    actions = data.get("actions", [])
    
    st.markdown("### 🔄 Bulk Permission Update")
    
    with st.form("bulk_update_form"):
        role = st.selectbox("Select Role", roles)
        module = st.selectbox("Select Module", modules)
        action = st.selectbox("Select Action", actions)
        is_allowed = st.checkbox("Allow this permission", value=True)
        
        submitted = st.form_submit_button("Update Permission")
        
        if submitted:
            with st.spinner("Updating permission..."):
                if update_permission(api_client, role, module, action, is_allowed):
                    st.success(f"Successfully updated {role}:{module}:{action} = {is_allowed}")
                    st.rerun()
                else:
                    st.error("Failed to update permission")


def render_permission_admin(api_client):
    """Main render function for permission admin page."""
    st.title("🔐 Permission Management")
    st.markdown("Manage role-based permissions dynamically. Changes take effect immediately.")
    
    # Check if user is SUPER_TL
    if "user" not in st.session_state or st.session_state.user.get("role") != "SUPER_TL":
        st.error("⛔ Access Denied: Only Super TL can access this page.")
        return
    
    # Fetch permissions
    with st.spinner("Loading permissions..."):
        data = fetch_permissions(api_client)
    
    if not data:
        st.error("Failed to load permissions. Please check the API connection.")
        return
    
    # Tabs for different views
    tab1, tab2 = st.tabs(["📊 Permission Matrix", "🔄 Quick Update"])
    
    with tab1:
        render_permission_matrix(api_client, data)
    
    with tab2:
        render_bulk_update(api_client, data)
    
    # Info section
    with st.expander("ℹ️ About Permissions"):
        st.markdown("""
        **Modules:** 
        - `ANALYTICS` - Dashboard and reports
        - `FILING` - Tax filing operations
        - `DOCUMENT` - Document uploads (26AS, COI, ITR)
        - `EMAIL` - Client communication
        - `ITR_JSON` - ITR JSON upload from govt portal
        - `RECONCILIATION` - Data reconciliation
        - `CLIENT` - Client management
        - `USER` - User management
        - `TEAM` - Team management
        
        **Actions:**
        - `CREATE` - Create new records
        - `READ` - View records
        - `UPDATE` - Modify records
        - `DELETE` - Remove records
        - `APPROVE/REJECT` - Workflow actions
        - `SUBMIT` - Submit for review
        """)
