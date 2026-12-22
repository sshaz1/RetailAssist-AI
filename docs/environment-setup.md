# Development Environment

## Overview

RetailAssist AI is developed natively on Windows using Visual
Studio Code, PowerShell and a dedicated Python virtual environment.

Docker and WSL are not required for the current implementation.

## Development Tools

| Technology | Verified Version |
| --- | --- |
| Operating System | Windows 11 |
| Python | 3.14.11 |
| Node.js | 24.24.0 |
| npm | 11.21.3 |
| Git | 2.55.0 |
| PostgreSQL | 17.11 |
| pgvector | 1.0.0 |
| Ollama | 0.40.25 |
| Visual Studio Code | 1.151.0 |
| Microsoft C++ Build Tools | Visual Studio Build Tools 2026 |

## Python Environment

Python 3.14.11 was installed alongside Python 3.12.4.

A dedicated virtual environment (`backend/.venv`) isolates
project dependencies from other Python applications.

Backend dependencies are recorded in `backend/requirements.txt`.

## PowerShell Configuration

The CurrentUser execution policy was configured to RemoteSigned
to allow local development scripts, including npm and Python
virtual environment activation scripts.

## PostgreSQL Databases

| Database | Purpose |
| --- | --- |
| `retailassist` | Application data. |
| `retailassist_test` | Automated integration testing. |
| `retailassist_vector_test` | pgvector feasibility experiments. |

Database credentials are stored in local environment files
that are excluded from Git.

pgvector was compiled from source using Microsoft C++ Build
Tools and NMAKE.

## Local AI Environment

| Component | Specification |
| --- | --- |
| GPU | AMD Radeon RX 9070 XT |
| VRAM | 16 GB |
| GPU Backend | ROCm |
| AI Runtime | Ollama |
| Language Model | Qwen3.5 9B |

Ollama cloud functionality is disabled to ensure AI inference
runs locally without paid API services.

## Related Documentation

- [pgvector Feasibility](pgvector-feasibility.md)
- [AI Model Feasibility](ai-model-feasibility.md)
- [Application Foundation](application-foundation.md)
- [Ticket Management](phase-2-ticket-management.md)