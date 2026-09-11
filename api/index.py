"""Vercel Serverless entry point for the FastAPI backend.

Vercel's Python runtime (@vercel/python) serves the ASGI ``app`` exported here.
All requests rewritten to /api/index (see /vercel.json) are handled by the
FastAPI app, whose routes are declared under the ``/api`` prefix.
"""
import os
import sys

# Make the backend package importable.
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from server import app  # noqa: E402  (import after sys.path tweak)

__all__ = ["app"]
