import streamlit as st
import pandas as pd
from utils import load_css, render_header, card_start, card_end
from auth import login_page, logout
from filings import filings_page
from admin_permissions import render_permission_admin
from api_client import get_api_client
from permissions import (
    get_permissions_summary,
    get_role_display_name,
    get_view_scope,
    PERMISSIONS,
)

# Page Configuration
st.set_page_config(
    page_title="Tax Automation Platform",
    page_icon="💼",
    layout="wide",
    initial_sidebar_state="expanded"
)

def main():
    # Initialize session state for user
    if "token" not in st.session_state:
        st.session_state["token"] = None
    if "user" not in st.session_state:
        st.session_state["user"] = None

    # Routing
    if not st.session_state["token"]:
        login_page()
    else:
        authenticated_app()

def authenticated_app():
    load_css()
    
    user = st.session_state["user"]
    role = user.get("role", "MAKER")
    
    # Sidebar
    with st.sidebar:
        st.title("🏢 Tax Platform")
        st.markdown(f"Welcome, **{user['firstName']} {user.get('lastName', '')}**")
        
        # Role badge with color
        role_colors = {
            "SUPER_TL": "🟣",
            "PARTNER": "🔵", 
            "TEAM_LEAD": "🟢",
            "CHECKER": "🟡",
            "MAKER": "🟠",
        }
        role_emoji = role_colors.get(role, "⚪")
        st.markdown(f"{role_emoji} **Role:** {get_role_display_name(role)}")
        st.caption(f"📍 {get_view_scope(role)}")
        
        st.markdown("---")
        
        # Navigation based on role
        pages = ["Dashboard", "Filings", "Role Permissions"]
        
        # Add admin pages for appropriate roles
        if role in ["TEAM_LEAD", "SUPER_TL", "PARTNER"]:
            pages.append("Team Overview")
        if role == "SUPER_TL":
            pages.append("User Management")
            pages.append("🔐 Permission Management")
        
        pages.append("Reports")
        
        page = st.radio("Navigation", pages)
        
        st.markdown("---")
        if st.button("🚪 Logout", type="secondary", use_container_width=True):
            logout()

    # Main Content
    if page == "Dashboard":
        render_dashboard(user, role)
        
    elif page == "Filings":
        filings_page()
        
    elif page == "Role Permissions":
        render_permissions_page(role)
        
    elif page == "Team Overview":
        render_team_overview(role)
        
    elif page == "User Management":
        render_user_management()
        
    elif page == "Reports":
        render_header("Reports", "System analytics and reports.")
        st.info("📊 Reports functionality coming soon.")
    
    elif page == "🔐 Permission Management":
        api_client = get_api_client()
        render_permission_admin(api_client)

def render_dashboard(user, role):
    render_header("Dashboard", f"Welcome back, {user['firstName']}!")
    
    # Quick stats
    col1, col2, col3, col4 = st.columns(4)
    
    with col1:
        card_start()
        st.metric("Pending Filings", "12", delta="3 new")
        card_end()
    
    with col2:
        card_start()
        st.metric("Completed Today", "5", delta="+2")
        card_end()
    
    with col3:
        card_start()
        st.metric("Awaiting Review", "8", delta="-1")
        card_end()
    
    with col4:
        card_start()
        st.metric("Total Clients", "24")
        card_end()
    
    st.markdown("### 📋 Quick Actions")
    
    # Role-specific quick actions
    card_start()
    if role == "MAKER":
        st.markdown("**Your Tasks:**")
        st.markdown("- ✏️ 3 filings need data entry")
        st.markdown("- 📋 2 filings ready to submit")
    elif role == "CHECKER":
        st.markdown("**Pending Reviews:**")
        st.markdown("- 📥 5 filings awaiting your review")
        st.markdown("- ✅ 2 filings approved today")
    elif role in ["TEAM_LEAD", "SUPER_TL"]:
        st.markdown("**Team Status:**")
        st.markdown("- 📊 Team productivity: 87%")
        st.markdown("- 📤 3 filings ready for final approval")
        st.markdown("- 📧 2 client emails pending")
    elif role == "PARTNER":
        st.markdown("**Organization Overview:**")
        st.markdown("- 📈 Overall completion rate: 92%")
        st.markdown("- 👥 All teams on track")
    card_end()

def render_permissions_page(role):
    render_header("Role Permissions", f"Access Control Matrix for: {get_role_display_name(role)}")
    
    # Current user permissions
    st.markdown("### 🔐 Your Current Permissions")
    card_start()
    permissions = get_permissions_summary(role)
    for perm in permissions:
        st.markdown(f"- {perm}")
    card_end()
    
    # Full Access Control Matrix
    st.markdown("### 📊 Complete Access Control Matrix")
    st.caption("Based on the Tripod System hierarchy")
    
    # Create matrix table
    matrix_data = []
    actions = [
        ("View Scope", "view_scope"),
        ("Edit Data (26AS, COI, ITR)", "can_edit_data"),
        ("Upload ITR JSON", "can_upload_itr_json"),
        ("Send to Client", "can_send_to_client"),
        ("Submit to Checker", "can_submit"),
        ("Approve/Reject", "can_approve"),
    ]
    
    for action_name, action_key in actions:
        row = {"Action": action_name}
        for role_name in ["MAKER", "CHECKER", "TEAM_LEAD", "SUPER_TL", "PARTNER"]:
            value = PERMISSIONS[role_name].get(action_key, False)
            if action_key == "view_scope":
                row[get_role_display_name(role_name)] = value
            else:
                row[get_role_display_name(role_name)] = "✅" if value else "❌"
        matrix_data.append(row)
    
    df = pd.DataFrame(matrix_data)
    st.dataframe(df, use_container_width=True, hide_index=True)
    
    # Hierarchy explanation
    st.markdown("### 📐 Role Hierarchy")
    card_start()
    st.markdown("""
    ```
    Super TL (Admin)
    └── Partner (View Only)
    └── Team Lead
        └── Checker
            └── Maker
    ```
    
    **Workflow Flow:**
    1. **Maker** → Creates & submits filing
    2. **Checker** → Reviews & approves/rejects
    3. **Team Lead** → Final approval & client communication
    """)
    card_end()

def render_team_overview(role):
    render_header("Team Overview", "View team members and their assignments.")
    
    if role == "PARTNER":
        st.info("👁️ As a Partner, you have view-only access to all teams.")
    
    # Demo team data
    st.markdown("### 👥 Team Alpha")
    card_start()
    team_data = [
        {"Name": "TeamLead 1", "Role": "Team Lead", "Email": "tl1@company.com", "Clients": 50},
        {"Name": "Checker 1.1", "Role": "Checker", "Email": "checker1.1@company.com", "Clients": 10},
        {"Name": "Maker 1.1.1", "Role": "Maker", "Email": "maker1.1.1@company.com", "Clients": 2},
    ]
    st.dataframe(pd.DataFrame(team_data), use_container_width=True, hide_index=True)
    card_end()

def render_user_management():
    render_header("User Management", "Manage system users (Super TL Only).")
    
    st.success("✅ You have full admin access to manage users.")
    
    card_start()
    st.markdown("**User Management Actions:**")
    col1, col2, col3 = st.columns(3)
    with col1:
        st.button("➕ Add User", use_container_width=True)
    with col2:
        st.button("📤 Bulk Upload", use_container_width=True)
    with col3:
        st.button("📊 Export Users", use_container_width=True)
    card_end()

if __name__ == "__main__":
    main()
