import streamlit as st
import pandas as pd
from api_client import APIClient
from utils import render_header, card_start, card_end, status_badge
from permissions import (
    can_edit_data,
    can_upload_itr_json,
    can_send_to_client,
    can_submit_filing,
    can_approve_filing,
    can_reject_filing,
    is_view_only,
    get_permissions_summary,
)

def filings_page():
    user = st.session_state.get("user")
    role = user.get("role") if user else ""
    
    render_header("Filing Management", f"Manage tax filings and workflows. Logged in as: {role}")

    # Show role permissions summary in an expander
    with st.expander("📋 Your Permissions", expanded=False):
        permissions = get_permissions_summary(role)
        for perm in permissions:
            st.markdown(f"- {perm}")

    # Tabs for different views
    tabs = ["Active Filings"]
    
    # Only show create tab for roles that can create
    if role in ["MAKER", "TEAM_LEAD", "SUPER_TL"]:
        tabs.append("Create New Filing")
    
    # Only show upload tab for TL/Super TL
    if can_upload_itr_json(role):
        tabs.append("Upload ITR JSON")

    selected_tabs = st.tabs(tabs)

    with selected_tabs[0]:
        render_filings_list(role)
    
    if len(tabs) > 1 and role in ["MAKER", "TEAM_LEAD", "SUPER_TL"]:
        with selected_tabs[1]:
            render_create_filing_form()
    
    if can_upload_itr_json(role) and len(tabs) > 2:
        with selected_tabs[-1]:
            render_itr_json_upload(role)

def render_itr_json_upload(role):
    """ITR JSON Upload form - Only for TL and Super TL"""
    st.subheader("📤 Upload ITR JSON from Government Portal")
    card_start()
    
    st.info("**TL Exclusive**: Only Team Leads and Super TLs can upload ITR JSON from government credentials.")
    
    with st.form("itr_json_upload_form"):
        # Get filings that need ITR JSON
        filings_resp = APIClient.get("/filings")
        filings = []
        if filings_resp and "data" in filings_resp:
            data_obj = filings_resp["data"]
            if isinstance(data_obj, dict) and "filings" in data_obj:
                filings = data_obj["filings"]
            elif isinstance(data_obj, list):
                filings = data_obj
        
        # Filter to filings that don't have ITR JSON yet
        filing_options = {
            f"{f['client']['name']} - AY {f['assessmentYear']}": f['id'] 
            for f in filings if not f.get('itrJsonFileUrl')
        }
        
        selected_filing = st.selectbox(
            "Select Filing", 
            options=list(filing_options.keys()) if filing_options else []
        )
        
        uploaded_file = st.file_uploader("Upload ITR JSON File", type=['json'])
        
        submitted = st.form_submit_button("Upload JSON", type="primary")
        
        if submitted:
            if not selected_filing:
                st.error("Please select a filing.")
            elif not uploaded_file:
                st.error("Please upload a JSON file.")
            else:
                st.success("✅ ITR JSON uploaded successfully! (Demo)")
    
    card_end()

def render_create_filing_form():
    st.subheader("Create New Filing")
    card_start()
    
    with st.form("create_filing_form"):
        # We need clients first. For now, we'll fetch them.
        clients_resp = APIClient.get("/clients")
        
        # API wrapper -> data -> clients
        clients = []
        if clients_resp and "data" in clients_resp:
            data_obj = clients_resp["data"]
            if isinstance(data_obj, dict) and "clients" in data_obj:
                clients = data_obj["clients"]
            elif isinstance(data_obj, list):
                clients = data_obj
        
        client_options = {c["name"]: c["id"] for c in clients}
        
        selected_client_name = st.selectbox("Select Client", options=list(client_options.keys()) if client_options else [])
        financial_year = st.selectbox("Financial Year", ["2023-2024", "2024-2025"])
        assessment_year = st.selectbox("Assessment Year", ["2024-2025", "2025-2026"])
        
        submitted = st.form_submit_button("Create Filing")
        
        if submitted:
            if not selected_client_name:
                st.error("Please select a client.")
                return

            client_id = client_options[selected_client_name]
            payload = {
                "clientId": client_id,
                "financialYear": financial_year,
                "assessmentYear": assessment_year
            }
            
            resp = APIClient.post("/filings", payload)
            if resp:
                st.success("Filing created successfully!")
                st.rerun()
    card_end()

def render_filings_list(role):
    filings_resp = APIClient.get("/filings")
    
    # API wrapper -> data -> filings
    filings = []
    if filings_resp and "data" in filings_resp:
        data_obj = filings_resp["data"]
        if isinstance(data_obj, dict) and "filings" in data_obj:
            filings = data_obj["filings"]
        elif isinstance(data_obj, list):
             filings = data_obj
    
    if not filings:
        st.info("No filings found.")
        return

    # Show count
    st.markdown(f"**Showing {len(filings)} filing(s)**")
    
    # Add filter by status
    all_statuses = list(set(f['status'] for f in filings))
    selected_status = st.selectbox("Filter by Status", ["All"] + all_statuses)
    
    if selected_status != "All":
        filings = [f for f in filings if f['status'] == selected_status]

    for filing in filings:
        card_start()
        col1, col2, col3, col4 = st.columns([3, 2, 2, 3])
        
        with col1:
            st.markdown(f"**{filing['client']['name']}**")
            st.caption(f"Ref: {filing['id'][:8]}...")
            
        with col2:
            st.markdown(f"FY: {filing['financialYear']}")
            st.markdown(f"AY: {filing['assessmentYear']}")
            
        with col3:
            st.markdown(status_badge(filing['status']), unsafe_allow_html=True)
            
        with col4:
            render_action_buttons(filing, role)
            
        card_end()

def render_action_buttons(filing, role):
    status = filing["status"]
    filing_id = filing["id"]
    
    # If view only (Partner), show no action buttons
    if is_view_only(role):
        st.caption("👁️ View Only")
        return
    
    # Container for buttons
    buttons_shown = False
    
    # EDIT BUTTON - For roles that can edit data
    if can_edit_data(role) and status in ["DRAFT", "MAKER_SUBMITTED", "CHECKER_REJECTED"]:
        if st.button("✏️ Edit", key=f"edit_{filing_id}"):
            st.info("Edit functionality - Opens document editor (Demo)")
        buttons_shown = True
    
    # SUBMIT BUTTON - Only for MAKER on DRAFT status
    if can_submit_filing(role) and status == "DRAFT":
        if st.button("📋 Submit to Checker", key=f"submit_{filing_id}", type="primary"):
            with st.spinner("Submitting..."):
                if APIClient.post(f"/filings/{filing_id}/submit", {"comments": "Submitted by Maker"}):
                    st.success("Submitted!")
                    st.rerun()
        buttons_shown = True
    
    # APPROVE/REJECT BUTTONS - Based on role and status
    if can_approve_filing(role, status):
        c1, c2 = st.columns(2)
        with c1:
            approve_label = "✅ Approve" if role == "CHECKER" else "✅ Final Approve"
            if st.button(approve_label, key=f"app_{filing_id}", type="primary"):
                with st.spinner("Approving..."):
                    if APIClient.post(f"/filings/{filing_id}/approve", {"comments": f"Approved by {role}"}):
                        st.success("Approved!")
                        st.rerun()
        with c2:
            if can_reject_filing(role, status):
                if st.button("❌ Reject", key=f"rej_{filing_id}"):
                    with st.spinner("Rejecting..."):
                        if APIClient.post(f"/filings/{filing_id}/reject", {"rejectionReason": f"Rejected by {role}"}):
                            st.success("Rejected!")
                            st.rerun()
        buttons_shown = True
    
    # SEND TO CLIENT - Only for TL/Super TL on completed filings
    if can_send_to_client(role) and status in ["TL_APPROVED", "COMPLETED"]:
        if st.button("📧 Send to Client", key=f"email_{filing_id}", type="primary"):
            st.success("Email sent to client! (Demo)")
        buttons_shown = True
    
    # If no buttons shown, indicate waiting status
    if not buttons_shown:
        if status == "DRAFT" and role != "MAKER":
            st.caption("⏳ Waiting for Maker")
        elif status == "MAKER_SUBMITTED" and role == "MAKER":
            st.caption("⏳ Waiting for Checker")
        elif status == "CHECKER_APPROVED" and role == "CHECKER":
            st.caption("⏳ Waiting for TL")
        elif status in ["TL_APPROVED", "COMPLETED"]:
            st.caption("✅ Completed")
        else:
            st.caption("—")
