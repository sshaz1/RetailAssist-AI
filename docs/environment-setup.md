
# Development Environment

## Overview

RetailAssist AI will initially be developed natively on Windows using Visual Studio Code and PowerShell.

Docker and WSL remain optional alternatives if compatibility issues arise.

## Development Tools

| Technology | Verified Version |
| --- | --- |
| Operating System | Windows 11 |
| Python | 3.14.11 |
| Node.js | 24.24.0 LTS |
| npm | 11.21.3 |
| Git | 2.55.0 |
| PostgreSQL | 17.11 |
| pgvector | 1.0.0 |
| Visual Studio Code | 1.151.0 |
| Microsoft C++ Build Tools | Visual Studio Build Tools 2026 |

## Python Environment

Python 3.14.11 was installed alongside the existing Python 3.12.4 installation using the Python Install Manager.

A dedicated Python virtual environment will be created during project foundation development.

Full dependency compatibility is still pending verification.

## PowerShell Configuration

The CurrentUser execution policy was changed to RemoteSigned to support local development scripts, including npm and Python virtual environment activation scripts.

## PostgreSQL and pgvector

The existing PostgreSQL 17 installation was retained.

pgvector was compiled from the official source repository using Microsoft C++ Build Tools and NMAKE.

The compiled extension was successfully installed and verified through PostgreSQL's pg_available_extensions view.

Vector storage and similarity search testing remain pending.

## Pending Configuration

- Project-specific Python virtual environment.
- Backend dependency installation.
- Frontend dependency installation.
- Application database configuration.
- LLM and embedding model selection.
- AI feasibility testing.
