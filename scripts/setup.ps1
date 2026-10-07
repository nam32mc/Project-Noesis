# Noesis Development Environment Setup Script (Windows PowerShell)
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "   Noesis Environment Check & Setup" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Check Node.js
Write-Host "`n[1/4] Checking Node.js..." -ForegroundColor Yellow
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodeVersion = node -v
    Write-Host "  ✅ Node.js is installed: $nodeVersion" -ForegroundColor Green
} else {
    Write-Host "  ❌ Node.js 20+ is required. Please install from https://nodejs.org" -ForegroundColor Red
}

# 2. Check npm
Write-Host "`n[2/4] Checking npm..." -ForegroundColor Yellow
if (Get-Command npm -ErrorAction SilentlyContinue) {
    $npmVersion = npm -v
    Write-Host "  ✅ npm is installed: $npmVersion" -ForegroundColor Green
} else {
    Write-Host "  ❌ npm is missing." -ForegroundColor Red
}

# 3. Check Python
Write-Host "`n[3/4] Checking Python..." -ForegroundColor Yellow
if (Get-Command python -ErrorAction SilentlyContinue) {
    $pythonVersion = python --version
    Write-Host "  ✅ Python is installed: $pythonVersion" -ForegroundColor Green
} else {
    Write-Host "  ❌ Python 3.11+ is recommended for sidecar." -ForegroundColor Red
}

# 4. Check dependencies in Project Noesis
Write-Host "`n[4/4] Verifying Project Dependencies..." -ForegroundColor Yellow
if (Test-Path "package.json") {
    npm run typecheck
    Write-Host "  ✅ TypeScript check passed!" -ForegroundColor Green
} else {
    Write-Host "  ⚠️ Run this script from the project root." -ForegroundColor DarkYellow
}

Write-Host "`n==========================================" -ForegroundColor Cyan
Write-Host "Setup check complete! Run 'npm run dev' to start Noesis." -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Cyan
