@echo off
cd /d "E:\VSCODE\XP"
echo ===================================
echo   SalesCopilot LAN TCP Relay
echo   8080 -> HTTP    8443 -> HTTPS
echo ===================================
start "SalesCopilot Relay" node proxy.js
