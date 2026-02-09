"""
Role-Based Permissions Helper Module

This module implements the Access Control Matrix from the Tripod System document.
It provides helper functions to check what actions each role can perform.
"""

# Access Control Matrix based on Tripod System
PERMISSIONS = {
    "MAKER": {
        "view_scope": "Assigned clients only",
        "can_edit_data": True,
        "can_upload_itr_json": False,
        "can_send_to_client": False,
        "can_submit": True,
        "can_approve": False,
        "can_reject": False,
        "view_only": False,
    },
    "CHECKER": {
        "view_scope": "Assigned Makers/Clients",
        "can_edit_data": True,
        "can_upload_itr_json": False,
        "can_send_to_client": False,
        "can_submit": False,
        "can_approve": True,  # Can approve MAKER_SUBMITTED
        "can_reject": True,   # Can reject to Maker
        "view_only": False,
    },
    "TEAM_LEAD": {
        "view_scope": "Assigned Team Only",
        "can_edit_data": True,
        "can_upload_itr_json": True,  # EXCLUSIVE right
        "can_send_to_client": True,   # Only TL sends final email
        "can_submit": False,
        "can_approve": True,  # Final approve
        "can_reject": True,
        "view_only": False,
    },
    "SUPER_TL": {
        "view_scope": "Global (All Clients/Teams)",
        "can_edit_data": True,
        "can_upload_itr_json": True,  # Inherits TL rights
        "can_send_to_client": True,
        "can_submit": False,
        "can_approve": True,  # Override capability
        "can_reject": True,
        "view_only": False,
    },
    "PARTNER": {
        "view_scope": "Global (All Clients/Teams)",
        "can_edit_data": False,       # View only
        "can_upload_itr_json": False,
        "can_send_to_client": False,
        "can_submit": False,
        "can_approve": False,
        "can_reject": False,
        "view_only": True,
    },
}


def get_permissions(role: str) -> dict:
    """Get all permissions for a role."""
    return PERMISSIONS.get(role, PERMISSIONS["MAKER"])


def can_edit_data(role: str) -> bool:
    """Check if role can edit data (26AS, COI, ITR forms)."""
    return get_permissions(role).get("can_edit_data", False)


def can_upload_itr_json(role: str) -> bool:
    """Check if role can upload ITR JSON (TL exclusive)."""
    return get_permissions(role).get("can_upload_itr_json", False)


def can_send_to_client(role: str) -> bool:
    """Check if role can send final email to client."""
    return get_permissions(role).get("can_send_to_client", False)


def can_submit_filing(role: str) -> bool:
    """Check if role can submit filing (Maker only)."""
    return get_permissions(role).get("can_submit", False)


def can_approve_filing(role: str, status: str) -> bool:
    """
    Check if role can approve a filing based on current status.
    
    - CHECKER can approve MAKER_SUBMITTED
    - TEAM_LEAD/SUPER_TL can approve CHECKER_APPROVED
    """
    if not get_permissions(role).get("can_approve", False):
        return False
    
    if role == "CHECKER":
        return status == "MAKER_SUBMITTED"
    elif role in ["TEAM_LEAD", "SUPER_TL"]:
        return status in ["MAKER_SUBMITTED", "CHECKER_APPROVED"]
    
    return False


def can_reject_filing(role: str, status: str) -> bool:
    """
    Check if role can reject a filing based on current status.
    
    - CHECKER can reject MAKER_SUBMITTED back to Maker
    - TEAM_LEAD/SUPER_TL can reject at any review stage
    """
    if not get_permissions(role).get("can_reject", False):
        return False
    
    if role == "CHECKER":
        return status == "MAKER_SUBMITTED"
    elif role in ["TEAM_LEAD", "SUPER_TL"]:
        return status in ["MAKER_SUBMITTED", "CHECKER_APPROVED"]
    
    return False


def is_view_only(role: str) -> bool:
    """Check if role is view-only (Partner)."""
    return get_permissions(role).get("view_only", False)


def get_view_scope(role: str) -> str:
    """Get the visibility scope for a role."""
    return get_permissions(role).get("view_scope", "Unknown")


def get_role_badge_class(role: str) -> str:
    """Get CSS class for role badge styling."""
    role_classes = {
        "MAKER": "role-maker",
        "CHECKER": "role-checker",
        "TEAM_LEAD": "role-tl",
        "SUPER_TL": "role-super",
        "PARTNER": "role-partner",
    }
    return role_classes.get(role, "role-default")


def get_role_display_name(role: str) -> str:
    """Get human-readable role display name."""
    names = {
        "MAKER": "Maker",
        "CHECKER": "Checker",
        "TEAM_LEAD": "Team Lead",
        "SUPER_TL": "Super TL (Admin)",
        "PARTNER": "Partner",
    }
    return names.get(role, role)


def get_permissions_summary(role: str) -> list:
    """Get a summary list of what this role can do."""
    perms = get_permissions(role)
    summary = []
    
    summary.append(f"📍 View Scope: {perms['view_scope']}")
    
    if perms["can_edit_data"]:
        summary.append("✏️ Can edit data (26AS, COI, ITR)")
    else:
        summary.append("🔒 View only - cannot edit")
    
    if perms["can_upload_itr_json"]:
        summary.append("📤 Can upload ITR JSON from govt portal")
    
    if perms["can_send_to_client"]:
        summary.append("📧 Can send final email to client")
    
    if perms["can_submit"]:
        summary.append("📋 Can submit filings to Checker")
    
    if perms["can_approve"]:
        if role == "CHECKER":
            summary.append("✅ Can approve/reject Maker submissions")
        else:
            summary.append("✅ Can approve at all stages")
    
    return summary
