import streamlit as st
from api_client import APIClient
from utils import load_css, render_header, card_start, card_end

def login_page():
    load_css()
    
    col1, col2, col3 = st.columns([1, 2, 1])
    
    with col2:
        st.markdown("<div style='height: 50px;'></div>", unsafe_allow_html=True)
        card_start()
        st.markdown("<h2 style='text-align: center;'>🏢 Tax Platform Login</h2>", unsafe_allow_html=True)
        st.markdown("<p style='text-align: center; color: #666;'>Role-Based Access Control Testing</p>", unsafe_allow_html=True)
        
        email = st.text_input("Email Address", placeholder="e.g. maker1.1.1@company.com")
        password = st.text_input("Password", type="password", placeholder="••••••••", value="Test@1234")
        
        if st.button("Sign In", use_container_width=True, type="primary"):
            if not email or not password:
                st.warning("Please enter both email and password.")
            else:
                with st.spinner("Authenticating..."):
                   response = APIClient.post("/auth/login", {"email": email, "password": password})
                   if response and "data" in response:
                       data = response["data"]
                       st.success("Login successful!")
                       st.session_state["token"] = data["accessToken"]
                       st.session_state["user"] = data["user"]
                       st.rerun()
                   elif response:
                       st.error("Invalid response from server")
        
        st.markdown("---")
        
        # Hierarchical test credentials
        st.markdown("### 🔐 Test Accounts")
        st.caption("All passwords: `Test@1234`")
        
        with st.expander("🟣 Super TL (Global Access)", expanded=False):
            st.code("super.tl@company.com")
            st.markdown("- ✅ Can see ALL filings across all teams")
            st.markdown("- ✅ Can edit, approve, upload ITR JSON, send emails")
        
        with st.expander("🔵 Partner (Global View Only)", expanded=False):
            st.code("partner@company.com")
            st.markdown("- ✅ Can see ALL filings (global view)")
            st.markdown("- ❌ Cannot edit or take any actions")
        
        with st.expander("🟢 Team Leads (Team Scope)", expanded=False):
            st.code("tl1@company.com  (Team Alpha)")
            st.code("tl2@company.com  (Team Beta)")
            st.markdown("- ✅ See only their team's filings")
            st.markdown("- ✅ Upload ITR JSON, send client emails")
            st.markdown("- ❌ Cannot see other TL's data")
        
        with st.expander("🟡 Checkers (Maker Scope)", expanded=False):
            st.markdown("**Under TL1:**")
            st.code("checker1.1@company.com ... checker1.5@company.com")
            st.markdown("**Under TL2:**")
            st.code("checker2.1@company.com ... checker2.5@company.com")
            st.markdown("- ✅ See filings from their assigned Makers")
            st.markdown("- ✅ Can edit and approve/reject")
            st.markdown("- ❌ Cannot upload ITR JSON or email clients")
        
        with st.expander("🟠 Makers (Client Scope)", expanded=False):
            st.markdown("**Format:** `maker{TL}.{Checker}.{Maker}@company.com`")
            st.markdown("**Examples:**")
            st.code("maker1.1.1@company.com  (TL1 → Checker1 → Maker1)")
            st.code("maker2.3.5@company.com  (TL2 → Checker3 → Maker5)")
            st.markdown("- ✅ See only assigned clients (2 each)")
            st.markdown("- ✅ Can edit and submit to Checker")
            st.markdown("- ❌ Cannot approve, upload JSON, or email")
        
        card_end()

def logout():
    APIClient.post("/auth/logout")
    st.session_state["token"] = None
    st.session_state["user"] = None
    st.rerun()
