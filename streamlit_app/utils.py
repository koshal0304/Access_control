import streamlit as st
import base64

def load_css():
    """
    Injects custom CSS to create a premium, glassmorphism look.
    """
    st.markdown("""
        <style>
        /* General Background */
        .stApp {
            background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
            font-family: 'Inter', sans-serif;
        }

        /* Sidebar */
        section[data-testid="stSidebar"] {
            background-color: #ffffff;
            border-right: 1px solid #e0e0e0;
        }

        /* Glassmorphism Card */
        .glass-card {
            background: rgba(255, 255, 255, 0.7);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            border-radius: 16px;
            border: 1px solid rgba(255, 255, 255, 0.18);
            padding: 24px;
            margin-bottom: 20px;
            box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.07);
        }

        /* Headers */
        h1, h2, h3 {
            color: #1e1e1e;
            font-weight: 700;
        }
        
        h1 {
            font-size: 2.5rem;
            margin-bottom: 1.5rem;
        }

        /* Buttons */
        .stButton button {
            background-color: #2563eb;
            color: white;
            border-radius: 8px;
            border: none;
            padding: 0.5rem 1rem;
            font-weight: 600;
            transition: all 0.3s ease;
        }

        .stButton button:hover {
            background-color: #1d4ed8;
            box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
            transform: translateY(-1px);
        }
        
        /* Secondary Button (Outline) */
        .stButton button[kind="secondary"] {
             background-color: transparent;
             border: 1px solid #2563eb;
             color: #2563eb;
        }

        /* Inputs */
        .stTextInput input {
            border-radius: 8px;
            border: 1px solid #e0e0e0;
            padding: 10px;
        }
        
        .stTextInput input:focus {
            border-color: #2563eb;
            box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.2);
        }

        /* Success/Error/Info Messages */
        .stSuccess, .stError, .stInfo, .stWarning {
            border-radius: 8px;
        }

        /* Custom Status Badges */
        .badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 12px;
            font-size: 0.85rem;
            font-weight: 600;
        }
        
        .badge-draft { background-color: #e2e8f0; color: #475569; }
        .badge-pending { background-color: #fef9c3; color: #854d0e; }
        .badge-approved { background-color: #dcfce7; color: #166534; }
        .badge-rejected { background-color: #fee2e2; color: #991b1b; }
        
        </style>
    """, unsafe_allow_html=True)

def render_header(title: str, subtitle: str = None):
    """
    Renders a styled header.
    """
    st.markdown(f'<h1 style="margin-bottom: 0px;">{title}</h1>', unsafe_allow_html=True)
    if subtitle:
        st.markdown(f'<p style="color: #64748b; font-size: 1.1rem; margin-bottom: 32px;">{subtitle}</p>', unsafe_allow_html=True)

def card_start():
    st.markdown('<div class="glass-card">', unsafe_allow_html=True)

def card_end():
    st.markdown('</div>', unsafe_allow_html=True)

def status_badge(status: str) -> str:
    """Returns HTML for a status badge based on status string."""
    status_lower = status.lower()
    color_class = "badge-draft"
    
    if "approved" in status_lower or "completed" in status_lower:
        color_class = "badge-approved"
    elif "rejected" in status_lower:
        color_class = "badge-rejected"
    elif "pending" in status_lower or "reviewing" in status_lower or "submitted" in status_lower:
        color_class = "badge-pending"
        
    return f'<span class="badge {color_class}">{status}</span>'
