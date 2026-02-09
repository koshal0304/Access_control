import requests
import streamlit as st
import logging

BASE_URL = "http://localhost:3000/api/v1"

class APIClient:
    @staticmethod
    def get_headers():
        headers = {
            "Content-Type": "application/json"
        }
        if "token" in st.session_state and st.session_state["token"]:
            headers["Authorization"] = f"Bearer {st.session_state['token']}"
        return headers

    @staticmethod
    def post(endpoint, data=None):
        try:
            url = f"{BASE_URL}{endpoint}"
            response = requests.post(url, json=data, headers=APIClient.get_headers())
            return APIClient.handle_response(response)
        except requests.exceptions.ConnectionError:
            st.error("Failed to connect to the server. Is the backend running?")
            return None

    @staticmethod
    def get(endpoint, params=None):
        try:
            url = f"{BASE_URL}{endpoint}"
            response = requests.get(url, params=params, headers=APIClient.get_headers())
            return APIClient.handle_response(response)
        except requests.exceptions.ConnectionError:
            st.error("Failed to connect to the server. Is the backend running?")
            return None
            
    @staticmethod
    def put(endpoint, data=None):
        try:
            url = f"{BASE_URL}{endpoint}"
            response = requests.put(url, json=data, headers=APIClient.get_headers())
            return APIClient.handle_response(response)
        except requests.exceptions.ConnectionError:
            st.error("Failed to connect to the server. Is the backend running?")
            return None

    @staticmethod
    def handle_response(response):
        if response.status_code == 401:
            st.error("Session expired. Please login again.")
            st.session_state["token"] = None
            st.session_state["user"] = None
            st.rerun()
            return None
            
        try:
            data = response.json()
        except:
             data = response.text

        if 200 <= response.status_code < 300:
            return data
        else:
            error_msg = "Unknown error occurred"
            if isinstance(data, dict):
                if "error" in data and isinstance(data["error"], dict):
                     error_msg = data["error"].get("message", error_msg)
                elif "message" in data:
                     error_msg = data["message"]
            elif isinstance(data, str):
                error_msg = data
            
            st.error(f"Error {response.status_code}: {error_msg}")
            return None


def get_api_client():
    """Get the API client instance."""
    return APIClient
