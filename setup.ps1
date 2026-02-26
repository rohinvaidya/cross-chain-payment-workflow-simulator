#!/usr/bin/env pwsh
# Run this once from inside the blockchain-project directory
# > cd C:\Users\Rohin\Documents\Git_Repos\blockchain-project
# > .\setup.ps1

Set-StrictMode -Version Latest

Write-Host "`n[1/4] Initialising git repository..." -ForegroundColor Cyan
git init
git branch -M main

Write-Host "`n[2/4] Installing npm dependencies..." -ForegroundColor Cyan
npm install

Write-Host "`n[3/4] Creating .env from example..." -ForegroundColor Cyan
if (-Not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "  -> .env created. Fill in your RPC URLs and PRIVATE_KEY before running." -ForegroundColor Yellow
} else {
    Write-Host "  -> .env already exists, skipping." -ForegroundColor Gray
}

Write-Host "`n[4/4] Initial git commit..." -ForegroundColor Cyan
git add .
git commit -m "chore: initial scaffold - Day 1 architecture and setup"

Write-Host "`nSetup complete!" -ForegroundColor Green
Write-Host "   Next steps:" -ForegroundColor White
Write-Host "   1. Edit .env with your Sepolia + Base Sepolia RPC URLs and wallet private key"
Write-Host "   2. Create the database:  mysql -u root -p -e 'CREATE DATABASE blockchain_payments;'"
Write-Host "   3. Run migrations:        npm run migrate"
Write-Host "   4. Start dev server:      npm run dev"
exit 0